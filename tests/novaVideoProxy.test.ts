import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import express from "express";
import { test } from "node:test";
import { requireSupabaseAuth } from "../server/supabaseAuth.ts";
import { isConfiguredWorkspaceOwner } from "../server/apiAccessPolicy.ts";
import { createNovaVideoProxyRouter, resolveNovaVideoApiBaseUrl } from "../server/novaVideoProxy.ts";

const ownerId = "11111111-1111-4111-8111-111111111111";
const foreignId = "22222222-2222-4222-8222-222222222222";

test("NOVA Video API base URL must be a safe HTTPS origin only", () => {
  assert.equal(resolveNovaVideoApiBaseUrl("https://worker.example"), "https://worker.example");
  assert.equal(resolveNovaVideoApiBaseUrl("", "production"), null);
  assert.equal(resolveNovaVideoApiBaseUrl("http://worker.example", "production"), null);
  assert.equal(resolveNovaVideoApiBaseUrl("https://worker.example/path"), null);
  assert.equal(resolveNovaVideoApiBaseUrl("https://user:pass@worker.example"), null);
  assert.equal(resolveNovaVideoApiBaseUrl("http://127.0.0.1:8787", "test"), "http://127.0.0.1:8787");
});

function createTestOwnerApiGate() {
  const verify = requireSupabaseAuth({
    supabaseUrl: "https://affiliate-auth.example.test",
    publicApiKey: "affiliate-public-test-key",
    fetchImpl: async (_input, init) => {
      const authorization = new Headers(init?.headers).get("Authorization") || "";
      const token = authorization.replace(/^Bearer\s+/i, "");
      const userId = token === "affiliate-owner-token" ? ownerId
        : token === "affiliate-foreign-token" ? foreignId : null;
      if (!userId) return Response.json({ error: "Invalid token" }, { status: 401 });
      return Response.json({ id: userId, email: "owner@example.test", is_anonymous: false });
    },
  });

  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    return verify(req as any, res, () => {
      const tenantId = (req as express.Request & { tenantId?: string }).tenantId;
      if (!isConfiguredWorkspaceOwner(tenantId, ownerId)) {
        return res.status(403).json({
          error: "This workspace is restricted to its configured owner.",
          code: "WORKSPACE_OWNER_REQUIRED",
        });
      }
      return next();
    });
  };
}

