export type JobTaskType =
  | "daily_data_prep"
  | "product_intelligence"
  | "content_batch"
  | "video_analysis"
  | "model_training"
  | "model_evaluation";

export type JobStatus = "queued" | "claimed" | "completed" | "failed";

export interface CreateJobInput {
  task_type: JobTaskType;
  input_ref: string;
  dataset_version?: string;
  model_version?: string;
}

export interface JobArtifact {
  ref: string;
  sha256: string;
  size_bytes: number;
  media_type:
    | "application/json"
    | "application/x-parquet"
    | "application/zip"
    | "application/octet-stream"
    | "model/onnx";
}

export interface JobResultInput {
  status: "completed" | "failed";
  error_code?: string;
  metrics?: Record<string, number>;
  artifact?: JobArtifact;
}

export class ValidationError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "ValidationError";
    this.code = code;
  }
}

export const TASK_TYPES = new Set<JobTaskType>([
  "daily_data_prep",
  "product_intelligence",
  "content_batch",
  "video_analysis",
  "model_training",
  "model_evaluation",
]);

const VERSION_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const INPUT_REF_RE = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/;
const ERROR_CODE_RE = /^[A-Z][A-Z0-9_]{1,63}$/;
const SHA256_RE = /^[a-f0-9]{64}$/i;
const MAX_METRICS = 30;
const MAX_ARTIFACT_BYTES = 5 * 1024 * 1024 * 1024;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasOnlyKeys(value: Record<string, unknown>, allowed: string[]): boolean {
  return Object.keys(value).every((key) => allowed.includes(key));
}

export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) {
    return "[" + value.map((item) => canonicalJson(item)).join(",") + "]";
  }
  if (isRecord(value)) {
    const keys = Object.keys(value).sort();
    return "{" + keys
      .map((key) => JSON.stringify(key) + ":" + canonicalJson(value[key]))
      .join(",") + "}";
  }
  return JSON.stringify(value);
}

export function validateCreatePayload(value: unknown): CreateJobInput {
  if (!isRecord(value) || !hasOnlyKeys(value, [
    "task_type",
    "input_ref",
    "dataset_version",
    "model_version",
  ])) {
    throw new ValidationError(
      "INVALID_JOB_PAYLOAD",
      "Job payload must contain only supported fields.",
    );
  }

  if (typeof value.task_type !== "string" || !TASK_TYPES.has(value.task_type as JobTaskType)) {
    throw new ValidationError("INVALID_TASK_TYPE", "The requested task type is not supported.");
  }

  if (
    typeof value.input_ref !== "string" ||
    !INPUT_REF_RE.test(value.input_ref) ||
    value.input_ref.includes("..") ||
    value.input_ref.includes("//") ||
    value.input_ref.startsWith("/")
  ) {
    throw new ValidationError(
      "INVALID_INPUT_REFERENCE",
      "input_ref must be a bounded opaque reference, not a URL or filesystem path.",
    );
  }

  if (
    value.dataset_version !== undefined &&
    (typeof value.dataset_version !== "string" || !VERSION_RE.test(value.dataset_version))
  ) {
    throw new ValidationError("INVALID_DATASET_VERSION", "dataset_version is invalid.");
  }

  if (
    value.model_version !== undefined &&
    (typeof value.model_version !== "string" || !VERSION_RE.test(value.model_version))
  ) {
    throw new ValidationError("INVALID_MODEL_VERSION", "model_version is invalid.");
  }

  return {
    task_type: value.task_type as JobTaskType,
    input_ref: value.input_ref,
    ...(typeof value.dataset_version === "string" ? { dataset_version: value.dataset_version } : {}),
    ...(typeof value.model_version === "string" ? { model_version: value.model_version } : {}),
  };
}

