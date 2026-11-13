import { createHash, randomUUID } from "node:crypto";
import { chmod, mkdtemp, mkdir, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  buildOfflineRenderPlan,
  executeFfmpegPlan,
  resolveManagedInputAsset,
  verifyRenderedArtifact,
} from "./offlineRenderer.ts";
import { normalizeRenderVideoJobInput, type RenderVideoJobInput } from "./renderJobContract.ts";

const MEDIA_BUCKET = "voom-media";

class FinalizationOutcomeUnknownError extends Error {
  constructor() {
    super("Render completion outcome is unknown; artifact retained for reconciliation");
    this.name = "FinalizationOutcomeUnknownError";
  }
}
const MAX_ASSET_BYTES = 100 * 1024 * 1024;
const MAX_TOTAL_INPUT_BYTES = 400 * 1024 * 1024;
const MAX_OUTPUT_BYTES = 100 * 1024 * 1024;
const DEFAULT_LEASE_SECONDS = 300;
const HEARTBEAT_SECONDS = 60;

/** Keep lease renewal safely ahead of expiry, including the minimum 30-second lease. */
export function getRenderWorkerHeartbeatIntervalMs(leaseSeconds: number): number {
  if (!Number.isInteger(leaseSeconds) || leaseSeconds < 30 || leaseSeconds > 1800) {
    throw new Error("leaseSeconds must be between 30 and 1800");
  }
  return Math.max(1_000, Math.min(HEARTBEAT_SECONDS * 1_000, Math.floor(leaseSeconds * 1_000 / 3)));
}
const ALLOWED_MIME: Record<string, { kind: "image" | "video"; ext: string }> = {
  "image/jpeg": { kind: "image", ext: ".jpg" },
  "image/png": { kind: "image", ext: ".png" },
  "image/webp": { kind: "image", ext: ".webp" },
  "video/mp4": { kind: "video", ext: ".mp4" },
  "video/webm": { kind: "video", ext: ".webm" },
  "video/quicktime": { kind: "video", ext: ".mov" },
};

export interface ClaimedRenderJob {
  id: string;
  owner_id: string;
  job_type: "render_video";
  status: "running";
  attempts: number;
  max_attempts: number;
  input_payload: unknown;
  locked_by: string;
  lease_expires_at: string;
}

export interface RenderAssetRecord {
  id: string;
  owner_id: string;
  project_id: string | null;
  asset_type: "image" | "video" | "audio" | "workflow_json";
  mime_type: string;
  size_bytes: number;
  storage_bucket: string;
  storage_path: string;
  checksum_sha256: string | null;
  status: "ready" | "uploading" | "failed" | "archived";
}

export interface RenderWorkerStore {
  preflight(): Promise<void>;
  claim(workerId: string, batchSize: number, leaseSeconds: number): Promise<ClaimedRenderJob[]>;
  renew(jobId: string, workerId: string, leaseSeconds: number): Promise<boolean>;
  getAsset(assetId: string, ownerId: string): Promise<RenderAssetRecord | null>;
  getProject(projectId: string, ownerId: string): Promise<boolean>;
  downloadAsset(asset: RenderAssetRecord, ownerId: string, maxBytes: number): Promise<Buffer>;
  uploadArtifact(ownerId: string, jobId: string, file: Buffer): Promise<string>;
  insertOutputAsset(input: {
    id: string; owner_id: string; project_id: string | null; file_name: string;
    mime_type: string; size_bytes: number; storage_bucket: string;
    storage_path: string; checksum_sha256: string;
  }): Promise<void>;
  complete(job: ClaimedRenderJob, workerId: string, output: Record<string, unknown>): Promise<boolean>;
  retryOrFail(job: ClaimedRenderJob, workerId: string, error: string, retryAt: string | null): Promise<boolean>;
  deleteArtifact(ownerId: string, storagePath: string): Promise<void>;
  deleteOutputAsset(assetId: string, ownerId: string): Promise<void>;
}

function requiredEnv(name: string): string {
  const value = (process.env[name] || "").trim();
  if (!value || value.startsWith("YOUR_") || value.startsWith("MY_")) {
    throw new Error(`Missing required worker environment variable: ${name}`);
  }
  return value;
}

