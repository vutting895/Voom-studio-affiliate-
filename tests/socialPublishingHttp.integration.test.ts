import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { test } from "node:test";

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const ownerId = "11111111-1111-4111-8111-111111111111";
const foreignId = "22222222-2222-4222-8222-222222222222";

test("real HTTP routes require owner auth and keep social publishing fail-closed", async () => {
  const port = 32000 + (process.pid % 20000);
  const baseUrl = `http://127.0.0.1:${port}`;
  const authServer = createServer((req, res) => {
    if (req.url !== "/auth/v1/user" || req.headers.apikey !== "test-publishable-key") {
      res.writeHead(404).end();
      return;
    }
    const token = req.headers.authorization;
    if (token === "Bearer integration-test-token") {
      res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ id: ownerId }));
      return;
    }
    if (token === "Bearer foreign-test-token") {
      res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ id: foreignId }));
      return;
    }
    res.writeHead(401, { "content-type": "application/json" }).end("{}");
  });
  await new Promise<void>((resolve) => authServer.listen(0, "127.0.0.1", resolve));
  const authAddress = authServer.address();
  if (!authAddress || typeof authAddress === "string") throw new Error("Auth test server failed to bind");
  const supabaseUrl = `http://127.0.0.1:${authAddress.port}`;

  const isBun = Boolean((process.versions as Record<string, string | undefined>).bun);
  const commandArgs = isBun ? ["run", "dev"] : ["--import", "tsx", "server.ts"];
  const child = spawn(process.execPath, commandArgs, {
    cwd: process.cwd(),
    env: {
      ...process.env,
      NODE_ENV: "test",
      PORT: String(port),
      SUPABASE_URL: supabaseUrl,
      SUPABASE_PUBLISHABLE_KEY: "test-publishable-key",
      SUPABASE_OWNER_USER_ID: ownerId,
      SUPABASE_SERVICE_ROLE_KEY: "",
      GEMINI_API_KEY: "",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  let output = "";
  child.stdout.setEncoding("utf8").on("data", (chunk) => { output += chunk; });
  child.stderr.setEncoding("utf8").on("data", (chunk) => { output += chunk; });

  const request = async (path: string, init?: RequestInit, token: string | null = "integration-test-token") => {
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    Object.assign(headers, init?.headers || {});
    return fetch(`${baseUrl}${path}`, { ...init, headers });
  };

  try {
    let ready = false;
    const deadline = Date.now() + 30_000;
    while (Date.now() < deadline) {
      if (child.exitCode !== null) {
        throw new Error(`Test server exited before readiness. Output: ${output}`);
      }
      try {
        const response = await request("/healthz", undefined, null);
        if (response.ok) {
          ready = true;
          break;
        }
      } catch {
        // The server is still starting.
      }
      await delay(150);
    }
    assert.equal(ready, true, `Test server did not become ready. Output: ${output}`);

    const unauthenticated = await request("/api/entities/VideoProject", undefined, null);
    assert.equal(unauthenticated.status, 401);
    const foreignOwner = await request("/api/entities/VideoProject", undefined, "foreign-test-token");
    assert.equal(foreignOwner.status, 403);
    const legacyEntityRoute = await request("/entities/VideoProject", undefined, null);
    assert.equal(legacyEntityRoute.status, 410);
    const legacyFunctionRoute = await request("/functions/ideationScheduler", undefined, null);
    assert.equal(legacyFunctionRoute.status, 410);
    const flyCallbackWithoutAuth = await request("/api/mcp/fly/callback", undefined, null);
    assert.equal(flyCallbackWithoutAuth.status, 401);
    const flyCallbackAsOwner = await request("/api/mcp/fly/callback");
    assert.equal(flyCallbackAsOwner.status, 503);
    const flyAuthUrl = await request("/api/mcp/fly/auth/url");
    assert.equal(flyAuthUrl.status, 503);
    const marketplaceCallback = await request("/auth/marketplace/callback", undefined, null);
    assert.equal(marketplaceCallback.status, 410);
    const marketplaceOauth = await request("/api/marketplace/oauth/url", undefined, "integration-test-token");
    assert.equal(marketplaceOauth.status, 503);
    const marketplaceLogin = await request("/api/marketplace/login", {
      method: "POST",
      body: JSON.stringify({ marketplace: "shopee", app_key: "must-not-be-accepted" }),
    });
    assert.equal(marketplaceLogin.status, 409);
    const marketplacePull = await request("/api/marketplace/pull-products", {
      method: "POST",
      body: JSON.stringify({ affiliate_link: "https://example.invalid/product" }),
    });
    assert.equal(marketplacePull.status, 501);
    const setupStatusUnauthenticated = await request("/api/system/setup-status", undefined, null);
    assert.equal(setupStatusUnauthenticated.status, 401);

    const aiVideoGeneration = await request("/api/ai/generate-video", {
      method: "POST",
      body: JSON.stringify({ prompt: "Integration test video prompt" }),
    });
    assert.equal(aiVideoGeneration.status, 503);
    const aiVideoGenerationPayload = await aiVideoGeneration.json() as { error?: string; video_url?: string };
    assert.equal(aiVideoGenerationPayload.error, "VIDEO_GENERATION_PROVIDER_NOT_CONFIGURED");
    assert.equal(aiVideoGenerationPayload.video_url, undefined);

    const createProject = await request("/api/entities/VideoProject/bulk", {
      method: "POST",
      body: JSON.stringify([{
        id: "http-integration-render-project",
        product_link: "https://example.invalid/product",
        product_name: "HTTP integration test project",
        status: "script_ready",
        auto_post: true,
        channels: ["tiktok", "youtube"],
      }]),
    });
    assert.equal(createProject.status, 201);
    const beforePostsResponse = await request("/api/entities/ScheduledPost");
    assert.equal(beforePostsResponse.status, 200);
    const beforePosts = await beforePostsResponse.json() as unknown[];

    const renderResponse = await request("/api/functions/renderProjectVideo", {
      method: "POST",
      body: JSON.stringify({ project_id: "http-integration-render-project" }),
    });
    assert.equal(renderResponse.status, 503);
    const renderResult = await renderResponse.json() as {
      error?: string;
      project_status?: string;
      project_id?: string;
    };
    assert.equal(renderResult.error, "VIDEO_RENDER_PROVIDER_NOT_CONFIGURED");
    assert.equal(renderResult.project_id, "http-integration-render-project");
    assert.equal(renderResult.project_status, "script_ready");

    const unchangedProjectResponse = await request("/api/entities/VideoProject/http-integration-render-project");
    assert.equal(unchangedProjectResponse.status, 200);
    const unchangedProject = await unchangedProjectResponse.json() as {
      status?: string;
      video_url?: string;
      auto_post?: boolean;
    };
    assert.equal(unchangedProject.status, "script_ready");
    assert.equal(unchangedProject.video_url, undefined);
    assert.equal(unchangedProject.auto_post, true);

    const afterRenderPostsResponse = await request("/api/entities/ScheduledPost");
    const afterRenderPosts = await afterRenderPostsResponse.json() as unknown[];
    assert.deepEqual(afterRenderPosts, beforePosts, "rendering must not create or publish posts");

    const createPostResponse = await request("/api/entities/ScheduledPost", {
      method: "POST",
      body: JSON.stringify({
        id: "http-integration-queued-post",
        project_id: "http-integration-render-project",
        platform: "tiktok",
        status: "queued",
      }),
    });
    assert.equal(createPostResponse.status, 201);
    const createdPost = await createPostResponse.json();

    const publishResponse = await request("/api/functions/publishPost", {
      method: "POST",
      body: JSON.stringify({ post_id: "http-integration-queued-post" }),
    });
    assert.equal(publishResponse.status, 409);
    const publishPayload = await publishResponse.json() as {
      status?: string;
      publishing_enabled?: boolean;
    };
    assert.equal(publishPayload.status, "disabled");
    assert.equal(publishPayload.publishing_enabled, false);

    const persistedPostResponse = await request("/api/entities/ScheduledPost/http-integration-queued-post");
    assert.equal(persistedPostResponse.status, 200);
    const persistedPost = await persistedPostResponse.json();
    assert.deepEqual(
      persistedPost,
      createdPost,
      "rejected publishing must leave every persisted post field unchanged",
    );

    const enableWorkflowResponse = await request("/api/workflows/publishDuePosts", {
      method: "POST",
      body: JSON.stringify({ enabled: true }),
    });
    assert.equal(enableWorkflowResponse.status, 409);
    const workflowResponse = await request("/api/workflows/publishDuePosts");
    const workflow = await workflowResponse.json() as { enabled: boolean };
    assert.equal(workflow.enabled, false);
  } finally {
    child.kill("SIGTERM");
    if (child.exitCode === null) {
      await new Promise<void>((resolve) => child.once("exit", () => resolve()));
    }
    await new Promise<void>((resolve) => authServer.close(() => resolve()));
  }
});
