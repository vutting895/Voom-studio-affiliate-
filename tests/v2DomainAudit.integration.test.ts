import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import express from "express";
import { test } from "node:test";
import { resetAffiliatePersistenceStateForTests } from "../server/affiliatePersistence.ts";
import { registerV2DomainRoutes } from "../server/v2DomainRoutes.ts";

const ownerId = "11111111-1111-4111-8111-111111111111";
const foreignOwnerId = "22222222-2222-4222-8222-222222222222";

test("audit writes and reads are owner-scoped, durable, and fail closed", async () => {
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
  resetAffiliatePersistenceStateForTests();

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
    const expectedFilter = `eq.${ownerId}`;
    return new Response(
      JSON.stringify(savedRows.filter((row) =>
        requestedOwnerFilter === expectedFilter && row.owner_id === ownerId
      )),
      { status: 200, headers: { "content-type": "application/json" } }
    );
  }) as typeof fetch;

  const createTestServer = (requestOwnerId = ownerId): Server => {
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => {
      (req as typeof req & { tenantId?: string }).tenantId = requestOwnerId;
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
    return createServer(app);
  };

  const startServer = async (server: Server): Promise<string> => {
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Audit test server failed to bind");
    return `http://127.0.0.1:${address.port}`;
  };
  const stopServer = async (server: Server): Promise<void> => {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => error ? reject(error) : resolve())
    );
  };

  let server = createTestServer();
  try {
    let baseUrl = await startServer(server);
    const blockedToggle = await httpFetch(`${baseUrl}/api/automation/toggle`, { method: "POST" });
    assert.equal(blockedToggle.status, 409);
    assert.equal(savedRows.length, 1, "audit row must be persisted before the route responds");
    assert.equal(savedRows[0].owner_id, ownerId);
    assert.equal(savedRows[0].action, "automation.toggle.blocked");

    await stopServer(server);

    // A fresh Express instance has no process-local audit history. The GET must hydrate from storage.
    server = createTestServer();
    baseUrl = await startServer(server);
    const auditResponse = await httpFetch(`${baseUrl}/api/audit`);
    assert.equal(auditResponse.status, 200);
    assert.equal(requestedOwnerFilter, `eq.${ownerId}`);
    const auditPayload = await auditResponse.json() as { total: number; logs: Array<Record<string, unknown>> };
    assert.equal(auditPayload.total, 1);
    assert.equal(auditPayload.logs[0].owner_id, ownerId);

    await stopServer(server);
    server = createTestServer(foreignOwnerId);
    baseUrl = await startServer(server);
    const foreignAuditResponse = await httpFetch(`${baseUrl}/api/audit`);
    assert.equal(foreignAuditResponse.status, 200);
    assert.equal(requestedOwnerFilter, `eq.${foreignOwnerId}`);
    const foreignAuditPayload = await foreignAuditResponse.json() as { total: number; logs: Array<Record<string, unknown>> };
    assert.equal(foreignAuditPayload.total, 0, "foreign owner must not read another owner's audit rows");

    failWrites = true;
    const failedWrite = await httpFetch(`${baseUrl}/api/automation/cycle`, { method: "POST" });
    assert.equal(failedWrite.status, 503);
    const failedWritePayload = await failedWrite.json() as { code?: string };
    assert.equal(failedWritePayload.code, "AFFILIATE_AUDIT_PERSISTENCE_UNAVAILABLE");

    failReads = true;
    const failedRead = await httpFetch(`${baseUrl}/api/audit`);
    assert.equal(failedRead.status, 503);
    const failedReadPayload = await failedRead.json() as { code?: string };
    assert.equal(failedReadPayload.code, "AFFILIATE_AUDIT_PERSISTENCE_UNAVAILABLE");
  } finally {
    if (server.listening) await stopServer(server);
    globalThis.fetch = originalFetch;
    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;
    if (originalSupabaseUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = originalSupabaseUrl;
    if (originalDbKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = originalDbKey;
    resetAffiliatePersistenceStateForTests();
  }
});
