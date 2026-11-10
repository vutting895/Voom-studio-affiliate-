import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import test from "node:test";
import express from "express";
import { registerV2DomainRoutes, type V2DomainRouteContext } from "../server/v2DomainRoutes.ts";

const VERIFIED_TEST_OWNER = "123e4567-e89b-42d3-a456-426614174000";

function createContext(): V2DomainRouteContext {
  return {
    getVideoProjects: () => [],
    getScheduledPosts: () => [],
    getUsers: () => [],
    getMarketplaceAccounts: () => ({}),
    getPulledAffiliateProducts: () => [],
    getAutoPilotState: () => ({ enabled: false }),
    getIdeationScheduleState: () => ({ enabled: false }),
    executeContentIdeationBatch: async () => {
      throw new Error("The integration test must never invoke ideation execution.");
    },
  };
}

async function withTestServer(run: (baseUrl: string) => Promise<void>) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    (req as express.Request & { tenantId?: string }).tenantId = VERIFIED_TEST_OWNER;
    next();
  });
  registerV2DomainRoutes(app, createContext());

  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  try {
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

test("unavailable AI, media, Kaggle, and ideation operations fail closed", { timeout: 15000 }, async () => {
  await withTestServer(async (baseUrl) => {
    const cases = [
      ["/api/ai/jobs", "AI_QUEUE_UNAVAILABLE"],
      ["/api/ai/jobs/job_test/retry", "AI_QUEUE_UNAVAILABLE"],
      ["/api/media", "MEDIA_STORAGE_UNAVAILABLE"],
      ["/api/ai/kaggle/jobs", "KAGGLE_DISPATCH_UNAVAILABLE"],
      ["/api/ai/kaggle/callback", "KAGGLE_CALLBACK_UNAVAILABLE"],
      ["/api/automation/ideate", "IDEATION_EXECUTION_DISABLED"],
    ] as const;

    for (const [path, expectedCode] of cases) {
      const response = await fetch(baseUrl + path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ job_type: "render_video", status: "completed" }),
      });
      assert.equal(response.status, 503, `${path} must not acknowledge an unavailable operation`);
      const body = await response.json() as { ok?: boolean; code?: string; retryable?: boolean };
      assert.equal(body.ok, false);
      assert.equal(body.code, expectedCode);
      assert.equal(body.retryable, false);
    }
  });
});

test("read-only AI, media, and Kaggle endpoints expose no synthetic records", { timeout: 15000 }, async () => {
  await withTestServer(async (baseUrl) => {
    const jobsResponse = await fetch(baseUrl + "/api/ai/jobs");
    assert.equal(jobsResponse.status, 200);
    const jobs = await jobsResponse.json() as { queue_available?: boolean; jobs?: unknown[] };
    assert.equal(jobs.queue_available, false);
    assert.deepEqual(jobs.jobs, []);

    const mediaResponse = await fetch(baseUrl + "/api/media");
    assert.equal(mediaResponse.status, 200);
    const media = await mediaResponse.json() as { storage_available?: boolean; assets?: unknown[] };
    assert.equal(media.storage_available, false);
    assert.deepEqual(media.assets, []);

    const kaggleJobsResponse = await fetch(baseUrl + "/api/ai/kaggle/jobs");
    assert.equal(kaggleJobsResponse.status, 200);
    const kaggleJobs = await kaggleJobsResponse.json() as { runtime?: string; data_source?: string; jobs?: unknown[] };
    assert.equal(kaggleJobs.runtime, "not_configured");
    assert.equal(kaggleJobs.data_source, "no_verified_provider_jobs");
    assert.deepEqual(kaggleJobs.jobs, []);

    const artifactsResponse = await fetch(baseUrl + "/api/ai/kaggle/artifacts");
    assert.equal(artifactsResponse.status, 200);
    const artifacts = await artifactsResponse.json() as { source?: string; total?: number; artifacts?: unknown[] };
    assert.equal(artifacts.source, "not_configured");
    assert.equal(artifacts.total, 0);
    assert.deepEqual(artifacts.artifacts, []);
  });
});

test("analytics and database boundary do not claim verified live data", { timeout: 15000 }, async () => {
  await withTestServer(async (baseUrl) => {
    const boundaryResponse = await fetch(baseUrl + "/api/system/database-boundary");
    assert.equal(boundaryResponse.status, 200);
    const boundary = await boundaryResponse.json() as {
      status?: string;
      tenant_isolation?: string;
      tables_verified?: unknown[];
      nova_separation?: { isolated?: string };
    };
    assert.equal(boundary.status, "NOT_VERIFIED");
    assert.equal(boundary.tenant_isolation, "not_verified");
    assert.equal(boundary.nova_separation?.isolated, "not_verified");
    assert.deepEqual(boundary.tables_verified, []);

    const metricsResponse = await fetch(baseUrl + "/api/analytics/performance");
    assert.equal(metricsResponse.status, 200);
    const metrics = await metricsResponse.json() as {
      data_source?: string;
      live_marketplace_metrics_verified?: boolean;
      totals?: unknown;
      daily_trends?: unknown[];
      platform_breakdown?: unknown[];
      top_products?: unknown[];
    };
    assert.equal(metrics.data_source, "no_verified_metrics");
    assert.equal(metrics.live_marketplace_metrics_verified, false);
    assert.equal(metrics.totals, null);
    assert.deepEqual(metrics.daily_trends, []);
    assert.deepEqual(metrics.platform_breakdown, []);
    assert.deepEqual(metrics.top_products, []);
  });
});

test("readiness does not claim unverified schema, tenant isolation, rendering, or Fly runtime", { timeout: 15000 }, async () => {
  await withTestServer(async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/healthz");
    assert.equal(response.status, 200);
    const health = await response.json() as {
      readiness_matrix?: {
        multi_tenant?: { status?: string };
        video_project_api?: { status?: string };
        video_rendering?: { status?: string };
        fly_runtime?: { status?: string };
      };
      architecture?: {
        owner_id_enforced?: string;
        rls_enabled?: string;
        server_only_tokens?: string;
      };
    };
    assert.equal(health.readiness_matrix?.multi_tenant?.status, "not_verified");
    assert.equal(health.readiness_matrix?.video_project_api?.status, "implemented_unverified");
    assert.equal(health.readiness_matrix?.video_rendering?.status, "in_memory_prototype_only");
    assert.equal(health.readiness_matrix?.fly_runtime?.status, "configured_unverified");
    assert.equal(health.architecture?.owner_id_enforced, "not_verified");
    assert.equal(health.architecture?.rls_enabled, "not_verified");
    assert.equal(health.architecture?.server_only_tokens, "not_verified");
  });
});

test("secret environment presence is not reported as provider verification", { timeout: 15000 }, async () => {
  await withTestServer(async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/secrets/connections");
    assert.equal(response.status, 200);
    const body = await response.json() as {
      raw_secrets_exposed?: boolean;
      connections?: Array<{ configured?: boolean; status?: string; last_verified_at?: string | null }>;
    };
    assert.equal(body.raw_secrets_exposed, false);
    assert.ok(Array.isArray(body.connections));
    for (const connection of body.connections || []) {
      assert.notEqual(connection.status, "ready");
      assert.notEqual(connection.status, "enforced");
      assert.equal(connection.last_verified_at, null);
    }
  });
});
