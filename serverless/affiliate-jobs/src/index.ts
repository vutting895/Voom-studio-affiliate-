import {
  canonicalJson,
  TASK_TYPES,
  validateCreatePayload,
  validateIdempotencyKey,
  validateResultPayload,
  ValidationError,
  type JobTaskType,
} from "./contracts.ts";

type D1Row = Record<string, unknown>;
interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  first<T extends D1Row = D1Row>(): Promise<T | null>;
  all<T extends D1Row = D1Row>(): Promise<{ success: boolean; results: T[]; meta?: { changes?: number } }>;
  run(): Promise<{ success: boolean; meta?: { changes?: number } }>;
}
interface D1Database {
  prepare(sql: string): D1Statement;
}
interface Env {
  DB?: D1Database;
  SUPABASE_URL?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
  SUPABASE_OWNER_USER_ID?: string;
  JOB_WORKER_TOKEN?: string;
  ALLOWED_ORIGINS?: string;
}

class HttpError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.code = code;
  }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const LEASE_RE = /^[a-f0-9]{64}$/i;
const MAX_CREATE_BODY_BYTES = 16 * 1024;
const MAX_RESULT_BODY_BYTES = 24 * 1024;
const DEFAULT_MAX_ATTEMPTS = 3;
const LEASE_DURATION_MS = 10 * 60 * 1000;
const MAX_ATTEMPT_DURATION_MS = 12 * 60 * 60 * 1000;

function throwHttp(status: number, code: string, message: string): never {
  throw new HttpError(status, code, message);
}

function getAllowedOrigins(env: Env): Set<string> {
  const values = (env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  const allowed = new Set<string>();

  for (const value of values) {
    let parsed: URL;
    try {
      parsed = new URL(value);
    } catch {
      throwHttp(503, "CORS_CONFIGURATION_INVALID", "The API origin allowlist is invalid.");
    }
    const localHttp =
      parsed.protocol === "http:" &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1");
    if (
      (parsed.protocol !== "https:" && !localHttp) ||
      parsed.origin !== value ||
      parsed.username ||
      parsed.password ||
      parsed.search ||
      parsed.hash
    ) {
      throwHttp(503, "CORS_CONFIGURATION_INVALID", "The API origin allowlist is invalid.");
    }
    allowed.add(parsed.origin);
  }
  return allowed;
}

function enforceOrigin(request: Request, env: Env): void {
  const origin = request.headers.get("origin");
  if (origin && !getAllowedOrigins(env).has(origin)) {
    throwHttp(403, "ORIGIN_NOT_ALLOWED", "The request origin is not allowed.");
  }
}

function baseHeaders(request: Request, env: Env): Headers {
  const headers = new Headers({
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Vary": "Origin",
  });
  const origin = request.headers.get("origin");
  const configuredOrigins = (env.ALLOWED_ORIGINS || "").split(",").map((value) => value.trim());
  if (origin && configuredOrigins.includes(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    headers.set(
      "Access-Control-Allow-Headers",
      "Authorization, Content-Type, Idempotency-Key, X-Job-Lease",
    );
    headers.set("Access-Control-Max-Age", "600");
  }
  return headers;
}

function jsonResponse(
  request: Request,
  env: Env,
  status: number,
  payload: Record<string, unknown>,
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: baseHeaders(request, env),
  });
}