function safeStoragePath(ownerId: string, storagePath: string): string {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(ownerId)) {
    throw new Error("Invalid owner identifier for Storage path");
  }
  let normalized = storagePath;
  while (normalized.startsWith("/")) normalized = normalized.slice(1);
  const segments = normalized.split("/");
  if (
    !normalized.startsWith(`${ownerId}/`) ||
    segments.some((part) =>
      !part || part === "." || part === ".." || part.includes(String.fromCharCode(0))
    )
  ) {
    throw new Error("Media asset Storage path is not scoped to its owner");
  }
  return normalized;
}

function encodeStoragePath(storagePath: string): string {
  return storagePath.split("/").map(encodeURIComponent).join("/");
}

function assertAssetSignature(buffer: Buffer, mimeType: string): void {
  const valid =
    (mimeType === "image/png" && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) ||
    (mimeType === "image/jpeg" && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) ||
    (mimeType === "image/webp" && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") ||
    ((mimeType === "video/mp4" || mimeType === "video/quicktime") && buffer.toString("ascii", 4, 8) === "ftyp") ||
    (mimeType === "video/webm" && buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])));
  if (!valid) throw new Error("Uploaded asset content does not match its declared MIME type");
}

async function readResponseBufferBounded(response: Response, maxBytes: number): Promise<Buffer> {
  if (!response.body) throw new Error("Storage response did not contain a readable body");
  const reader = response.body.getReader();
  const chunks: Buffer[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error("Downloaded media asset exceeds its size limit");
      }
      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, total);
}

function backoffMs(attempt: number): number {
  return Math.min(15 * 60_000, 30_000 * Math.pow(2, Math.max(0, attempt - 1)));
}

export class SupabaseRenderWorkerStore implements RenderWorkerStore {
  private readonly baseUrl: string;
  private readonly serviceKey: string;

