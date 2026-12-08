import assert from "node:assert/strict";
import test from "node:test";
import {
  canonicalJson,
  validateCreatePayload,
  validateIdempotencyKey,
  validateResultPayload,
  ValidationError,
} from "../serverless/affiliate-jobs/src/contracts.ts";

function expectCode(run: () => unknown, code: string) {
  assert.throws(run, (error: unknown) => {
    assert.ok(error instanceof ValidationError);
    assert.equal(error.code, code);
    return true;
  });
}

test("accepts a bounded Affiliate AI task payload", () => {
  assert.deepEqual(validateCreatePayload({
    task_type: "model_training",
    input_ref: "datasets/catalog/2026-11-07",
    dataset_version: "daily-2026.11.07",
    model_version: "affiliate-xgb-v1",
  }), {
    task_type: "model_training",
    input_ref: "datasets/catalog/2026-11-07",
    dataset_version: "daily-2026.11.07",
    model_version: "affiliate-xgb-v1",
  });
});

test("rejects unsupported task types, extra keys, and invalid input references", () => {
  expectCode(
    () => validateCreatePayload({ task_type: "shell", input_ref: "datasets/a" }),
    "INVALID_TASK_TYPE",
  );
  expectCode(
    () => validateCreatePayload({ task_type: "content_batch", input_ref: "datasets/a", owner_id: "owner" }),
    "INVALID_JOB_PAYLOAD",
  );
  for (const input_ref of ["../secret", "https://example.com/data", "/etc/passwd", "datasets//x", "datasets/../x"]) {
    expectCode(
      () => validateCreatePayload({ task_type: "content_batch", input_ref }),
      "INVALID_INPUT_REFERENCE",
    );
  }
});

test("rejects invalid dataset/model versions", () => {
  expectCode(
    () => validateCreatePayload({ task_type: "daily_data_prep", input_ref: "datasets/daily", dataset_version: "../bad" }),
    "INVALID_DATASET_VERSION",
  );
  expectCode(
    () => validateCreatePayload({ task_type: "daily_data_prep", input_ref: "datasets/daily", model_version: "x".repeat(65) }),
    "INVALID_MODEL_VERSION",
  );
});

test("accepts a completed result with finite metrics and checksum metadata", () => {
  const result = validateResultPayload({
    status: "completed",
    metrics: { rows_processed: 150, loss: 0.125 },
    artifact: {
      ref: "datasets/models/run-001/model.onnx",
      sha256: "a".repeat(64),
      size_bytes: 4096,
      media_type: "model/onnx",
    },
  });
  assert.equal(result.status, "completed");
  assert.equal(result.metrics?.rows_processed, 150);
  assert.equal(result.artifact?.sha256, "a".repeat(64));
});

test("requires a bounded error code for failed jobs", () => {
  expectCode(() => validateResultPayload({ status: "failed" }), "INVALID_JOB_ERROR_CODE");
  expectCode(() => validateResultPayload({ status: "failed", error_code: "network error" }), "INVALID_JOB_ERROR_CODE");
  expectCode(() => validateResultPayload({ status: "completed", error_code: "FAILED" }), "INVALID_JOB_ERROR_CODE");
});

test("rejects non-finite, excessive, or malformed metrics", () => {
  expectCode(
    () => validateResultPayload({ status: "completed", metrics: { loss: Number.NaN } }),
    "INVALID_JOB_METRICS",
  );
  expectCode(
    () => validateResultPayload({ status: "completed", metrics: { loss: Number.POSITIVE_INFINITY } }),
    "INVALID_JOB_METRICS",
  );
  expectCode(
    () => validateResultPayload({ status: "completed", metrics: { "not a metric": 1 } }),
    "INVALID_JOB_METRICS",
  );
  const tooMany = Object.fromEntries(Array.from({ length: 31 }, (_, i) => ["metric_" + i, i]));
  expectCode(
    () => validateResultPayload({ status: "completed", metrics: tooMany }),
    "INVALID_JOB_METRICS",
  );
});

test("rejects untrusted or malformed artifact metadata", () => {
  const base = {
    ref: "datasets/models/model.onnx",
    sha256: "b".repeat(64),
    size_bytes: 1024,
    media_type: "model/onnx",
  };
  for (const artifact of [
    { ...base, ref: "https://evil.example/file" },
    { ...base, ref: "datasets/../secret" },
    { ...base, sha256: "bad" },
    { ...base, size_bytes: 5 * 1024 * 1024 * 1024 + 1 },
    { ...base, media_type: "text/html" },
    { ...base, unexpected: "field" },
  ]) {
    expectCode(
      () => validateResultPayload({ status: "completed", artifact }),
      "INVALID_JOB_ARTIFACT",
    );
  }
});

test("idempotency keys are required and bounded", () => {
  assert.equal(validateIdempotencyKey("affiliate:request:000001"), "affiliate:request:000001");
  for (const key of [null, "", "short", "x".repeat(129), "has spaces at the end"]) {
    expectCode(() => validateIdempotencyKey(key), "INVALID_IDEMPOTENCY_KEY");
  }
});

test("canonical JSON is stable regardless of object key insertion order", () => {
  assert.equal(
    canonicalJson({ model: "v1", task: { z: 1, a: 2 } }),
    canonicalJson({ task: { a: 2, z: 1 }, model: "v1" }),
  );
});