function parseBearer(request: Request): string | null {
  const match = /^Bearer\s+([^\s]+)$/i.exec(request.headers.get("authorization") || "");
  if (!match || match[1].length < 16 || match[1].length > 8192) return null;
  return match[1];
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function constantTimeSecretEqual(left: string, right: string): Promise<boolean> {
  const [leftHash, rightHash] = await Promise.all([
    crypto.subtle.digest("SHA-256", new TextEncoder().encode(left)),
    crypto.subtle.digest("SHA-256", new TextEncoder().encode(right)),
  ]);
  const a = new Uint8Array(leftHash);
  const b = new Uint8Array(rightHash);
  let difference = 0;
  for (let index = 0; index < a.length; index += 1) {
    difference |= a[index] ^ b[index];
  }
  return difference === 0;
}

function randomLeaseToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function readJson(request: Request, maxBytes: number): Promise<unknown> {
  const contentLength = request.headers.get("content-length");
  if (contentLength && (!/^\d+$/.test(contentLength) || Number(contentLength) > maxBytes)) {
    throwHttp(413, "REQUEST_BODY_TOO_LARGE", "The request body exceeds the supported limit.");
  }

  const reader = request.body?.getReader();
  if (!reader) throwHttp(400, "INVALID_JSON", "A JSON request body is required.");

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const chunk = await reader.read();
    if (chunk.done) break;
    totalBytes += chunk.value.byteLength;
    if (totalBytes > maxBytes) {
      await reader.cancel();
      throwHttp(413, "REQUEST_BODY_TOO_LARGE", "The request body exceeds the supported limit.");
    }
    chunks.push(chunk.value);
  }

  if (totalBytes === 0) throwHttp(400, "INVALID_JSON", "A JSON request body is required.");
  const joined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    joined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    return JSON.parse(new TextDecoder().decode(joined)) as unknown;
  } catch {
    throwHttp(400, "INVALID_JSON", "The request body must be valid JSON.");
  }
}

function requireDatabase(env: Env): D1Database {
  if (!env.DB) {
    throwHttp(503, "DATABASE_NOT_CONFIGURED", "The Affiliate job database is not configured.");
  }
  return env.DB;
}

function requireJsonContentType(request: Request): void {
  const contentType = request.headers.get("content-type") || "";
  if (!/^application\/json(?:\s*;.*)?$/i.test(contentType)) {
    throwHttp(415, "UNSUPPORTED_MEDIA_TYPE", "Content-Type must be application/json.");
  }
}

async function authenticateOwner(request: Request, env: Env): Promise<string> {
  const supabaseUrl = env.SUPABASE_URL;
  const publishableKey = env.SUPABASE_PUBLISHABLE_KEY;
  const configuredOwner = env.SUPABASE_OWNER_USER_ID;

  if (!supabaseUrl || !publishableKey || !configuredOwner) {
    throwHttp(503, "AUTH_CONFIGURATION_MISSING", "Owner authentication is not configured.");
  }
  if (!UUID_RE.test(configuredOwner)) {
    throwHttp(503, "AUTH_CONFIGURATION_INVALID", "Owner authentication configuration is invalid.");
  }

  const token = parseBearer(request);
  if (!token) throwHttp(401, "AUTH_REQUIRED", "A valid bearer token is required.");

  let authOrigin: URL;
  try {
    authOrigin = new URL(supabaseUrl);
  } catch {
    throwHttp(503, "AUTH_CONFIGURATION_INVALID", "Owner authentication configuration is invalid.");
  }
  if (
    authOrigin.protocol !== "https:" ||
    authOrigin.pathname !== "/" ||
    authOrigin.username ||
    authOrigin.password ||
    authOrigin.search ||
    authOrigin.hash
  ) {
    throwHttp(503, "AUTH_CONFIGURATION_INVALID", "Owner authentication configuration is invalid.");
  }

  let authResponse: Response;
  try {
    authResponse = await fetch(authOrigin.origin + "/auth/v1/user", {
      method: "GET",
      headers: {
        apikey: publishableKey,
        Authorization: "Bearer " + token,
        Accept: "application/json",
      },
      cache: "no-store",
    });
  } catch {
    throwHttp(503, "AUTH_PROVIDER_UNAVAILABLE", "The authentication provider is temporarily unavailable.");
  }

  if (authResponse.status === 401 || authResponse.status === 403) {
    throwHttp(401, "AUTH_INVALID", "The bearer token could not be verified.");
  }
  if (!authResponse.ok) {
    throwHttp(503, "AUTH_PROVIDER_UNAVAILABLE", "The authentication provider is temporarily unavailable.");
  }

  let user: unknown;
  try {
    user = await authResponse.json();
  } catch {
    throwHttp(401, "AUTH_INVALID", "The bearer token could not be verified.");
  }

  if (
    typeof user !== "object" ||
    user === null ||
    !("id" in user) ||
    typeof user.id !== "string" ||
    !UUID_RE.test(user.id)
  ) {
    throwHttp(401, "AUTH_INVALID", "The bearer token could not be verified.");
  }

  if (user.id.toLowerCase() !== configuredOwner.toLowerCase()) {
    throwHttp(403, "WORKSPACE_OWNER_REQUIRED", "This workspace is restricted to its configured owner.");
  }
  return user.id;
}