  constructor(url = requiredEnv("SUPABASE_URL"), serviceKey = requiredEnv("SUPABASE_SERVICE_ROLE_KEY")) {
    this.baseUrl = url.replace(/\\/+$/, "");
    this.serviceKey = serviceKey;
    if (!/^https:\/\//i.test(this.baseUrl)) throw new Error("SUPABASE_URL must use HTTPS");
  }

  private headers(extra: Record<string, string> = {}): Record<string, string> {
    return {
      apikey: this.serviceKey,
      Authorization: `Bearer ${this.serviceKey}`,
      ...extra,
    };
  }

  private async requestJson<T>(url: string, init: RequestInit = {}): Promise<T> {
    const response = await fetch(url, {
      ...init,
      headers: { ...this.headers(), ...(init.headers as Record<string, string> | undefined) },
      signal: init.signal ?? AbortSignal.timeout(30_000),
    });
    if (!response.ok) {
      const detail = (await response.text()).slice(0, 1_000);
      throw new Error(`Supabase request failed (HTTP ${response.status}): ${detail}`);
    }
    if (response.status === 204) return undefined as T;
    const responseBody = await response.text();
    if (!responseBody.trim()) return undefined as T;
    return JSON.parse(responseBody) as T;
  }

  async preflight(): Promise<void> {
    const tableChecks = [
      ["ai_jobs", "id,owner_id,job_type,status,attempts,max_attempts,input_payload,locked_by,lease_expires_at"],
      ["media_assets", "id,owner_id,project_id,asset_type,mime_type,size_bytes,storage_bucket,storage_path,checksum_sha256,status"],
      ["video_projects", "id,owner_id"],
    ] as const;
    for (const [table, columns] of tableChecks) {
      const url = `${this.baseUrl}/rest/v1/${table}?select=${columns}&limit=0`;
      const response = await fetch(url, {
        headers: this.headers(),
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) {
        throw new Error(
          `Affiliate Video preflight failed for public.${table} (HTTP ${response.status}). Verify the Affiliate schema migration and Data API exposure; no job was claimed.`
        );
      }
    }

    const bucketResponse = await fetch(`${this.baseUrl}/storage/v1/bucket/${MEDIA_BUCKET}`, {
      headers: this.headers(),
      signal: AbortSignal.timeout(15_000),
    });
    if (!bucketResponse.ok) {
      throw new Error(`Affiliate Video preflight could not read private Storage bucket ${MEDIA_BUCKET} (HTTP ${bucketResponse.status}); no job was claimed.`);
    }
    const bucket = await bucketResponse.json() as {
      id?: string; public?: boolean; file_size_limit?: number | null; allowed_mime_types?: string[] | null;
    };
    if (bucket.id !== MEDIA_BUCKET || bucket.public !== false) {
      throw new Error(`Affiliate Video requires ${MEDIA_BUCKET} to exist and be private; no job was claimed.`);
    }
    if (bucket.file_size_limit != null && Number(bucket.file_size_limit) < MAX_ASSET_BYTES) {
      throw new Error(`Affiliate Storage bucket limit is below the worker's 100 MiB input cap; no job was claimed.`);
    }
    if (Array.isArray(bucket.allowed_mime_types)) {
      const required = Object.keys(ALLOWED_MIME).concat("video/mp4");
      const missing = required.filter((mime) => !bucket.allowed_mime_types?.includes(mime));
      if (missing.length) {
        throw new Error(`Affiliate Storage bucket MIME allowlist is missing: ${missing.join(", ")}; no job was claimed.`);
      }
    }
  }

  async claim(workerId: string, batchSize: number, leaseSeconds: number): Promise<ClaimedRenderJob[]> {
    return this.requestJson<ClaimedRenderJob[]>(`${this.baseUrl}/rest/v1/rpc/claim_affiliate_video_render_jobs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ p_worker_id: workerId, p_batch_size: batchSize, p_lease_seconds: leaseSeconds }),
    });
  }

  async renew(jobId: string, workerId: string, leaseSeconds: number): Promise<boolean> {
    return this.requestJson<boolean>(`${this.baseUrl}/rest/v1/rpc/renew_affiliate_video_render_lease`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ p_job_id: jobId, p_worker_id: workerId, p_lease_seconds: leaseSeconds }),
    });
  }

  async getAsset(assetId: string, ownerId: string): Promise<RenderAssetRecord | null> {
    const query = new URLSearchParams({
      select: "id,owner_id,project_id,asset_type,mime_type,size_bytes,storage_bucket,storage_path,checksum_sha256,status",
      id: `eq.${assetId}`,
      owner_id: `eq.${ownerId}`,
      status: "eq.ready",
      limit: "1",
    });
    const rows = await this.requestJson<RenderAssetRecord[]>(`${this.baseUrl}/rest/v1/media_assets?${query}`);
    return rows[0] ?? null;
  }

  async getProject(projectId: string, ownerId: string): Promise<boolean> {
    const query = new URLSearchParams({ select: "id", id: `eq.${projectId}`, owner_id: `eq.${ownerId}`, limit: "1" });
    const rows = await this.requestJson<Array<{ id: string }>>(`${this.baseUrl}/rest/v1/video_projects?${query}`);
    return rows.length === 1;
  }

  async downloadAsset(asset: RenderAssetRecord, ownerId: string, maxBytes: number): Promise<Buffer> {
    if (asset.owner_id !== ownerId || asset.storage_bucket !== MEDIA_BUCKET || asset.status !== "ready") {
      throw new Error("Media asset ownership, bucket, or readiness check failed");
    }
    const storagePath = safeStoragePath(ownerId, asset.storage_path);
    const url = `${this.baseUrl}/storage/v1/object/authenticated/${MEDIA_BUCKET}/${encodeStoragePath(storagePath)}`;
    const response = await fetch(url, { headers: this.headers(), redirect: "error", signal: AbortSignal.timeout(60_000) });
    if (!response.ok) throw new Error(`Storage download failed (HTTP ${response.status})`);
    const declaredLength = Number(response.headers.get("content-length") || 0);
    if (declaredLength > maxBytes) throw new Error("Media asset exceeds the per-file size limit");
    const bytes = await readResponseBufferBounded(response, maxBytes);
    if (bytes.length === 0 || bytes.length > maxBytes) throw new Error("Downloaded media asset is empty or exceeds its size limit");
    if (Number.isFinite(asset.size_bytes) && asset.size_bytes > 0 && bytes.length !== Number(asset.size_bytes)) {
      throw new Error("Downloaded media size does not match the media_assets record");
    }
    assertAssetSignature(bytes, asset.mime_type);
    return bytes;
  }

  async uploadArtifact(ownerId: string, jobId: string, file: Buffer): Promise<string> {
    const storagePath = `${ownerId}/affiliate-renders/${jobId}-${randomUUID()}.mp4`;
    const url = `${this.baseUrl}/storage/v1/object/${MEDIA_BUCKET}/${encodeStoragePath(storagePath)}`;
    const response = await fetch(url, {
      method: "POST",
      headers: this.headers({ "Content-Type": "video/mp4", "x-upsert": "false" }),
      body: file,
      signal: AbortSignal.timeout(180_000),
    });
    if (!response.ok) throw new Error(`Storage artifact upload failed (HTTP ${response.status})`);
    return storagePath;
  }

  async insertOutputAsset(input: {
    id: string; owner_id: string; project_id: string | null; file_name: string;
    mime_type: string; size_bytes: number; storage_bucket: string;
    storage_path: string; checksum_sha256: string;
  }): Promise<void> {
    await this.requestJson<unknown>(`${this.baseUrl}/rest/v1/media_assets`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify([{
        ...input,
        asset_type: "video",
        status: "ready",
        public_url: null,
        created_date: new Date().toISOString(),
        updated_date: new Date().toISOString(),
      }]),
    });
  }

  async complete(job: ClaimedRenderJob, workerId: string, output: Record<string, unknown>): Promise<boolean> {
    try {
      return await this.requestJson<boolean>(this.baseUrl + "/rest/v1/rpc/finalize_affiliate_video_render_job", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          p_job_id: job.id,
          p_owner_id: job.owner_id,
          p_worker_id: workerId,
          p_status: "succeeded",
          p_output_payload: output,
          p_error: null,
          p_next_retry_at: null,
        }),
      });
    } catch {
      // A lost HTTP response can happen after Postgres committed. Keep the artifact.
      throw new FinalizationOutcomeUnknownError();
    }
  }

  async retryOrFail(job: ClaimedRenderJob, workerId: string, error: string, retryAt: string | null): Promise<boolean> {
    return this.requestJson<boolean>(`${this.baseUrl}/rest/v1/rpc/finalize_affiliate_video_render_job`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        p_job_id: job.id,
        p_owner_id: job.owner_id,
        p_worker_id: workerId,
        p_status: retryAt ? "retrying" : "failed",
        p_output_payload: null,
        p_error: error.slice(0, 1_000),
        p_next_retry_at: retryAt,
      }),
    });
  }

  async deleteArtifact(ownerId: string, storagePath: string): Promise<void> {
    const safePath = safeStoragePath(ownerId, storagePath);
    await this.requestJson<unknown>(`${this.baseUrl}/storage/v1/object/${MEDIA_BUCKET}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prefixes: [safePath] }),
    });
  }

  async deleteOutputAsset(assetId: string, ownerId: string): Promise<void> {
    const query = new URLSearchParams({ id: `eq.${assetId}`, owner_id: `eq.${ownerId}`, select: "id" });
    await this.requestJson<unknown>(`${this.baseUrl}/rest/v1/media_assets?${query}`, {
      method: "DELETE",
      headers: { Prefer: "return=minimal" },
    });
  }
}

