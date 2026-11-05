import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import express from "express";
import { test } from "node:test";
import { createWorkspaceOwnerGate } from "../server/workspaceOwnerGate.ts";
import { createNovaVideoProxyRouter, resolveNovaVideoApiBaseUrl } from "../server/novaVideoProxy.ts";

const ownerId = "11111111-1111-4111-8111-111111111111";
const foreignId = "22222222-2222-4222-8222-222222222222";

test("NOVA Video API base URL must be a safe origin only", () => {
  assert.equal(resolveNovaVideoApiBaseUrl("https://worker.example"), "https://worker.example");
  assert.equal(resolveNovaVideoApiBaseUrl("http://worker.example", "production"), null);
  assert.equal(resolveNovaVideoApiBaseUrl("https://worker.example/path"), null);
  assert.equal(resolveNovaVideoApiBaseUrl("https://user:pass@worker.example"), null);
  assert.equal(resolveNovaVideoApiBaseUrl("http://127.0.0.1:8787", "test"), "http://127.0.0.1:8787");
});

test("Affiliate owner gate runs before NOVA proxy and separate NOVA token is forwarded", async () => {
  const previous = {
    nodeEnv: process.env.NODE_ENV,
    owner: process.env.SUPABASE_OWNER_USER_ID,
    base: process.env.NOVA_VIDEO_API_BASE_URL,
  };
  process.env.NODE_ENV = "test";
  process.env.SUPABASE_OWNER_USER_ID = ownerId;

  const upstreamPort = await new Promise<number>((resolve, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      if (!address || typeof address === "string") return reject(new Error("No probe port"));
      const port = address.port;
      probe.close((error) => error ? reject(error) : resolve(port));
    });
  });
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
        job: { id: "job-a", status: "blocked_no_free_gpu", execution_mode: "free_only", estimated_cost: 0 },
        executionEnabled: false,
        estimatedCost: 0,
      }));
    });
  });
  await new Promise<void>((resolve) => upstream.listen(upstreamPort, "127.0.0.1", resolve));
  process.env.NOVA_VIDEO_API_BASE_URL = "http://127.0.0.1:" + upstreamPort;

  const verifier: express.RequestHandler = (req, res, next) => {
    const token = req.header("authorization");
    if (token === "Bearer affiliate-owner-token") {
      (req as express.Request & { tenantId?: string }).tenantId = ownerId;
      return next();
    }
    if (token === "Bearer affiliate-foreign-token") {
      (req as express.Request & { tenantId?: string }).tenantId = foreignId;
      return next();
    }
    return res.status(401).json({ code: "AUTH_REQUIRED" });
  };
  const app = express();
  app.use("/api", createWorkspaceOwnerGate(verifier));
  app.use(express.json({ limit: "10mb" }));
  app.use("/api/integrations/nova-video", createNovaVideoProxyRouter());

  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("No proxy port");
  const base = "http://127.0.0.1:" + address.port;
  const req = (path: string, init: RequestInit = {}, affiliateToken = "affiliate-owner-token") => {
    const headers = new Headers(init.headers);
    if (affiliateToken) headers.set("Authorization", "Bearer " + affiliateToken);
    return fetch(base + path, { ...init, headers });
  };

  try {
    assert.equal((await req("/api/integrations/nova-video/status", {}, "")).status, 401);
    assert.equal((await req("/api/integrations/nova-video/status", {}, "Bearer foreign-test")).status, 401);
    const foreign = await req("/api/integrations/nova-video/status", {}, "affiliate-foreign-token");
    assert.equal(foreign.status, 403);
    const status = await req("/api/integrations/nova-video/status");
    assert.equal(status.status, 200);
    const statusBody = await status.json() as Record<string, unknown>;
    assert.equal(statusBody.configured, true);
    assert.equal(statusBody.executionEnabled, false);

    const missingNOVA = await req("/api/integrations/nova-video/skills");
    assert.equal(missingNOVA.status, 401);
    assert.equal(upstreamRequests.length, 0);

    const body = {
      project_id: "33333333-3333-4333-8333-333333333333",
      task_type: "video_generation",
      prompt: "Product intro",
      idempotency_key: "0123456789abcdef0123456789abcdef",
    };
    const created = await req("/api/integrations/nova-video/jobs", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-NOVA-Access-Token": "nova-user-token",
      },
      body: JSON.stringify(body),
    });
    assert.equal(created.status, 202);
    const payload = await created.json() as Record<string, any>;
    assert.equal(payload.executionEnabled, false);
    assert.equal(payload.job.status, "blocked_no_free_gpu");
    assert.equal(upstreamRequests.length, 1);
    assert.equal(upstreamRequests[0].path, "/api/video/jobs");
    assert.equal(upstreamRequests[0].authorization, "Bearer nova-user-token");
    assert.equal(upstreamRequests[0].origin, null);
    assert.equal(upstreamRequests[0].body, JSON.stringify(body));
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await new Promise<void>((resolve) => upstream.close(() => resolve()));
    if (previous.nodeEnv === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = previous.nodeEnv;
    if (previous.owner === undefined) delete process.env.SUPABASE_OWNER_USER_ID; else process.env.SUPABASE_OWNER_USER_ID = previous.owner;
    if (previous.base === undefined) delete process.env.NOVA_VIDEO_API_BASE_URL; else process.env.NOVA_VIDEO_API_BASE_URL = previous.base;
  }
});