async function authenticateWorker(request: Request, env: Env): Promise<void> {
  const expected = env.JOB_WORKER_TOKEN;
  if (!expected || expected.length < 32) {
    throwHttp(503, "WORKER_AUTH_NOT_CONFIGURED", "The AI worker authentication is not configured.");
  }
  const supplied = parseBearer(request);
  if (!supplied || !(await constantTimeSecretEqual(supplied, expected))) {
    throwHttp(401, "WORKER_AUTH_INVALID", "The AI worker could not be authenticated.");
  }
}

function requireLeaseHeader(request: Request): string {
  const lease = request.headers.get("x-job-lease");
  if (!lease || !LEASE_RE.test(lease)) {
    throwHttp(401, "JOB_LEASE_REQUIRED", "A valid job lease is required.");
  }
  return lease.toLowerCase();
}

function publicJob(row: D1Row): Record<string, unknown> {
  let result: unknown = null;
  if (typeof row.result_json === "string") {
    try {
      result = JSON.parse(row.result_json);
    } catch {
      result = null;
    }
  }
  return {
    id: row.id,
    task_type: row.task_type,
    status: row.status,
    input_ref: row.input_ref,
    dataset_version: row.dataset_version ?? null,
    model_version: row.model_version ?? null,
    attempts: row.attempts,
    max_attempts: row.max_attempts,
    created_at: row.created_at,
    updated_at: row.updated_at,
    lease_expires_at: row.lease_expires_at ?? null,
    completed_at: row.completed_at ?? null,
    error_code: row.error_code ?? null,
    result,
  };
}

async function createJob(request: Request, env: Env): Promise<Response> {
  const ownerId = await authenticateOwner(request, env);
  requireJsonContentType(request);
  const idempotencyKey = validateIdempotencyKey(request.headers.get("idempotency-key"));
  const input = validateCreatePayload(await readJson(request, MAX_CREATE_BODY_BYTES));
  const db = requireDatabase(env);
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const fingerprint = await sha256Hex(canonicalJson(input));

  const insertSql = [
    "INSERT INTO affiliate_jobs (",
    "id, owner_id, task_type, status, input_ref, dataset_version, model_version,",
    "idempotency_key, request_fingerprint, attempts, max_attempts, created_at, updated_at",
    ") VALUES (?, ?, ?, 'queued', ?, ?, ?, ?, ?, 0, ?, ?, ?)",
    "ON CONFLICT(owner_id, idempotency_key) DO NOTHING",
  ].join(" ");
  const inserted = await db.prepare(insertSql).bind(
    id,
    ownerId,
    input.task_type,
    input.input_ref,
    input.dataset_version ?? null,
    input.model_version ?? null,
    idempotencyKey,
    fingerprint,
    DEFAULT_MAX_ATTEMPTS,
    now,
    now,
  ).run();

  const row = await db.prepare(
    "SELECT * FROM affiliate_jobs WHERE owner_id = ? AND idempotency_key = ? LIMIT 1",
  ).bind(ownerId, idempotencyKey).first();

  if (!row) throwHttp(503, "JOB_CREATE_UNCONFIRMED", "The job could not be confirmed in durable storage.");
  if (row.request_fingerprint !== fingerprint) {
    throwHttp(409, "IDEMPOTENCY_KEY_REUSED", "This idempotency key was already used for a different request.");
  }

  const created = (inserted.meta?.changes || 0) > 0;
  return jsonResponse(request, env, created ? 201 : 200, {
    job: publicJob(row),
    idempotent_replay: !created,
  });
}

async function getJob(request: Request, env: Env, jobId: string): Promise<Response> {
  const ownerId = await authenticateOwner(request, env);
  const row = await requireDatabase(env).prepare(
    "SELECT * FROM affiliate_jobs WHERE id = ? AND owner_id = ? LIMIT 1",
  ).bind(jobId, ownerId).first();

  if (!row) throwHttp(404, "JOB_NOT_FOUND", "The requested job was not found.");
  return jsonResponse(request, env, 200, { job: publicJob(row) });
}