export interface WorkerOptions {
  workerId?: string;
  batchSize?: number;
  leaseSeconds?: number;
  workRoot?: string;
  ffmpegPath?: string;
  store?: RenderWorkerStore;
  log?: (event: string, detail: Record<string, unknown>) => void;
}

export async function processClaimedRenderJob(
  job: ClaimedRenderJob,
  workerId: string,
  store: RenderWorkerStore,
  options: Pick<WorkerOptions, "workRoot" | "ffmpegPath" | "leaseSeconds" | "log"> = {}
): Promise<"succeeded" | "retrying" | "failed" | "lease_lost"> {
  const log = options.log ?? (() => undefined);
  const leaseSeconds = options.leaseSeconds ?? DEFAULT_LEASE_SECONDS;
  if (job.job_type !== "render_video" || job.status !== "running" || job.locked_by !== workerId) return "lease_lost";
  const abortController = new AbortController();
  let leaseLost = false;
  let heartbeatBusy = false;
  const heartbeatIntervalMs = getRenderWorkerHeartbeatIntervalMs(leaseSeconds);
  const heartbeat = setInterval(async () => {
    if (heartbeatBusy || leaseLost) return;
    heartbeatBusy = true;
    try {
      const renewed = await store.renew(job.id, workerId, leaseSeconds);
      if (!renewed) {
        leaseLost = true;
        abortController.abort();
      }
    } catch {
      leaseLost = true;
      abortController.abort();
    } finally {
      heartbeatBusy = false;
    }
  }, heartbeatIntervalMs);
  heartbeat.unref?.();

  let tempRoot = "";
  let uploadedPath: string | null = null;
  let outputAssetId: string | null = null;
  try {
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(job.owner_id)) throw new Error("Claimed job has invalid owner_id");
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(job.id)) throw new Error("Claimed job has invalid id");
    const input = normalizeRenderVideoJobInput(job.input_payload);
    if (input.project_id && !(await store.getProject(input.project_id, job.owner_id))) {
      throw new Error("Project does not exist for the claimed job owner");
    }

    tempRoot = await mkdtemp(path.join(options.workRoot ?? os.tmpdir(), "affiliate-render-"));
    await chmod(tempRoot, 0o700);
    const inputRoot = path.join(tempRoot, "inputs");
    const outputRoot = path.join(tempRoot, "outputs");
    await mkdir(inputRoot, { mode: 0o700 });
    await mkdir(outputRoot, { mode: 0o700 });

    let totalBytes = 0;
    const scenes: Array<{ assetPath: string; mediaKind: "image" | "video"; durationMs: number }> = [];
    for (let index = 0; index < input.scenes.length; index += 1) {
      if (leaseLost || abortController.signal.aborted) throw new Error("Worker lease lost");
      const scene = input.scenes[index];
      const asset = await store.getAsset(scene.asset_id, job.owner_id);
      if (!asset || asset.owner_id !== job.owner_id) throw new Error(`Scene ${index + 1} asset is missing or not owned by this user`);
      const mime = ALLOWED_MIME[asset.mime_type];
      if (!mime || asset.asset_type !== mime.kind) throw new Error(`Scene ${index + 1} media type is not supported`);
      if (!Number.isInteger(Number(asset.size_bytes)) || Number(asset.size_bytes) <= 0 || Number(asset.size_bytes) > MAX_ASSET_BYTES) {
        throw new Error(`Scene ${index + 1} asset size is outside the allowed range`);
      }
      totalBytes += Number(asset.size_bytes);
      if (totalBytes > MAX_TOTAL_INPUT_BYTES) throw new Error("Total render input exceeds the job size limit");
      const bytes = await store.downloadAsset(asset, job.owner_id, MAX_ASSET_BYTES);
      if (asset.checksum_sha256) {
        const actualChecksum = createHash("sha256").update(bytes).digest("hex");
        if (actualChecksum.toLowerCase() !== asset.checksum_sha256.toLowerCase()) {
          throw new Error(`Scene ${index + 1} asset checksum does not match its media_assets record`);
        }
      }
      if (input.project_id && asset.project_id && asset.project_id !== input.project_id) {
        throw new Error(`Scene ${index + 1} asset belongs to a different project`);
      }
      const target = path.join(inputRoot, `scene-${index + 1}${mime.ext}`);
      await writeFile(target, bytes, { flag: "wx", mode: 0o600 });
      const assetPath = await resolveManagedInputAsset(inputRoot, target);
      scenes.push({ assetPath, mediaKind: mime.kind, durationMs: scene.duration_ms });
    }

    if (leaseLost || abortController.signal.aborted) throw new Error("Worker lease lost");
    const outputPath = path.join(outputRoot, `render-${job.id}.mp4`);
    const plan = buildOfflineRenderPlan({
      inputRoot, outputRoot, outputPath, profile: input.profile, scenes,
    }, options.ffmpegPath ?? "ffmpeg");
    plan.args.splice(plan.args.length - 1, 0, "-fs", String(MAX_OUTPUT_BYTES));
    await executeFfmpegPlan(plan, { timeoutMs: 180_000, signal: abortController.signal });
    if (leaseLost || abortController.signal.aborted) throw new Error("Worker lease lost");
    const outputInfo = await stat(outputPath);
    if (outputInfo.size > MAX_OUTPUT_BYTES) throw new Error("Rendered artifact exceeds the maximum output size");
    const verified = await verifyRenderedArtifact(outputPath, outputRoot, plan, "ffprobe", { timeoutMs: 30_000, signal: abortController.signal });
    if (verified.byteSize > MAX_OUTPUT_BYTES) throw new Error("Rendered artifact exceeds the maximum output size");
    const artifact = await (await import("node:fs/promises")).readFile(verified.path);
    if (leaseLost || abortController.signal.aborted) throw new Error("Worker lease lost");

    uploadedPath = await store.uploadArtifact(job.owner_id, job.id, artifact);
    outputAssetId = `med_${randomUUID().replace(/-/g, "")}`;
    await store.insertOutputAsset({
      id: outputAssetId,
      owner_id: job.owner_id,
      project_id: input.project_id ?? null,
      file_name: `affiliate-render-${job.id}.mp4`,
      mime_type: "video/mp4",
      size_bytes: verified.byteSize,
      storage_bucket: MEDIA_BUCKET,
      storage_path: uploadedPath,
      checksum_sha256: verified.sha256,
    });

    const completed = await store.complete(job, workerId, {
      schema_version: 1,
      asset_id: outputAssetId,
      storage_bucket: MEDIA_BUCKET,
      storage_path: uploadedPath,
      mime_type: "video/mp4",
      size_bytes: verified.byteSize,
      checksum_sha256: verified.sha256,
      duration_seconds: verified.durationSeconds,
      width: verified.width,
      height: verified.height,
      video_codec: verified.videoCodec,
      auto_post: false,
    });
    if (!completed) {
      await store.deleteOutputAsset(outputAssetId, job.owner_id);
      await store.deleteArtifact(job.owner_id, uploadedPath);
      uploadedPath = null;
      outputAssetId = null;
      log("lease_lost_before_finalize", { job_id: job.id });
      return "lease_lost";
    }
    log("render_succeeded", { job_id: job.id, asset_id: outputAssetId, sha256: verified.sha256 });
    return "succeeded";
  } catch (error) {
    if (leaseLost || abortController.signal.aborted) return "lease_lost";
    if (error instanceof FinalizationOutcomeUnknownError) {
      log("finalization_outcome_unknown", { job_id: job.id, output_asset_id: outputAssetId });
      return "lease_lost";
    }
    if (uploadedPath) {
      try { if (outputAssetId) await store.deleteOutputAsset(outputAssetId, job.owner_id); } catch {}
      try { await store.deleteArtifact(job.owner_id, uploadedPath); } catch {}
    }
    const message = error instanceof Error ? error.message : "Unknown render worker error";
    const retryAt = job.attempts < job.max_attempts
      ? new Date(Date.now() + backoffMs(job.attempts)).toISOString()
      : null;
    const persisted = await store.retryOrFail(job, workerId, message, retryAt);
    if (!persisted) return "lease_lost";
    log(retryAt ? "render_retry_scheduled" : "render_failed", { job_id: job.id, attempt: job.attempts, error: message });
    return retryAt ? "retrying" : "failed";
  } finally {
    clearInterval(heartbeat);
    if (tempRoot) await rm(tempRoot, { recursive: true, force: true });
  }
}

