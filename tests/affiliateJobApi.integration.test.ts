import assert from "node:assert/strict";
import test from "node:test";
import worker from "../serverless/affiliate-jobs/src/index.ts";

const OWNER_ID = "123e4567-e89b-42d3-a456-426614174000";
const AUTH_ENV = {
  SUPABASE_URL: "https://affiliate-project.supabase.co",
  SUPABASE_PUBLISHABLE_KEY: "public-test-key",
  SUPABASE_OWNER_USER_ID: OWNER_ID,
};

type WorkerEnv = Parameters<typeof worker.fetch>[1];

async function withVerifiedOwner<T>(run: () => Promise<T>): Promise<T> {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(
    JSON.stringify({ id: OWNER_ID }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
  try {
    return await run();
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test("health endpoint is minimal and does not require auth or D1", async () => {
  const response = await worker.fetch(
    new Request("https://jobs.example.com/healthz"),
    {} as WorkerEnv,
  );
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    ok: true,
    service: "affiliate-job-api",
  });
});

test("readiness fails closed when the D1 binding is missing", async () => {
  const response = await worker.fetch(
    new Request("https://jobs.example.com/readyz"),
    {} as WorkerEnv,
  );
  assert.equal(response.status, 503);
  assert.equal((await response.json()).code, "DATABASE_NOT_CONFIGURED");
});

test("readiness confirms the Affiliate D1 table through the binding", async () => {
  let preparedSql = "";
  let boundValues: unknown[] = [];
  const env = {
    DB: {
      prepare(sql: string) {
        preparedSql = sql;
        return {
          bind(...values: unknown[]) {
            boundValues = values;
            return { first: async () => ({ name: "affiliate_jobs" }) };
          },
        };
      },
    },
  } as unknown as WorkerEnv;

  const response = await worker.fetch(
    new Request("https://jobs.example.com/readyz"),
    env,
  );
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    ok: true,
    service: "affiliate-job-api",
    dependencies: { database: "ready", schema: "affiliate_jobs" },
  });
  assert.match(preparedSql, /sqlite_master/);
  assert.deepEqual(boundValues, ["affiliate_jobs"]);
});

test("readiness rejects a D1 database without the Affiliate job table", async () => {
  const env = {
    DB: {
      prepare() {
        return {
          bind() {
            return { first: async () => null };
          },
        };
      },
    },
  } as unknown as WorkerEnv;

  const response = await worker.fetch(
    new Request("https://jobs.example.com/readyz"),
    env,
  );
  assert.equal(response.status, 503);
  assert.equal((await response.json()).code, "DATABASE_SCHEMA_NOT_READY");
});

test("rejects browser origins not present in the explicit allowlist", async () => {
  const response = await worker.fetch(
    new Request("https://jobs.example.com/healthz", {
      headers: { Origin: "https://untrusted.example.com" },
    }),
    { ALLOWED_ORIGINS: "https://dashboard.example.com" } as WorkerEnv,
  );
  assert.equal(response.status, 403);
  assert.equal((await response.json()).code, "ORIGIN_NOT_ALLOWED");
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), null);
});

test("returns 401 when a user route has no bearer token", async () => {
  const response = await worker.fetch(
    new Request("https://jobs.example.com/v1/jobs", {
      method: "POST",
      headers: { "Idempotency-Key": "affiliate:request:000001" },
      body: JSON.stringify({
        task_type: "content_batch",
        input_ref: "datasets/content/2026-11-07",
      }),
    }),
    AUTH_ENV as WorkerEnv,
  );
  assert.equal(response.status, 401);
  assert.equal((await response.json()).code, "AUTH_REQUIRED");
});

test("worker claim fails closed when the worker secret is not configured", async () => {
  const response = await worker.fetch(
    new Request("https://jobs.example.com/internal/v1/jobs/claim", {
      method: "POST",
      headers: { Authorization: "Bearer " + "w".repeat(40) },
    }),
    {} as WorkerEnv,
  );
  assert.equal(response.status, 503);
  assert.equal((await response.json()).code, "WORKER_AUTH_NOT_CONFIGURED");
});

