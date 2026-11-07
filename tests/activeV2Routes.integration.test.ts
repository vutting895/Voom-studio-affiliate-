import assert from "node:assert/strict";
import { createServer } from "node:http";
import express, { type RequestHandler } from "express";
import { test } from "node:test";
import { registerActiveV2DomainRoutes } from "../server/activeV2Routes.ts";
import { buildSecretConnectionsMetadata, registerV2DomainRoutes } from "../server/v2DomainRoutes.ts";
import { createWorkspaceOwnerGate } from "../server/workspaceOwnerGate.ts";

const ownerId = "11111111-1111-4111-8111-111111111111";
const otherUserId = "22222222-2222-4222-8222-222222222222";

test("secret connection metadata requires and preserves an authenticated owner ID", () => {
  assert.throws(
    () => buildSecretConnectionsMetadata(""),
    /Authenticated owner ID is required for secret metadata/,
  );
  const ownerId = "11111111-1111-4111-8111-111111111111";
  const metadata = buildSecretConnectionsMetadata(ownerId);
  assert.ok(metadata.length > 0);
  assert.ok(metadata.every((connection) => connection.owner_id === ownerId));
  assert.ok(metadata.every((connection) => connection.storage_location === "server_env_only"));
  assert.ok(metadata.every((connection) => connection.fingerprint_masked === null || /^sha256:[a-f0-9]{8}$/.test(connection.fingerprint_masked)));
});