export async function runAffiliateVideoWorker(options: WorkerOptions = {}): Promise<{
  workerId: string; claimed: number; results: string[];
}> {
  const workerId = options.workerId ?? `affiliate-video-${randomUUID()}`;
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(workerId)) throw new Error("Worker ID must be 1 to 128 safe characters");
  const store = options.store ?? new SupabaseRenderWorkerStore();
  const batchSize = options.batchSize ?? 1;
  const leaseSeconds = options.leaseSeconds ?? DEFAULT_LEASE_SECONDS;
  if (batchSize !== 1) throw new Error("This worker processes one job at a time; batchSize must be 1");
  if (!Number.isInteger(leaseSeconds) || leaseSeconds < 30 || leaseSeconds > 1800) throw new Error("leaseSeconds must be between 30 and 1800");
  await store.preflight();
  const jobs = await store.claim(workerId, batchSize, leaseSeconds);
  const results: string[] = [];
  for (const job of jobs) {
    if (job.job_type !== "render_video" || job.status !== "running" || job.locked_by !== workerId) {
      results.push("invalid_claim");
      continue;
    }
    results.push(await processClaimedRenderJob(job, workerId, store, { ...options, leaseSeconds }));
  }
  return { workerId, claimed: jobs.length, results };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  runAffiliateVideoWorker()
    .then((result) => {
      process.stdout.write(JSON.stringify(result) + "\\n");
      if (result.results.some((item) => item === "invalid_claim")) process.exitCode = 1;
    })
    .catch((error) => {
      process.stderr.write((error instanceof Error ? error.message : "Worker failed") + "\\n");
      process.exitCode = 1;
    });
}