async function listJobs(request: Request, env: Env): Promise<Response> {
  const ownerId = await authenticateOwner(request, env);
  const requestedLimit = new URL(request.url).searchParams.get("limit") || "20";
  if (!/^\d{1,2}$/.test(requestedLimit)) {
    throwHttp(400, "INVALID_PAGE_SIZE", "limit must be an integer between 1 and 50.");
  }
  const limit = Number(requestedLimit);
  if (limit < 1 || limit > 50) {
    throwHttp(400, "INVALID_PAGE_SIZE", "limit must be an integer between 1 and 50.");
  }

  const result = await requireDatabase(env).prepare(
    "SELECT * FROM affiliate_jobs WHERE owner_id = ? ORDER BY created_at DESC, id DESC LIMIT ?",
  ).bind(ownerId, limit).all();
  return jsonResponse(request, env, 200, {
    jobs: result.results.map((row) => publicJob(row)),
  });
}

async function claimJob(
  request: Request,
  env: Env,
  requestedTaskType: string | null,
): Promise<Response> {
  await authenticateWorker(request, env);
  let taskType: JobTaskType | undefined;
  if (requestedTaskType !== null) {
    if (!TASK_TYPES.has(requestedTaskType as JobTaskType)) {
      throwHttp(400, "INVALID_TASK_TYPE_FILTER", "The requested claim task_type is not supported.");
    }
    taskType = requestedTaskType as JobTaskType;
  }
  const db = requireDatabase(env);
  const now = new Date();
  const nowText = now.toISOString();
  const leaseExpiresAt = new Date(now.getTime() + LEASE_DURATION_MS).toISOString();
  const leaseDeadlineAt = new Date(now.getTime() + MAX_ATTEMPT_DURATION_MS).toISOString();
  const leaseToken = randomLeaseToken();
  const leaseTokenHash = await sha256Hex(leaseToken);

  const expireSql = [
    "UPDATE affiliate_jobs",
    "SET status = 'failed', error_code = 'LEASE_EXPIRED_MAX_ATTEMPTS',",
    "lease_token_hash = NULL, lease_expires_at = NULL, lease_deadline_at = NULL,",
    "claimed_at = NULL, result_lease_token_hash = NULL, completed_at = ?, updated_at = ?",
    "WHERE status = 'claimed' AND lease_expires_at <= ? AND attempts >= max_attempts",
  ].join(" ");
  await db.prepare(expireSql).bind(nowText, nowText, nowText).run();

  const claimSql = [
    "UPDATE affiliate_jobs",
    "SET status = 'claimed', attempts = attempts + 1, lease_token_hash = ?,",
    "lease_expires_at = ?, lease_deadline_at = ?, claimed_at = ?, updated_at = ?,",
    "result_lease_token_hash = NULL, error_code = NULL, result_json = NULL,",
    "result_checksum = NULL, completed_at = NULL",
    "WHERE id = (",
    "SELECT id FROM affiliate_jobs WHERE attempts < max_attempts",
    taskType ? "AND task_type = ?" : "",
    "AND (status = 'queued' OR (status = 'claimed' AND lease_expires_at <= ?))",
    "ORDER BY created_at ASC, id ASC LIMIT 1",
    ") AND attempts < max_attempts AND",
    "(status = 'queued' OR (status = 'claimed' AND lease_expires_at <= ?))",
    "RETURNING id, task_type, input_ref, dataset_version, model_version,",
    "attempts, max_attempts, created_at, claimed_at, lease_expires_at, lease_deadline_at",
  ].join(" ");
  const claimBindings: unknown[] = [
    leaseTokenHash,
    leaseExpiresAt,
    leaseDeadlineAt,
    nowText,
    nowText,
  ];
  if (taskType) claimBindings.push(taskType);
  claimBindings.push(nowText, nowText);
  const claimed = await db.prepare(claimSql).bind(...claimBindings).first();

  if (!claimed) {
    return jsonResponse(request, env, 200, {
      job: null,
      message: "No eligible job is currently queued.",
    });
  }

  return jsonResponse(request, env, 200, {
    job: claimed,
    lease_token: leaseToken,
    lease_expires_at: leaseExpiresAt,
    lease_deadline_at: leaseDeadlineAt,
  });
}

