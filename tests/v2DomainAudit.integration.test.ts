import assert from "node:assert/strict";
import { createServer } from "node:http";
import express from "express";
import { test } from "node:test";
import { registerV2DomainRoutes } from "../server/v2DomainRoutes.ts";

const ownerId = "11111111-1111-4111-8111-111111111111";

test("audit writes are durable, owner-scoped, and fail closed when persistence is unavailable", async () => {
  const originalFetch = globalThis.fetch;
  const httpFetch = globalThis.fetch.bind(globalThis);
  const originalNodeEnv = process.env.NODE_ENV;
  const originalSupabaseUrl = process.env.SUPABASE_URL;
  const originalDbKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const savedRows: Array<Record<string, unknown>> = [];
  let failWrites = false;
  let failReads = false;
  let requestedOwnerFilter = "";

  process.env.NODE_ENV = "test";
  process.env.SUPABASE_URL = "https://audit-test.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "unit-test-placeholder-only";

  globalThis.fetch = (async (input, init) => {
    const url = new URL(String(input));
    const method = String(init?.method || "GET").toUpperCase();
    if (!url.pathname.endsWith("/audit_logs")) {
      return new Response("Not found", { status: 404 });
    }
    if (method === "POST") {
      if (failWrites) return new Response("Unavailable", { status: 503 });
      const payload = JSON.parse(String(init?.body || "[]")) as Array<Record<string, unknown>>;
      savedRows.push(payload[0]);
      return new Response(null, { status: 204 });
    }
    requestedOwnerFilter = url.searchParams.get("owner_id") || "";
    if (failReads) return new Response("Unavailable", { status: 503 });
    return new Response(JSON.stringify(savedRows.filter((row) => row.owner_id === ownerId)), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }) as typeof fetch;

  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    (req as typeof req & { tenantId?: string }).tenantId = ownerId;
    next();
  });
  const autoPilotState = { enabled: false };
  registerV2DomainRoutes(app, {
    getVideoProjects: () => [],
    getScheduledPosts: () => [],
    getUsers: () => [],
    getMarketplaceAccounts: () => ({}),
    getPulledAffiliateProducts: () => [],
    getAutoPilotState: () => autoPilotState,
    getIdeationScheduleState: () => ({}),
    executeContentIdeationBatch: async () => ({ created_projects: [], created_posts: [] }),
  });

  const server = createServer(app);
  try {
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Audit test server failed to bind");
    const baseUrl = `http://127.0.0.1:${address.port}`;

    const readinessResponse = await httpFetch(`${baseUrl}/api/healthz`);
    assert.equal(readinessResponse.status, 200);
    const readiness = await readinessResponse.json() as Record<string, any>;
    assert.equal(readiness.architecture.rls_enabled, null);
    assert.equal(readiness.architecture.rls_status, "unverified");
    assert.equal(readiness.readiness_matrix.api_authentication.status, "verification_required");
    assert.equal(typeof readiness.readiness_matrix.api_authentication.owner_id_env_present, "boolean");
    assert.match(readiness.readiness_matrix.api_authentication.mechanism, /Supabase Auth/);
    assert.match(readiness.readiness_matrix.api_authentication.note, /real owner and non-owner sessions/);
    assert.equal(readiness.readiness_matrix.video_project_api.status, "implementation_present_runtime_unverified");
    assert.match(readiness.readiness_matrix.video_project_api.note, /live staging verification/);
    assert.notEqual(readiness.readiness_matrix.persistent_storage.status, "ready");
    assert.equal(readiness.readiness_matrix.multi_tenant.status, "not_ready");
    assert.match(readiness.readiness_matrix.multi_tenant.note, /two-user isolation/);
    assert.equal(readiness.readiness_matrix.video_rendering.status, "metadata_only_worker_unimplemented");
    assert.equal(readiness.readiness_matrix.fly_runtime.status, "configuration_defined_not_runtime_verified");

    const blockedToggle = await httpFetch(`${baseUrl}/api/automation/toggle`, { method: "POST" });
    assert.equal(blockedToggle.status, 409);
    assert.equal(savedRows.length, 1, "audit row must be persisted before the route responds");
    assert.equal(savedRows[0].owner_id, ownerId);
    assert.equal(savedRows[0].action, "automation.toggle.blocked");

    const auditResponse = await httpFetch(`${baseUrl}/api/audit`);
    assert.equal(auditResponse.status, 200);
    assert.equal(requestedOwnerFilter, `eq.${ownerId}`);
    const auditPayload = await auditResponse.json() as { total: number; logs: Array<Record<string, unknown>> };
    assert.equal(auditPayload.total, 1);
    assert.equal(auditPayload.logs[0].owner_id, ownerId);

    failWrites = true;
    const failedWrite = await httpFetch(`${baseUrl}/api/automation/cycle`, { method: "POST" });
    assert.equal(failedWrite.status, 503);
    const failedWritePayload = await failedWrite.json() as { code?: string };
    assert.equal(failedWritePayload.code, "AUDIT_PERSISTENCE_UNAVAILABLE");

    failReads = true;
    const failedRead = await httpFetch(`${baseUrl}/api/audit`);
    assert.equal(failedRead.status, 503);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    globalThis.fetch = originalFetch;
    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;
    if (originalSupabaseUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = originalSupabaseUrl;
    if (originalDbKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = originalDbKey;
  }
});