test("NOVA proxy remains behind current Supabase auth and owner policy before JSON parsing", async () => {
  const upstreamRequests: Array<{ path: string; authorization: string; body: string; origin: string | null }> = [];
  const upstream = createServer((req, res) => {
    let body = "";
    req.setEncoding("utf8");
    req.on("data", (chunk) => { body += chunk; });
    req.on("end", () => {
      upstreamRequests.push({
        path: req.url || "",
        authorization: String(req.headers.authorization || ""),
        body,
        origin: req.headers.origin || null,
      });
      res.writeHead(202, { "content-type": "application/json" });
      res.end(JSON.stringify({
        job: {
          id: "job-a",
          status: "blocked_no_free_gpu",
          execution_mode: "free_only",
          estimated_cost: 0,
        },
        executionEnabled: false,
        estimatedCost: 0,
      }));
    });
  });
  upstream.listen(0, "127.0.0.1");
  await once(upstream, "listening");
  const address = upstream.address();
  if (!address || typeof address === "string") throw new Error("No upstream port");

  const app = express();
  // Match production order: Supabase Auth + owner policy first, small JSON parser second.
  app.use("/api", createTestOwnerApiGate());
  app.use(
    "/api/integrations/nova-video",
    express.json({ limit: "6kb" }),
    createNovaVideoProxyRouter({
      baseUrl: "http://127.0.0.1:" + address.port,
      nodeEnv: "test",
    }),
  );

  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const serverAddress = server.address();
  if (!serverAddress || typeof serverAddress === "string") throw new Error("No proxy port");
  const base = "http://127.0.0.1:" + serverAddress.port;
  const request = (path: string, init: RequestInit = {}, affiliateToken?: string) => {
    const headers = new Headers(init.headers);
    if (affiliateToken) headers.set("Authorization", "Bearer " + affiliateToken);
    return fetch(base + path, { ...init, headers });
  };

  try {
    const malformed = await request("/api/integrations/nova-video/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{",
    });
    assert.equal(malformed.status, 401);

    const invalid = await request("/api/integrations/nova-video/status", {}, "invalid-token");
    assert.equal(invalid.status, 401);
    const foreign = await request("/api/integrations/nova-video/status", {}, "affiliate-foreign-token");
    assert.equal(foreign.status, 403);

    const status = await request("/api/integrations/nova-video/status", {}, "affiliate-owner-token");
    assert.equal(status.status, 200);
    const statusBody = await status.json() as Record<string, unknown>;
    assert.equal(statusBody.configured, true);
    assert.equal(statusBody.executionEnabled, false);
    assert.equal(statusBody.estimatedCost, 0);
    assert.equal(statusBody.capability, "metadata_only");

    const missingNOVA = await request("/api/integrations/nova-video/skills", {}, "affiliate-owner-token");
    assert.equal(missingNOVA.status, 401);
    assert.equal(upstreamRequests.length, 0);

    const body = {
      project_id: "33333333-3333-4333-8333-333333333333",
      task_type: "video_generation",
      prompt: "Product intro",
      idempotency_key: "0123456789abcdef0123456789abcdef",
    };
    const created = await request("/api/integrations/nova-video/jobs", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-NOVA-Access-Token": "nova-user-token",
      },
      body: JSON.stringify(body),
    }, "affiliate-owner-token");
    assert.equal(created.status, 202);
    const payload = await created.json() as Record<string, any>;
    assert.equal(payload.executionEnabled, false);
    assert.equal(payload.estimatedCost, 0);
    assert.equal(payload.job.status, "blocked_no_free_gpu");
    assert.equal(upstreamRequests.length, 1);
    assert.equal(upstreamRequests[0].path, "/api/video/jobs");
    assert.equal(upstreamRequests[0].authorization, "Bearer nova-user-token");
    assert.equal(upstreamRequests[0].origin, null);
    assert.equal(upstreamRequests[0].body, JSON.stringify(body));
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await new Promise<void>((resolve) => upstream.close(() => resolve()));
  }
});

test("production server mounts NOVA proxy after owner auth and before general JSON parsing", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../server.ts", import.meta.url), "utf8");
  const ownerGate = source.indexOf('app.use("/api", ownerApiGate);');
  const boundedParser = source.indexOf('app.use("/api/integrations/nova-video", express.json({ limit: "6kb" }), createNovaVideoProxyRouter());');
  const generalParser = source.indexOf('app.use(express.json({ limit: "10mb" }));');
  assert.ok(ownerGate >= 0);
  assert.ok(boundedParser > ownerGate);
  assert.ok(generalParser > boundedParser);
  assert.match(source, /VIDEO_GENERATION_DISABLED/);
  assert.match(source, /status: "blocked_no_free_gpu"/);
  const legacyRouteStart = source.indexOf('app.post("/api/ai/generate-video"');
  const helperStart = source.indexOf("// Helper: Generate a bespoke", legacyRouteStart);
  const legacyRoute = source.slice(legacyRouteStart, helperStart);
  assert.doesNotMatch(legacyRoute, /gemini-omni-1\\.1-flash|fallback_video_url/);

  const mediaStudio = await readFile(new URL("../src/components/NovaMediaStudio.tsx", import.meta.url), "utf8");
  const creativeSuite = await readFile(new URL("../src/components/AiCreativeSuite.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(mediaStudio, /\/api\/ai\/generate-video|mixkit-woman-cooking/);
  assert.doesNotMatch(creativeSuite, /\/api\/ai\/generate-video|mixkit-woman-cooking|gemini-omni-1\\.1-flash/);
  assert.match(mediaStudio, /NovaVideoApiPanel/);
  assert.match(creativeSuite, /NovaVideoApiPanel/);
});