test("active V2 routes enforce verified workspace owner access and exclude unreviewed routes", async () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalSupabaseUrl = process.env.SUPABASE_URL;
  const originalDbKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const originalOwnerId = process.env.SUPABASE_OWNER_USER_ID;
  process.env.NODE_ENV = "test";
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  process.env.SUPABASE_OWNER_USER_ID = ownerId;

  // The production Supabase verifier is covered by supabaseAuth.test.ts.
  // This injected verifier isolates the owner-gate integration boundary.
  const verifiedTestAuth: RequestHandler = (req, res, next) => {
    const authorization = req.header("authorization") || "";
    if (authorization === "Bearer owner-test-token") {
      (req as typeof req & { tenantId?: string }).tenantId = ownerId;
      return next();
    }
    if (authorization === "Bearer other-test-token") {
      (req as typeof req & { tenantId?: string }).tenantId = otherUserId;
      return next();
    }
    return res.status(401).json({ code: "AUTH_REQUIRED" });
  };

  const app = express();
  app.use("/api", createWorkspaceOwnerGate(verifiedTestAuth));
  app.use(express.json());
  registerActiveV2DomainRoutes(app, {
    getVideoProjects: () => [],
    getScheduledPosts: () => [],
    getUsers: () => [],
    getMarketplaceAccounts: () => ({}),
    getPulledAffiliateProducts: () => [],
    getAutoPilotState: () => ({ enabled: false }),
    getIdeationScheduleState: () => ({}),
    executeContentIdeationBatch: async () => ({ created_projects: [], created_posts: [] }),
  });

  const server = createServer(app);
  try {
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    if (!address || typeof address === "string") {
      throw new Error("V2 route integration test server failed to bind");
    }
    const baseUrl = `http://127.0.0.1:${address.port}`;

    const unauthenticated = await fetch(`${baseUrl}/api/healthz`);
    assert.equal(unauthenticated.status, 401);

    const health = await fetch(`${baseUrl}/api/healthz`, {
      headers: { Authorization: "Bearer owner-test-token" },
    });
    assert.equal(health.status, 200);
    const healthPayload = await health.json() as Record<string, any>;
    assert.equal(healthPayload.architecture.rls_status, "unverified");
    assert.equal(healthPayload.readiness_matrix.multi_tenant.status, "not_ready");

    const readiness = await fetch(`${baseUrl}/api/health/readiness`, {
      headers: { Authorization: "Bearer owner-test-token" },
    });
    assert.equal(readiness.status, 200);

    const foreignOwner = await fetch(`${baseUrl}/api/health/readiness`, {
      headers: { Authorization: "Bearer other-test-token" },
    });
    assert.equal(foreignOwner.status, 403);

    const unreviewedRoute = await fetch(`${baseUrl}/api/marketplace`, {
      headers: { Authorization: "Bearer owner-test-token" },
    });
    assert.equal(unreviewedRoute.status, 404);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;
    if (originalSupabaseUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = originalSupabaseUrl;
    if (originalDbKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = originalDbKey;
    if (originalOwnerId === undefined) delete process.env.SUPABASE_OWNER_USER_ID;
    else process.env.SUPABASE_OWNER_USER_ID = originalOwnerId;
  }
});

test("full V2 ideation route fails closed before invoking the legacy sample-data callback", async () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalOwnerId = process.env.SUPABASE_OWNER_USER_ID;
  process.env.NODE_ENV = "test";
  process.env.SUPABASE_OWNER_USER_ID = ownerId;

  const verifiedTestAuth: RequestHandler = (req, res, next) => {
    if (req.header("authorization") === "Bearer owner-test-token") {
      (req as typeof req & { tenantId?: string }).tenantId = ownerId;
      return next();
    }
    return res.status(401).json({ code: "AUTH_REQUIRED" });
  };

  let ideationExecutionCalls = 0;
  const app = express();
  app.use("/api", createWorkspaceOwnerGate(verifiedTestAuth));
  app.use(express.json());
  registerV2DomainRoutes(app, {
    getVideoProjects: () => [],
    getScheduledPosts: () => [],
    getUsers: () => [],
    getMarketplaceAccounts: () => ({}),
    getPulledAffiliateProducts: () => [],
    getAutoPilotState: () => ({ enabled: false }),
    getIdeationScheduleState: () => ({ enabled: false }),
    executeContentIdeationBatch: async () => {
      ideationExecutionCalls += 1;
      return { created_projects: [{ id: "must-not-be-created" }], created_posts: [] };
    },
  });

  const server = createServer(app);
  try {
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    if (!address || typeof address === "string") {
      throw new Error("Full V2 route test server failed to bind");
    }
    const unauthenticatedSession = await fetch(`http://127.0.0.1:${address.port}/api/auth/session`);
    assert.equal(unauthenticatedSession.status, 401);

    const authenticatedSession = await fetch(`http://127.0.0.1:${address.port}/api/auth/session`, {
      headers: { Authorization: "Bearer owner-test-token" },
    });
    assert.equal(authenticatedSession.status, 200);
    const sessionPayload = await authenticatedSession.json() as Record<string, any>;
    assert.equal(sessionPayload.authenticated, true);
    assert.equal(sessionPayload.session.owner_id, ownerId);
    assert.equal(sessionPayload.session.role, "workspace_owner");
    assert.equal(sessionPayload.session.identity_source, "supabase_auth");
    assert.equal(sessionPayload.session.multi_tenant_isolation, "not_verified");
    assert.equal(sessionPayload.session.owner_email, undefined);

    const response = await fetch(`http://127.0.0.1:${address.port}/api/automation/ideate`, {
      method: "POST",
      headers: {
        Authorization: "Bearer owner-test-token",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ batch_size: 1 }),
    });
    assert.equal(response.status, 503);
    const payload = await response.json() as Record<string, any>;
    assert.equal(payload.code, "IDEATION_VERIFIED_SOURCE_UNAVAILABLE");
    assert.equal(payload.execution_implemented, false);
    assert.equal(payload.auto_publishing_enabled, false);
    assert.equal(ideationExecutionCalls, 0, "legacy sample trend/media callback must not execute");
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;
    if (originalOwnerId === undefined) delete process.env.SUPABASE_OWNER_USER_ID;
    else process.env.SUPABASE_OWNER_USER_ID = originalOwnerId;
  }
});

