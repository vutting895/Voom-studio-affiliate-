import { spawn } from "node:child_process";
import { createReadStream } from "node:fs";
import { lstat, realpath } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";

export type VideoProfile = "vertical_9_16" | "landscape_16_9" | "square_1_1";

export interface RenderScene {
  /** Absolute path resolved by the trusted asset service, never directly from request JSON. */
  assetPath: string;
  /** Must come from server-side media probing, not the filename extension. */
  mediaKind: "image" | "video";
  durationMs: number;
}

export interface OfflineRenderRequest {
  inputRoot: string;
  outputRoot: string;
  outputPath: string;
  profile: VideoProfile;
  scenes: RenderScene[];
}

export interface RenderPlan {
  binary: string;
  args: string[];
  width: number;
  height: number;
  durationMs: number;
}

const PROFILE_DIMENSIONS: Record<VideoProfile, { width: number; height: number }> = {
  vertical_9_16: { width: 1080, height: 1920 },
  landscape_16_9: { width: 1920, height: 1080 },
  square_1_1: { width: 1080, height: 1080 },
};

const MIN_SCENE_MS = 1_000;
const MAX_SCENE_MS = 15_000;
const MAX_TOTAL_MS = 60_000;
const MAX_SCENES = 12;

function isWithinDirectory(root: string, candidate: string): boolean {
  const relative = path.relative(path.resolve(root), path.resolve(candidate));
  return relative !== "" && relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

/**
 * Resolve a managed media file while rejecting symlinks in every path
 * component. Call this in the trusted asset/worker layer before FFmpeg.
 */
async function resolveManagedRegularFile(rootPath: string, candidatePath: string): Promise<string> {
  const absoluteRoot = path.resolve(rootPath);
  const absoluteCandidate = path.resolve(candidatePath);
  if (!isWithinDirectory(absoluteRoot, absoluteCandidate)) {
    throw new Error("Managed media path must be inside its configured directory");
  }

  const rootInfo = await lstat(absoluteRoot);
  if (rootInfo.isSymbolicLink() || !rootInfo.isDirectory()) {
    throw new Error("Managed media root must be a real directory");
  }

  const relative = path.relative(absoluteRoot, absoluteCandidate);
  const segments = relative.split(path.sep);
  let current = absoluteRoot;
  for (let index = 0; index < segments.length; index += 1) {
    current = path.join(current, segments[index]);
    const info = await lstat(current);
    if (info.isSymbolicLink()) {
      throw new Error("Managed media paths must not contain symbolic links");
    }
    if (index < segments.length - 1 && !info.isDirectory()) {
      throw new Error("Managed media path components must be directories");
    }
    if (index === segments.length - 1 && !info.isFile()) {
      throw new Error("Managed media asset must be a regular file");
    }
  }

  const resolvedRoot = await realpath(absoluteRoot);
  const resolvedCandidate = await realpath(absoluteCandidate);
  if (!isWithinDirectory(resolvedRoot, resolvedCandidate)) {
    throw new Error("Managed media path resolves outside its configured directory");
  }
  return resolvedCandidate;
}

/**
 * Resolve an uploaded asset from a server-controlled storage root. Never pass
 * a request-body path directly to FFmpeg; resolve it through this boundary.
 */
export async function resolveManagedInputAsset(inputRoot: string, assetPath: string): Promise<string> {
  return resolveManagedRegularFile(inputRoot, assetPath);
}


/**
 * Build a deterministic, offline FFmpeg plan. The caller must resolve assets
 * through the authenticated Affiliate asset service and probe media before
 * constructing this request. No user-controlled shell string is executed.
 */
export function buildOfflineRenderPlan(
  request: OfflineRenderRequest,
  ffmpegPath = "ffmpeg"
): RenderPlan {
  if (!request || !Array.isArray(request.scenes) || request.scenes.length < 1 || request.scenes.length > MAX_SCENES) {
    throw new Error(`scenes must contain between 1 and ${MAX_SCENES} items`);
  }

  const dimensions = PROFILE_DIMENSIONS[request.profile];
  if (!dimensions) throw new Error("Unsupported video profile");
  if (!isWithinDirectory(request.outputRoot, request.outputPath)) {
    throw new Error("Output path must be inside the managed output directory");
  }

  let durationMs = 0;
  const args: string[] = ["-hide_banner", "-nostdin", "-y"];

  request.scenes.forEach((scene, index) => {
    if (!scene || !["image", "video"].includes(scene.mediaKind)) {
      throw new Error(`Scene ${index + 1} has an unsupported media kind`);
    }
    if (!Number.isInteger(scene.durationMs) || scene.durationMs < MIN_SCENE_MS || scene.durationMs > MAX_SCENE_MS) {
      throw new Error(`Scene ${index + 1} duration must be between 1000 and 15000 milliseconds`);
    }
    if (!isWithinDirectory(request.inputRoot, scene.assetPath)) {
      throw new Error(`Scene ${index + 1} asset path must be inside the managed input directory`);
    }

    durationMs += scene.durationMs;
    if (durationMs > MAX_TOTAL_MS) {
      throw new Error("Total render duration cannot exceed 60000 milliseconds");
    }

    if (scene.mediaKind === "image") {
      args.push("-loop", "1", "-t", (scene.durationMs / 1000).toFixed(3), "-i", scene.assetPath);
    } else {
      args.push("-i", scene.assetPath);
    }
  });

  const filters = request.scenes.map((scene, index) => {
    const seconds = (scene.durationMs / 1000).toFixed(3);
    return `[${index}:v]setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=${seconds},trim=duration=${seconds},setpts=PTS-STARTPTS,scale=${dimensions.width}:${dimensions.height}:force_original_aspect_ratio=increase,crop=${dimensions.width}:${dimensions.height},fps=30,setsar=1,format=yuv420p[v${index}]`;
  });
  const concatInputs = request.scenes.map((_, index) => `[v${index}]`).join("");
  filters.push(`${concatInputs}concat=n=${request.scenes.length}:v=1:a=0[vout]`);

  args.push(
    "-filter_complex", filters.join(";"),
    "-map", "[vout]",
    "-an",
    "-c:v", "libx264",
    "-preset", "veryfast",
    "-crf", "23",
    "-pix_fmt", "yuv420p",
    "-movflags", "+faststart",
    "-t", (durationMs / 1000).toFixed(3),
    request.outputPath
  );

  return {
    binary: ffmpegPath,
    args,
    width: dimensions.width,
    height: dimensions.height,
    durationMs,
  };
}

export interface FfmpegExecutionOptions {
  timeoutMs?: number;
  signal?: AbortSignal;
  maxStderrBytes?: number;
}

/**
 * Execute FFmpeg without a shell. This function does not claim output success:
 * the caller must run ffprobe, hash the file, and persist verified metadata.
 */
export async function executeFfmpegPlan(
  plan: RenderPlan,
  options: FfmpegExecutionOptions = {}
): Promise<{ exitCode: number; stderr: string }> {
  const timeoutMs = options.timeoutMs ?? 120_000;
  const maxStderrBytes = options.maxStderrBytes ?? 16_384;
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 600_000) {
    throw new Error("timeoutMs must be an integer between 1 and 600000");
  }
  if (!Number.isInteger(maxStderrBytes) || maxStderrBytes < 0 || maxStderrBytes > 1_048_576) {
    throw new Error("maxStderrBytes must be an integer between 0 and 1048576");
  }
  if (!plan.binary || !Array.isArray(plan.args) || plan.args.some((arg) => typeof arg !== "string")) {
    throw new Error("Invalid FFmpeg render plan");
  }
  if (options.signal?.aborted) throw new Error("FFmpeg execution aborted");

  return new Promise((resolve, reject) => {
    const child = spawn(plan.binary, plan.args, { shell: false, stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    let settled = false;
    const finish = (error?: Error, exitCode?: number | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", abort);
      if (error) reject(error);
      else if (exitCode !== 0) reject(new Error(`FFmpeg exited with code ${String(exitCode)}: ${stderr}`));
      else resolve({ exitCode: 0, stderr });
    };
    const abort = () => {
      child.kill("SIGTERM");
      finish(new Error("FFmpeg execution aborted"));
    };
    const timer = setTimeout(() => {
      child.kill("SIGTERM");
      finish(new Error("FFmpeg execution timed out"));
    }, timeoutMs);

    options.signal?.addEventListener("abort", abort, { once: true });
    child.stderr?.on("data", (chunk: Buffer) => {
      if (stderr.length < maxStderrBytes) {
        stderr += chunk.toString("utf8").slice(0, maxStderrBytes - stderr.length);
      }
    });
    child.on("error", (error) => finish(error));
    child.on("close", (code) => finish(undefined, code));
  });
}


export interface FfprobeVerificationOptions {
  timeoutMs?: number;
  signal?: AbortSignal;
  maxOutputBytes?: number;
}

export interface VerifiedArtifact {
  path: string;
  sha256: string;
  byteSize: number;
  durationSeconds: number;
  width: number;
  height: number;
  videoCodec: string;
}

/**
 * Verify an artifact after FFmpeg exits successfully. This function fails
 * closed: it does not create or persist a "completed" job state.
 */
export async function verifyRenderedArtifact(
  artifactPath: string,
  outputRoot: string,
  expected: Pick<RenderPlan, "width" | "height" | "durationMs">,
  ffprobePath = "ffprobe",
  options: FfprobeVerificationOptions = {}
): Promise<VerifiedArtifact> {
  const timeoutMs = options.timeoutMs ?? 15_000;
  const maxOutputBytes = options.maxOutputBytes ?? 65_536;
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 120_000) {
    throw new Error("ffprobe timeoutMs must be an integer between 1 and 120000");
  }
  if (!Number.isInteger(maxOutputBytes) || maxOutputBytes < 1 || maxOutputBytes > 1_048_576) {
    throw new Error("ffprobe maxOutputBytes must be an integer between 1 and 1048576");
  }
  if (options.signal?.aborted) throw new Error("ffprobe verification aborted");

  const root = await realpath(outputRoot);
  const resolvedArtifact = await resolveManagedRegularFile(outputRoot, artifactPath);
  const relative = path.relative(root, resolvedArtifact);
  if (relative === "" || relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
    throw new Error("Rendered artifact must resolve inside the managed output directory");
  }

  const fileInfo = await lstat(resolvedArtifact);
  if (!fileInfo.isFile() || fileInfo.isSymbolicLink() || fileInfo.size <= 0) {
    throw new Error("Rendered artifact must be a non-empty regular file");
  }

  const probe = await new Promise<{ stdout: string; stderr: string }>((resolve, reject) => {
    const child = spawn(ffprobePath, [
      "-v", "error",
      "-show_entries", "format=duration:stream=codec_type,codec_name,width,height",
      "-of", "json",
      resolvedArtifact,
    ], { shell: false, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    let settled = false;
    const finish = (error?: Error, code?: number | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", abort);
      if (error) reject(error);
      else if (code !== 0) reject(new Error(`ffprobe exited with code ${String(code)}: ${stderr}`));
      else resolve({ stdout, stderr });
    };
    const abort = () => {
      child.kill("SIGTERM");
      finish(new Error("ffprobe verification aborted"));
    };
    const timer = setTimeout(() => {
      child.kill("SIGTERM");
      finish(new Error("ffprobe verification timed out"));
    }, timeoutMs);

    options.signal?.addEventListener("abort", abort, { once: true });
    child.stdout?.on("data", (chunk: Buffer) => {
      if (stdout.length < maxOutputBytes) stdout += chunk.toString("utf8").slice(0, maxOutputBytes - stdout.length);
    });
    child.stderr?.on("data", (chunk: Buffer) => {
      if (stderr.length < 8_192) stderr += chunk.toString("utf8").slice(0, 8_192 - stderr.length);
    });
    child.on("error", (error) => finish(error));
    child.on("close", (code) => finish(undefined, code));
  });

  let metadata: {
    format?: { duration?: string };
    streams?: Array<{ codec_type?: string; codec_name?: string; width?: number; height?: number }>;
  };
  try {
    metadata = JSON.parse(probe.stdout);
  } catch {
    throw new Error("ffprobe returned invalid JSON");
  }

  const video = metadata.streams?.find((stream) => stream.codec_type === "video");
  const durationSeconds = Number(metadata.format?.duration);
  if (!video || !Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    throw new Error("Artifact has no valid video stream or duration");
  }
  if (video.width !== expected.width || video.height !== expected.height) {
    throw new Error("Rendered artifact dimensions do not match the requested profile");
  }
  const expectedSeconds = expected.durationMs / 1000;
  if (Math.abs(durationSeconds - expectedSeconds) > 0.75) {
    throw new Error("Rendered artifact duration does not match the requested timeline");
  }

  const hash = createHash("sha256");
  await new Promise<void>((resolve, reject) => {
    const stream = createReadStream(resolvedArtifact);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("error", reject);
    stream.on("end", resolve);
  });

  return {
    path: resolvedArtifact,
    sha256: hash.digest("hex"),
    byteSize: fileInfo.size,
    durationSeconds,
    width: video.width!,
    height: video.height!,
    videoCodec: video.codec_name ?? "unknown",
  };
}
