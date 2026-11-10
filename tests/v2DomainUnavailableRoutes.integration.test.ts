import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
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
    executeContentIdeationBatch: async () => ({
      created_projects: [],
      created_posts: [],
    }),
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


test("active server V2 routes use only the verified marketplace product store", async () => {
  const serverSource = await readFile(new URL("../server.ts", import.meta.url), "utf8");
  const routeRegistrationStart = serverSource.indexOf("registerV2DomainRoutes(app, {");
  assert.notEqual(routeRegistrationStart, -1, "active server must register V2 routes");
  const routeRegistrationEnd = serverSource.indexOf("getAutoPilotState:", routeRegistrationStart);
  assert.notEqual(routeRegistrationEnd, -1, "V2 route registration must include its state providers");
  const registration = serverSource.slice(routeRegistrationStart, routeRegistrationEnd);

  assert.match(registration, /getPulledAffiliateProducts:\s*\(\)\s*=>\s*pulledAffiliateProducts/);
  assert.doesNotMatch(registration, /prod_shopee_brass_pot|prod_lazada_ergo_chair|prod_shopee_collagen_tripeptide|prod_tiktok_wireless_mic/);
});

test("unsupported AI, media, and Kaggle operations fail closed instead of fabricating success", { timeout: 15000 }, async () => {
  await withTestServer(async (baseUrl) => {
    const cases = [
      ["/api/ai/jobs", "AI_QUEUE_UNAVAILABLE"],
      ["/api/ai/jobs/job_test/retry", "AI_QUEUE_UNAVAILABLE"],
      ["/api/media", "MEDIA_STORAGE_UNAVAILABLE"],
      ["/api/automation/ideate", "IDEATION_QUEUE_UNAVAILABLE"],
      ["/api/ai/kaggle/jobs", "KAGGLE_DISPATCH_UNAVAILABLE"],
      ["/api/ai/kaggle/callback", "KAGGLE_CALLBACK_UNAVAILABLE"],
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

test("session metadata does not claim unverified RLS or token isolation", { timeout: 15000 }, async () => {
  await withTestServer(async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/auth/session");
    assert.equal(response.status, 200);
    const body = await response.json() as {
      session?: {
        role?: string;
        owner_gate_enforced?: string;
        owner_api_token_configured?: boolean;
        supabase_auth_context_verified?: boolean;
        multi_tenant_isolation?: string;
        server_token_isolation?: string;
        rls_claim_sub?: string;
      };
    };
    assert.equal(body.session?.role, "unverified");
    assert.equal(body.session?.owner_gate_enforced, "not_verified");
    assert.equal(typeof body.session?.owner_api_token_configured, "boolean");
    assert.equal(body.session?.supabase_auth_context_verified, true);
    assert.equal(body.session?.multi_tenant_isolation, "not_verified");
    assert.equal(body.session?.server_token_isolation, "not_verified");
    assert.equal(body.session?.rls_claim_sub, undefined);

    const socialResponse = await fetch(baseUrl + "/api/social/accounts");
    assert.equal(socialResponse.status, 200);
    const social = await socialResponse.json() as { server_token_isolation?: string; publishing_enabled?: boolean };
    assert.equal(social.server_token_isolation, "not_verified");
    assert.equal(social.publishing_enabled, false);

    const secretsResponse = await fetch(baseUrl + "/api/secrets/connections");
    assert.equal(secretsResponse.status, 200);
    const secrets = await secretsResponse.json() as {
      server_only_token_storage?: string;
      raw_secrets_exposed?: boolean;
      connections?: Array<{
        status?: string;
        verification_status?: string;
        last_verified_at?: string | null;
        checked_at?: string;
      }>;
    };
    assert.equal(secrets.server_only_token_storage, "not_verified");
    assert.equal(secrets.raw_secrets_exposed, false);
    const secretStatuses = secrets.connections || [];
    assert.equal(secretStatuses.length, 4);
    for (const connection of secretStatuses) {
      assert.ok(["configured_unverified", "unconfigured"].includes(connection.status || ""));
      assert.equal(connection.verification_status, "not_verified");
      assert.equal(connection.last_verified_at, null);
      assert.ok(connection.checked_at);
    }
  });
});

test("read-only job and media endpoints expose no seeded fixture records", { timeout: 15000 }, async () => {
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
    const kaggleJobs = await kaggleJobsResponse.json() as { runtime?: string; jobs?: unknown[]; data_source?: string };
    assert.equal(kaggleJobs.runtime, "not_configured");
    assert.equal(kaggleJobs.data_source, "no_verified_provider_jobs");
    assert.deepEqual(kaggleJobs.jobs, []);

    const artifactsResponse = await fetch(baseUrl + "/api/ai/kaggle/artifacts");
    assert.equal(artifactsResponse.status, 200);
    const artifacts = await artifactsResponse.json() as { total?: number; artifacts?: unknown[] };
    assert.equal(artifacts.total, 0);
    assert.deepEqual(artifacts.artifacts, []);
  });
});

test("readiness endpoint never claims production readiness without verified release gates", { timeout: 15000 }, async () => {
  await withTestServer(async (baseUrl) => {
    const livenessResponse = await fetch(baseUrl + "/api/healthz");
    assert.equal(livenessResponse.status, 200);
    const liveness = await livenessResponse.json() as { ok?: boolean; status?: string; production_ready?: boolean };
    assert.equal(liveness.ok, true);
    assert.equal(liveness.status, "alive");
    assert.equal(liveness.production_ready, false);

    const response = await fetch(baseUrl + "/api/health/readiness");
    assert.equal(response.status, 503);
    const readiness = await response.json() as {
      ok?: boolean;
      status?: string;
      production_ready?: boolean;
      release_gate_status?: string;
      architecture?: { owner_id_enforced?: string; rls_enabled?: string; queue_retry_idempotency?: string };
      readiness_matrix?: {
        multi_tenant?: { status?: string };
        video_rendering?: { status?: string };
        fly_runtime?: { status?: string };
      };
    };
    assert.equal(readiness.ok, false);
    assert.equal(readiness.status, "not_ready");
    assert.equal(readiness.production_ready, false);
    assert.equal(readiness.release_gate_status, "blocked");
    assert.equal(readiness.architecture?.owner_id_enforced, "not_verified");
    assert.equal(readiness.architecture?.rls_enabled, "not_verified");
    assert.equal(readiness.architecture?.queue_retry_idempotency, "not_available");
    assert.equal(readiness.readiness_matrix?.multi_tenant?.status, "not_verified");
    assert.equal(readiness.readiness_matrix?.video_rendering?.status, "disabled_until_durable_queue");
    assert.equal(readiness.readiness_matrix?.fly_runtime?.status, "configured_unverified");
  });
});

test("database boundary and performance metrics are not presented as verified live data", { timeout: 15000 }, async () => {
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
    assert.equal(metricsResponse.status, 503);
    const metrics = await metricsResponse.json() as {
      ok?: boolean;
      code?: string;
      available?: boolean;
      data_source?: string;
      live_marketplace_metrics_verified?: boolean;
      totals?: unknown;
      daily_trends?: unknown[];
      platform_breakdown?: unknown[];
      top_products?: unknown[];
      top_performing_hooks?: unknown[];
    };
    assert.equal(metrics.ok, false);
    assert.equal(metrics.code, "ANALYTICS_SOURCE_UNAVAILABLE");
    assert.equal(metrics.available, false);
    assert.equal(metrics.data_source, "not_configured");
    assert.equal(metrics.live_marketplace_metrics_verified, false);
    assert.equal(metrics.totals, null);
    assert.deepEqual(metrics.daily_trends, []);
    assert.deepEqual(metrics.platform_breakdown, []);
    assert.deepEqual(metrics.top_products, []);
    assert.deepEqual(metrics.top_performing_hooks, []);

    const marketplaceResponse = await fetch(baseUrl + "/api/marketplace");
    assert.equal(marketplaceResponse.status, 200);
    const marketplace = await marketplaceResponse.json() as {
      products?: unknown[];
      products_source?: string;
      live_products_verified?: boolean;
    };
    assert.deepEqual(marketplace.products, []);
    assert.equal(marketplace.products_source, "not_configured");
    assert.equal(marketplace.live_products_verified, false);

    const originalSupabaseUrl = process.env.SUPABASE_URL;
    const originalServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    try {
      delete process.env.SUPABASE_URL;
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;
      const auditResponse = await fetch(baseUrl + "/api/audit");
      assert.equal(auditResponse.status, 503);
      const audit = await auditResponse.json() as {
        ok?: boolean;
        code?: string;
        data_source?: string;
        durable_persistence_verified?: boolean;
      };
      assert.equal(audit.ok, false);
      assert.equal(audit.code, "AFFILIATE_AUDIT_PERSISTENCE_UNAVAILABLE");
      assert.equal(audit.data_source, undefined);
      assert.equal(audit.durable_persistence_verified, undefined);
    } finally {
      if (originalSupabaseUrl === undefined) delete process.env.SUPABASE_URL;
      else process.env.SUPABASE_URL = originalSupabaseUrl;
      if (originalServiceRoleKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
      else process.env.SUPABASE_SERVICE_ROLE_KEY = originalServiceRoleKey;
    }
  });
});
