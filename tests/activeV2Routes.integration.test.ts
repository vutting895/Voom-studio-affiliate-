import assert from "node:assert/strict";
import { createServer } from "node:http";
import express from "express";
import { test } from "node:test";
import { registerActiveV2DomainRoutes } from "../server/activeV2Routes.ts";

test("active V2 runtime mounts readiness endpoints and excludes unreviewed routes", async () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalSupabaseUrl = process.env.SUPABASE_URL;
  const originalDbKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  process.env.NODE_ENV = "test";
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;

  const app = express();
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

    const health = await fetch(`${baseUrl}/api/healthz`);
    assert.equal(health.status, 200);
    const healthPayload = await health.json() as Record<string, any>;
    assert.equal(healthPayload.architecture.rls_status, "unverified");
    assert.equal(healthPayload.readiness_matrix.multi_tenant.status, "not_ready");

    const readiness = await fetch(`${baseUrl}/api/health/readiness`);
    assert.equal(readiness.status, 200);

    const unreviewedRoute = await fetch(`${baseUrl}/api/marketplace`);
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
  }
});