async function heartbeatJob(
  request: Request,
  env: Env,
  jobId: string,
): Promise<Response> {
  const leaseToken = requireLeaseHeader(request);
  const leaseHash = await sha256Hex(leaseToken);
  const now = new Date();
  const nowText = now.toISOString();
  const leaseExpiresAt = new Date(now.getTime() + LEASE_DURATION_MS).toISOString();

  const heartbeatSql = [
    "UPDATE affiliate_jobs SET lease_expires_at = MIN(?, lease_deadline_at), updated_at = ?",
    "WHERE id = ? AND status = 'claimed' AND lease_token_hash = ?",
    "AND lease_expires_at > ? AND lease_deadline_at > ?",
    "RETURNING id, status, lease_expires_at, lease_deadline_at",
  ].join(" ");
  const updated = await requireDatabase(env).prepare(heartbeatSql).bind(
    leaseExpiresAt,
    nowText,
    jobId,
    leaseHash,
    nowText,
    nowText,
  ).first();

  if (!updated) throwHttp(409, "JOB_LEASE_EXPIRED", "The job lease is missing, expired, or no longer current.");
  return jsonResponse(request, env, 200, { job: updated });
}

async function submitJobResult(
  request: Request,
  env: Env,
  jobId: string,
): Promise<Response> {
  const leaseToken = requireLeaseHeader(request);
  requireJsonContentType(request);
  const result = validateResultPayload(await readJson(request, MAX_RESULT_BODY_BYTES));
  const resultJson = canonicalJson(result);
  const resultChecksum = await sha256Hex(resultJson);
  const db = requireDatabase(env);

  const leaseHash = await sha256Hex(leaseToken);
  const existing = await db.prepare(
    "SELECT id, status, result_checksum, result_lease_token_hash FROM affiliate_jobs WHERE id = ? LIMIT 1",
  ).bind(jobId).first();
  if (!existing) throwHttp(404, "JOB_NOT_FOUND", "The requested job was not found.");

  if (
    existing.result_checksum === resultChecksum &&
    existing.result_lease_token_hash === leaseHash &&
    existing.status !== "claimed"
  ) {
    return jsonResponse(request, env, 200, {
      accepted: true,
      replay: true,
      status: existing.status,
    });
  }

  const nowText = new Date().toISOString();
  const resultSql = [
    "UPDATE affiliate_jobs SET",
    "status = CASE WHEN ? = 'completed' THEN 'completed'",
    "WHEN attempts < max_attempts THEN 'queued' ELSE 'failed' END,",
    "error_code = ?, result_json = ?, result_checksum = ?,",
    "result_lease_token_hash = ?,",
    "lease_token_hash = NULL, lease_expires_at = NULL, lease_deadline_at = NULL, claimed_at = NULL,",
    "completed_at = CASE WHEN ? = 'completed' OR attempts >= max_attempts THEN ? ELSE NULL END,",
    "updated_at = ?",
    "WHERE id = ? AND status = 'claimed' AND lease_token_hash = ? AND lease_expires_at > ?",
    "RETURNING status, attempts, max_attempts",
  ].join(" ");
  const updated = await db.prepare(resultSql).bind(
    result.status,
    result.error_code ?? null,
    resultJson,
    resultChecksum,
    leaseHash,
    result.status,
    nowText,
    nowText,
    jobId,
    leaseHash,
    nowText,
  ).first();

  if (!updated) {
    const latest = await db.prepare(
      "SELECT status, result_checksum, result_lease_token_hash FROM affiliate_jobs WHERE id = ? LIMIT 1",
    ).bind(jobId).first();

    if (
      latest &&
      latest.result_checksum === resultChecksum &&
      latest.result_lease_token_hash === leaseHash &&
      latest.status !== "claimed"
    ) {
      return jsonResponse(request, env, 200, {
        accepted: true,
        replay: true,
        status: latest.status,
      });
    }
    throwHttp(409, "JOB_LEASE_INVALID", "The job lease is stale, expired, or no longer current.");
  }

  return jsonResponse(request, env, 200, {
    accepted: true,
    replay: false,
    status: updated.status,
    attempts: updated.attempts,
    max_attempts: updated.max_attempts,
    retry_scheduled: result.status === "failed" && updated.status === "queued",
  });
}