export function validateResultPayload(value: unknown): JobResultInput {
  if (!isRecord(value) || !hasOnlyKeys(value, ["status", "error_code", "metrics", "artifact"])) {
    throw new ValidationError(
      "INVALID_JOB_RESULT",
      "Job result must contain only supported fields.",
    );
  }

  if (value.status !== "completed" && value.status !== "failed") {
    throw new ValidationError(
      "INVALID_JOB_RESULT_STATUS",
      "The result status must be completed or failed.",
    );
  }

  let errorCode: string | undefined;
  if (value.status === "failed") {
    if (typeof value.error_code !== "string" || !ERROR_CODE_RE.test(value.error_code)) {
      throw new ValidationError(
        "INVALID_JOB_ERROR_CODE",
        "Failed jobs require a bounded uppercase error_code.",
      );
    }
    errorCode = value.error_code;
  } else if (value.error_code !== undefined) {
    throw new ValidationError(
      "INVALID_JOB_ERROR_CODE",
      "Completed jobs cannot include an error_code.",
    );
  }

  let metrics: Record<string, number> | undefined;
  if (value.metrics !== undefined) {
    if (!isRecord(value.metrics) || Object.keys(value.metrics).length > MAX_METRICS) {
      throw new ValidationError(
        "INVALID_JOB_METRICS",
        "metrics must contain at most 30 entries.",
      );
    }
    metrics = {};
    for (const [key, metric] of Object.entries(value.metrics)) {
      if (
        !/^[a-z][a-z0-9_.-]{0,47}$/i.test(key) ||
        typeof metric !== "number" ||
        !Number.isFinite(metric) ||
        Math.abs(metric) > 1e15
      ) {
        throw new ValidationError(
          "INVALID_JOB_METRICS",
          "Metric names and values must be bounded and finite.",
        );
      }
      metrics[key] = metric;
    }
  }

  let artifact: JobArtifact | undefined;
  if (value.artifact !== undefined) {
    if (!isRecord(value.artifact) || !hasOnlyKeys(value.artifact, [
      "ref", "sha256", "size_bytes", "media_type",
    ])) {
      throw new ValidationError("INVALID_JOB_ARTIFACT", "Artifact metadata contains unsupported fields.");
    }

    const ref = value.artifact.ref;
    const checksum = value.artifact.sha256;
    const size = value.artifact.size_bytes;
    const mediaType = value.artifact.media_type;
    const allowedMediaTypes = new Set([
      "application/json",
      "application/x-parquet",
      "application/zip",
      "application/octet-stream",
      "model/onnx",
    ]);

    if (
      typeof ref !== "string" ||
      !/^datasets\/[A-Za-z0-9][A-Za-z0-9._/-]{0,190}$/.test(ref) ||
      ref.includes("..") ||
      ref.includes("//") ||
      typeof checksum !== "string" ||
      !SHA256_RE.test(checksum) ||
      typeof size !== "number" ||
      !Number.isSafeInteger(size) ||
      size < 0 ||
      size > MAX_ARTIFACT_BYTES ||
      typeof mediaType !== "string" ||
      !allowedMediaTypes.has(mediaType)
    ) {
      throw new ValidationError(
        "INVALID_JOB_ARTIFACT",
        "Artifact reference, checksum, size, or media type is invalid.",
      );
    }

    artifact = {
      ref,
      sha256: checksum.toLowerCase(),
      size_bytes: size,
      media_type: mediaType as JobArtifact["media_type"],
    };
  }

  return {
    status: value.status,
    ...(errorCode ? { error_code: errorCode } : {}),
    ...(metrics ? { metrics } : {}),
    ...(artifact ? { artifact } : {}),
  };
}

export function validateIdempotencyKey(value: string | null): string {
  if (!value || !/^[A-Za-z0-9][A-Za-z0-9._:-]{15,127}$/.test(value)) {
    throw new ValidationError(
      "INVALID_IDEMPOTENCY_KEY",
      "Idempotency-Key must contain 16 to 128 safe characters.",
    );
  }
  return value;
}