test("worker claim rejects an invalid worker bearer", async () => {
  const response = await worker.fetch(
    new Request("https://jobs.example.com/internal/v1/jobs/claim", {
      method: "POST",
      headers: { Authorization: "Bearer " + "w".repeat(40) },
    }),
    { JOB_WORKER_TOKEN: "x".repeat(40) } as WorkerEnv,
  );
  assert.equal(response.status, 401);
  assert.equal((await response.json()).code, "WORKER_AUTH_INVALID");
});

test("valid owner identity is checked before a job body is parsed", async () => {
  await withVerifiedOwner(async () => {
    const response = await worker.fetch(
      new Request("https://jobs.example.com/v1/jobs", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + "a".repeat(40),
          "Idempotency-Key": "affiliate:request:000001",
          "Content-Type": "application/json",
        },
        body: "{",
      }),
      AUTH_ENV as WorkerEnv,
    );
    assert.equal(response.status, 400);
    assert.equal((await response.json()).code, "INVALID_JSON");
  });
});

test("valid owner request fails closed when no D1 binding is configured", async () => {
  await withVerifiedOwner(async () => {
    const response = await worker.fetch(
      new Request("https://jobs.example.com/v1/jobs", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + "a".repeat(40),
          "Idempotency-Key": "affiliate:request:000001",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          task_type: "content_batch",
          input_ref: "datasets/content/2026-11-07",
        }),
      }),
      AUTH_ENV as WorkerEnv,
    );
    assert.equal(response.status, 503);
    assert.equal((await response.json()).code, "DATABASE_NOT_CONFIGURED");
  });
});

test("malformed job lease is rejected before database access", async () => {
  const response = await worker.fetch(
    new Request("https://jobs.example.com/internal/v1/jobs/123e4567-e89b-42d3-a456-426614174000/heartbeat", {
      method: "POST",
      headers: { "X-Job-Lease": "not-a-lease" },
    }),
    {} as WorkerEnv,
  );
  assert.equal(response.status, 401);
  assert.equal((await response.json()).code, "JOB_LEASE_REQUIRED");
});

test("result payload validation runs before database access", async () => {
  const response = await worker.fetch(
    new Request("https://jobs.example.com/internal/v1/jobs/123e4567-e89b-42d3-a456-426614174000/result", {
      method: "POST",
      headers: {
        "X-Job-Lease": "a".repeat(64),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ status: "unknown" }),
    }),
    {} as WorkerEnv,
  );
  assert.equal(response.status, 400);
  assert.equal((await response.json()).code, "INVALID_JOB_RESULT_STATUS");
});


test("user job API requires application/json", async () => {
  await withVerifiedOwner(async () => {
    const response = await worker.fetch(
      new Request("https://jobs.example.com/v1/jobs", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + "a".repeat(40),
          "Idempotency-Key": "affiliate:request:000001",
          "Content-Type": "text/plain",
        },
        body: "not-json",
      }),
      AUTH_ENV as WorkerEnv,
    );
    assert.equal(response.status, 415);
    assert.equal((await response.json()).code, "UNSUPPORTED_MEDIA_TYPE");
  });
});


test("worker claim rejects unsupported task filters before database access", async () => {
  const workerToken = "w".repeat(40);
  const response = await worker.fetch(
    new Request("https://jobs.example.com/internal/v1/jobs/claim?task_type=run_shell", {
      method: "POST",
      headers: { Authorization: "Bearer " + workerToken },
    }),
    { JOB_WORKER_TOKEN: workerToken } as WorkerEnv,
  );
  assert.equal(response.status, 400);
  assert.equal((await response.json()).code, "INVALID_TASK_TYPE_FILTER");
});