function isValidationError(error: unknown): error is ValidationError {
  return error instanceof ValidationError;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      enforceOrigin(request, env);
      const url = new URL(request.url);
      const path = url.pathname.replace(/\/+$/, "") || "/";

      if (request.method === "OPTIONS") {
        return new Response(null, {
          status: 204,
          headers: baseHeaders(request, env),
        });
      }

      if (request.method === "GET" && path === "/healthz") {
        return jsonResponse(request, env, 200, { ok: true, service: "affiliate-job-api" });
      }

      if (request.method === "GET" && path === "/readyz") {
        const db = requireDatabase(env);
        try {
          const table = await db.prepare(
            "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ? LIMIT 1",
          ).bind("affiliate_jobs").first();
          if (!table || table.name !== "affiliate_jobs") {
            throwHttp(503, "DATABASE_SCHEMA_NOT_READY", "The Affiliate job schema is not ready.");
          }
          return jsonResponse(request, env, 200, {
            ok: true,
            service: "affiliate-job-api",
            dependencies: { database: "ready", schema: "affiliate_jobs" },
          });
        } catch (error) {
          if (error instanceof HttpError) throw error;
          throwHttp(503, "DATABASE_UNAVAILABLE", "The Affiliate job database is temporarily unavailable.");
        }
      }

      if (request.method === "POST" && path === "/v1/jobs") {
        return await createJob(request, env);
      }

      if (request.method === "GET" && path === "/v1/jobs") {
        return await listJobs(request, env);
      }

      const getMatch = /^\/v1\/jobs\/([0-9a-f-]{36})$/i.exec(path);
      if (request.method === "GET" && getMatch) {
        if (!UUID_RE.test(getMatch[1])) throwHttp(404, "JOB_NOT_FOUND", "The requested job was not found.");
        return await getJob(request, env, getMatch[1]);
      }

      if (request.method === "POST" && path === "/internal/v1/jobs/claim") {
        const requestedTaskTypes = url.searchParams.getAll("task_type");
        if (requestedTaskTypes.length > 1) {
          throwHttp(400, "INVALID_TASK_TYPE_FILTER", "Specify at most one task_type filter.");
        }
        return await claimJob(request, env, requestedTaskTypes[0] ?? null);
      }

      const heartbeatMatch = /^\/internal\/v1\/jobs\/([0-9a-f-]{36})\/heartbeat$/i.exec(path);
      if (request.method === "POST" && heartbeatMatch) {
        if (!UUID_RE.test(heartbeatMatch[1])) throwHttp(404, "JOB_NOT_FOUND", "The requested job was not found.");
        return await heartbeatJob(request, env, heartbeatMatch[1]);
      }

      const resultMatch = /^\/internal\/v1\/jobs\/([0-9a-f-]{36})\/result$/i.exec(path);
      if (request.method === "POST" && resultMatch) {
        if (!UUID_RE.test(resultMatch[1])) throwHttp(404, "JOB_NOT_FOUND", "The requested job was not found.");
        return await submitJobResult(request, env, resultMatch[1]);
      }

      throwHttp(404, "ROUTE_NOT_FOUND", "The requested route was not found.");
    } catch (error) {
      if (error instanceof HttpError) {
        return jsonResponse(request, env, error.status, {
          error: error.message,
          code: error.code,
        });
      }
      if (isValidationError(error)) {
        return jsonResponse(request, env, 400, {
          error: error.message,
          code: error.code,
        });
      }

      console.error(JSON.stringify({
        event: "affiliate_job_api_error",
        path: new URL(request.url).pathname,
        error_name: error instanceof Error ? error.name : "UnknownError",
      }));
      return jsonResponse(request, env, 500, {
        error: "The request could not be completed.",
        code: "INTERNAL_ERROR",
      });
    }
  },
};
