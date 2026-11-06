import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { test } from "node:test";
import {
  registerV2DomainRoutes,
  type V2DomainRouteContext,
} from "../server/v2DomainRoutes.ts";

const ownerId = "11111111-1111-4111-8111-111111111111";
const foreignId = "22222222-2222-4222-8222-222222222222";
const serviceRoleKey = "integration-test-service-role-key";
const publishableKey = "integration-test-publishable-key";
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function reservePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Could not reserve a port");
  const port = address.port;
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  return port;
}

const approvedV2Routes = [
  "GET /api/ai/jobs",
  "GET /api/ai/jobs/:jobId",
  "POST /api/ai/jobs",
  "POST /api/ai/jobs/:jobId/retry",
  "GET /api/media",
  "POST /api/media",
  "GET /api/audit",
];

test("V2 route filter registers only the approved persistence endpoints", () => {
  const registered: string[] = [];
  const fakeApp: any = {};
  fakeApp.get = (paths: string | string[]) => {
    for (const path of Array.isArray(paths) ? paths : [paths]) {
      registered.push("GET " + path);
    }
    return fakeApp;
  };
  fakeApp.post = (paths: string | string[]) => {
    for (const path of Array.isArray(paths) ? paths : [paths]) {
      registered.push("POST " + path);
    }
    return fakeApp;
  };

  const context: V2DomainRouteContext = {
    getVideoProjects: () => [],
    getScheduledPosts: () => [],
    getUsers: () => [],
    getMarketplaceAccounts: () => ({}),
    getPulledAffiliateProducts: () => [],
    getAutoPilotState: () => ({ enabled: false }),
    getIdeationScheduleState: () => ({ enabled: false }),
    executeContentIdeationBatch: async () => ({ created_projects: [], created_posts: [] }),
  };
  const approved = new Set(approvedV2Routes);
  registerV2DomainRoutes(fakeApp, context, {
    routeFilter: (method, paths) => {
      const candidates = Array.isArray(paths) ? paths : [paths];
      return candidates.every((path) => approved.has(method + " " + path));
    },
  });

  assert.deepEqual(registered.sort(), [...approvedV2Routes].sort());
});

test("active server exposes owner-gated durable V2 persistence routes only", async () => {
  const appPort = await reservePort();
  const supabasePort = await reservePort();
  const supabaseUrl = "http://127.0.0.1:" + supabasePort;
  const tables = new Map<string, Array<Record<string, unknown>>>();
  let failReads = false;
  let failWrites = false;
  let failWriteTable: string | null = null;
  let missingEntityTable: string | null = null;

  const supabaseServer = createServer((req, res) => {
    const url = new URL(req.url || "/", supabaseUrl);
    if (url.pathname === "/auth/v1/user") {
      if (req.headers.apikey !== publishableKey) {
        res.writeHead(401).end("{}");
      } else if (req.headers.authorization === "Bearer owner-test-token") {
        res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ id: ownerId }));
      } else if (req.headers.authorization === "Bearer foreign-test-token") {
        res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ id: foreignId }));
      } else {
        res.writeHead(401).end("{}");
      }
      return;
    }

    if (req.headers.apikey !== serviceRoleKey ||
        req.headers.authorization !== "Bearer " + serviceRoleKey) {
      res.writeHead(401).end("{}");
      return;
    }

    const prefix = "/rest/v1/";
    if (!url.pathname.startsWith(prefix)) {
      res.writeHead(404).end("not found");
      return;
    }
    const table = url.pathname.slice(prefix.length);
    const rows = tables.get(table) || [];
    const method = String(req.method || "GET").toUpperCase();

    if (method === "POST") {
      if (failWrites || failWriteTable === table) {
        res.writeHead(503).end("write unavailable");
        return;
      }
      let body = "";
      req.setEncoding("utf8");
      req.on("data", (chunk) => { body += chunk; });
      req.on("end", () => {
        const incoming = JSON.parse(body || "[]") as Array<Record<string, unknown>>;
        const conflictColumn = url.searchParams.get("on_conflict") || "id";
        const prefer = String(req.headers.prefer || "");
        const next = [...rows];
        for (const item of incoming) {
          const index = next.findIndex((row) => row[conflictColumn] === item[conflictColumn]);
          if (index >= 0) {
            if (prefer.includes("ignore-duplicates")) continue;
            next[index] = { ...next[index], ...item };
          } else {
            next.push(item);
          }
        }
        tables.set(table, next);
        res.writeHead(204).end();
      });
      return;
    }

    if (method === "GET") {
      if (failReads) {
        res.writeHead(503).end("read unavailable");
        return;
      }
      if (missingEntityTable === table) {
        res.writeHead(404).end("relation does not exist");
        return;
      }
      const ownerFilter = url.searchParams.get("owner_id")?.replace(/^eq\./, "");
      const idFilter = url.searchParams.get("id")?.replace(/^eq\./, "");
      const idempotencyFilter = url.searchParams.get("idempotency_key")?.replace(/^eq\./, "");
      let selected = rows.filter((row) =>
        (!ownerFilter || row.owner_id === ownerFilter) &&
        (!idFilter || row.id === idFilter) &&
        (!idempotencyFilter || row.idempotency_key === idempotencyFilter)
      );
      if (url.searchParams.has("limit")) {
        selected = selected.slice(0, Number(url.searchParams.get("limit")));
      }
      res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(selected));
      return;
    }

    res.writeHead(405).end("method not allowed");
  });
  await new Promise<void>((resolve) => supabaseServer.listen(supabasePort, "127.0.0.1", resolve));

  const isBun = Boolean((process.versions as Record<string, string | undefined>).bun);
  const commandArgs = isBun ? ["run", "dev"] : ["--import", "tsx", "server.ts"];
  let child: ReturnType<typeof spawn> | undefined;
  let output = "";

  const startApp = async (nodeEnv: "test" | "production" = "test") => {
    child = spawn(process.execPath, commandArgs, {
      cwd: process.cwd(),
      env: {
        ...process.env,
        NODE_ENV: nodeEnv,
        PORT: String(appPort),
        SUPABASE_URL: supabaseUrl,
        SUPABASE_PUBLISHABLE_KEY: publishableKey,
        SUPABASE_OWNER_USER_ID: ownerId,
        SUPABASE_SERVICE_ROLE_KEY: serviceRoleKey,
        GEMINI_API_KEY: "",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    output = "";
    child.stdout.setEncoding("utf8").on("data", (chunk) => { output += chunk; });
    child.stderr.setEncoding("utf8").on("data", (chunk) => { output += chunk; });

    for (let attempt = 0; attempt < 100; attempt += 1) {
      if (child.exitCode !== null) throw new Error("App exited before startup: " + output);
      try {
        const response = await fetch("http://127.0.0.1:" + appPort + "/healthz");
        if (response.ok) return;
      } catch {
        // The server may still be booting.
      }
      await delay(100);
    }
    throw new Error("App did not become ready: " + output);
  };

  const stopApp = async () => {
    if (!child || child.exitCode !== null) return;
    const current = child;
    const exitPromise = once(current, "exit");
    current.kill("SIGTERM");
    await Promise.race([exitPromise, delay(5000)]);
    if (current.exitCode === null) {
      current.kill("SIGKILL");
      await Promise.race([exitPromise, delay(1000)]);
    }
    child = undefined;
  };

  const request = async (
    path: string,
    init: RequestInit = {},
    token?: string,
    extraHeaders: Record<string, string> = {},
  ) => {
    const headers: Record<string, string> = {
      "content-type": "application/json",
      ...(init.headers as Record<string, string> | undefined),
      ...extraHeaders,
    };
    if (token) headers.Authorization = "Bearer " + token;
    return fetch("http://127.0.0.1:" + appPort + path, { ...init, headers });
  };

  try {
    await startApp();

    const healthyReadinessResponse = await request(
      "/api/health/readiness",
      {},
      "owner-test-token",
    );
    assert.equal(healthyReadinessResponse.status, 200);
    const healthyReadiness = await healthyReadinessResponse.json() as Record<string, any>;
    assert.equal(healthyReadiness.status, "healthy");
    assert.equal(healthyReadiness.readiness_matrix.entity_table_verification.status, "verified");
    assert.equal(healthyReadiness.readiness_matrix.entity_table_verification.verified, true);
    assert.equal(healthyReadiness.readiness_matrix.entity_table_verification.table_count, 10);

    missingEntityTable = "ai_jobs";
    const missingTableReadinessResponse = await request(
      "/api/health/readiness",
      {},
      "owner-test-token",
    );
    assert.equal(missingTableReadinessResponse.status, 200);
    const missingTableReadiness = await missingTableReadinessResponse.json() as Record<string, any>;
    assert.equal(missingTableReadiness.status, "degraded");
    assert.equal(missingTableReadiness.readiness_matrix.entity_table_verification.status, "unavailable");
    assert.equal(missingTableReadiness.readiness_matrix.entity_table_verification.verified, false);
    assert.match(missingTableReadiness.readiness_matrix.entity_table_verification.error, /ai_jobs.*HTTP 404/);

    missingEntityTable = null;
    const recoveredReadinessResponse = await request(
      "/api/health/readiness",
      {},
      "owner-test-token",
    );
    const recoveredReadiness = await recoveredReadinessResponse.json() as Record<string, any>;
    assert.equal(recoveredReadiness.status, "healthy");
    assert.equal(recoveredReadiness.readiness_matrix.entity_table_verification.status, "verified");

    const anonymous = await request("/api/ai/jobs");
    assert.equal(anonymous.status, 401);
    const foreign = await request("/api/ai/jobs", {}, "foreign-test-token");
    assert.equal(foreign.status, 403);

    const createdJobResponse = await request(
      "/api/ai/jobs",
      {
        method: "POST",
        body: JSON.stringify({
          job_type: "analyze_product",
          input_payload: { product_id: "integration-product" },
        }),
      },
      "owner-test-token",
      { "idempotency-key": "active-server-job-once" },
    );
    assert.equal(createdJobResponse.status, 201);
    const createdJobPayload = await createdJobResponse.json() as Record<string, any>;
    assert.equal(createdJobPayload.execution_implemented, false);
    assert.equal(createdJobPayload.job.status, "queued");
    assert.equal(createdJobPayload.job.owner_id, ownerId);
    assert.equal(createdJobPayload.job.output_payload, undefined);

    const retryResponse = await request(
      "/api/ai/jobs/" + createdJobPayload.job.id + "/retry",
      { method: "POST" },
      "owner-test-token",
    );
    assert.equal(retryResponse.status, 200);
    const retryPayload = await retryResponse.json() as Record<string, any>;
    assert.equal(retryPayload.execution_implemented, false);
    assert.equal(retryPayload.job.status, "queued");
    assert.equal(retryPayload.job.output_payload, undefined);

    const createdMediaResponse = await request(
      "/api/media",
      {
        method: "POST",
        body: JSON.stringify({ file_name: "test-video.mp4", size_bytes: 4096 }),
      },
      "owner-test-token",
      { "idempotency-key": "active-server-media-once" },
    );
    assert.equal(createdMediaResponse.status, 201);
    const createdMediaPayload = await createdMediaResponse.json() as Record<string, any>;
    assert.equal(createdMediaPayload.upload_implemented, false);
    assert.equal(createdMediaPayload.asset.status, "uploading");
    assert.equal(createdMediaPayload.asset.owner_id, ownerId);
    assert.equal(createdMediaPayload.asset.public_url, "");

    const auditResponse = await request("/api/audit", {}, "owner-test-token");
    assert.equal(auditResponse.status, 200);
    const auditPayload = await auditResponse.json() as Record<string, any>;
    assert.equal(auditPayload.total, 3);
    assert.ok(auditPayload.logs.every((row: Record<string, unknown>) => row.owner_id === ownerId));

    await stopApp();
    await startApp();

    const restoredJobs = await request("/api/ai/jobs", {}, "owner-test-token");
    assert.equal(restoredJobs.status, 200);
    const restoredJobsPayload = await restoredJobs.json() as Record<string, any>;
    assert.equal(restoredJobsPayload.jobs.length, 1);
    assert.equal(restoredJobsPayload.jobs[0].id, createdJobPayload.job.id);

    const restoredMedia = await request("/api/media", {}, "owner-test-token");
    assert.equal(restoredMedia.status, 200);
    const restoredMediaPayload = await restoredMedia.json() as Record<string, any>;
    assert.equal(restoredMediaPayload.assets.length, 1);
    assert.equal(restoredMediaPayload.assets[0].id, createdMediaPayload.asset.id);

    // A domain row may persist even when its required audit write fails.
    // A retry must restore the missing audit record before returning 200.
    const auditRecoveryJobKey = "active-server-audit-recovery-job";
    failWriteTable = "audit_logs";
    const unacknowledgedJob = await request(
      "/api/ai/jobs",
      {
        method: "POST",
        body: JSON.stringify({ job_type: "analyze_product" }),
      },
      "owner-test-token",
      { "idempotency-key": auditRecoveryJobKey },
    );
    assert.equal(unacknowledgedJob.status, 503);
    assert.ok((tables.get("ai_jobs") || []).some((row) => row.idempotency_key === auditRecoveryJobKey));
    assert.equal((tables.get("audit_logs") || []).some((row) => row.idempotency_key === auditRecoveryJobKey), false);

    failWriteTable = null;
    const recoveredJobResponse = await request(
      "/api/ai/jobs",
      {
        method: "POST",
        body: JSON.stringify({ job_type: "analyze_product" }),
      },
      "owner-test-token",
      { "idempotency-key": auditRecoveryJobKey },
    );
    assert.equal(recoveredJobResponse.status, 200);
    const recoveredJobPayload = await recoveredJobResponse.json() as Record<string, any>;
    assert.equal(recoveredJobPayload.idempotent_replay, true);
    assert.ok((tables.get("audit_logs") || []).some((row) =>
      row.idempotency_key === auditRecoveryJobKey &&
      row.action === "ai_job.analyze_product.idempotent_replay"
    ));

    const auditRecoveryMediaKey = "active-server-audit-recovery-media";
    failWriteTable = "audit_logs";
    const unacknowledgedMedia = await request(
      "/api/media",
      {
        method: "POST",
        body: JSON.stringify({ file_name: "recovery-video.mp4", size_bytes: 2048 }),
      },
      "owner-test-token",
      { "idempotency-key": auditRecoveryMediaKey },
    );
    assert.equal(unacknowledgedMedia.status, 503);
    assert.ok((tables.get("media_assets") || []).some((row) => row.idempotency_key === auditRecoveryMediaKey));
    assert.equal((tables.get("audit_logs") || []).some((row) => row.idempotency_key === auditRecoveryMediaKey), false);

    failWriteTable = null;
    const recoveredMediaResponse = await request(
      "/api/media",
      {
        method: "POST",
        body: JSON.stringify({ file_name: "recovery-video.mp4", size_bytes: 2048 }),
      },
      "owner-test-token",
      { "idempotency-key": auditRecoveryMediaKey },
    );
    assert.equal(recoveredMediaResponse.status, 200);
    const recoveredMediaPayload = await recoveredMediaResponse.json() as Record<string, any>;
    assert.equal(recoveredMediaPayload.idempotent_replay, true);
    assert.ok((tables.get("audit_logs") || []).some((row) =>
      row.idempotency_key === auditRecoveryMediaKey &&
      row.action === "media.storage.idempotent_replay"
    ));

    failWrites = true;
    const failedWrite = await request(
      "/api/ai/jobs",
      {
        method: "POST",
        body: JSON.stringify({ job_type: "analyze_product" }),
      },
      "owner-test-token",
      { "idempotency-key": "active-server-write-failure" },
    );
    assert.equal(failedWrite.status, 503);

    failReads = true;
    const failedRead = await request("/api/ai/jobs", {}, "owner-test-token");
    assert.equal(failedRead.status, 503);
    failReads = false;
    failWrites = false;
    failWriteTable = null;

    await stopApp();
    await startApp("production");

    const gitSync = await request("/api/git/sync", { method: "POST" }, "owner-test-token");
    assert.equal(gitSync.status, 410);
    const gitSyncPayload = await gitSync.json() as Record<string, any>;
    assert.equal(gitSyncPayload.code, "RUNTIME_GIT_SYNC_DISABLED");

    const ideationBatchAnonymous = await request("/api/functions/ideateContentBatch", { method: "POST", body: JSON.stringify({ batch_size: 2 }) });
    assert.equal(ideationBatchAnonymous.status, 401);
    const ideationBatchForeign = await request("/api/functions/ideateContentBatch", { method: "POST", body: JSON.stringify({ batch_size: 2 }) }, "foreign-test-token");
    assert.equal(ideationBatchForeign.status, 403);
    const ideationBatch = await request("/api/functions/ideateContentBatch", { method: "POST", body: JSON.stringify({ batch_size: 2 }) }, "owner-test-token");
    assert.equal(ideationBatch.status, 503);
    const ideationBatchPayload = await ideationBatch.json() as Record<string, any>;
    assert.equal(ideationBatchPayload.code, "IDEATION_EXECUTION_UNAVAILABLE");
    assert.equal(ideationBatchPayload.execution_implemented, false);
    assert.equal(ideationBatchPayload.auto_publishing_enabled, false);

    const schedulerBeforeResponse = await request("/api/functions/ideationScheduler", {}, "owner-test-token");
    assert.equal(schedulerBeforeResponse.status, 200);
    const schedulerBefore = await schedulerBeforeResponse.json() as Record<string, any>;
    const runNow = await request(
      "/api/functions/ideationScheduler",
      { method: "POST", body: JSON.stringify({ enabled: true, run_now: true, batch_size_per_run: 5 }) },
      "owner-test-token",
    );
    assert.equal(runNow.status, 503);
    const runNowPayload = await runNow.json() as Record<string, any>;
    assert.equal(runNowPayload.code, "IDEATION_EXECUTION_UNAVAILABLE");
    const schedulerAfterResponse = await request("/api/functions/ideationScheduler", {}, "owner-test-token");
    const schedulerAfter = await schedulerAfterResponse.json() as Record<string, any>;
    assert.equal(schedulerAfter.enabled, schedulerBefore.enabled, "run_now must fail before mutating scheduler state");

    const affiliateSetupResponse = await request(
      "/api/system/setup-config",
      {
        method: "POST",
        body: JSON.stringify({
          shopee_affiliate_id: "integration-shopee-id",
          shopee_sub_id: "integration-shopee-sub",
          lazada_affiliate_id: "integration-lazada-id",
          lazada_sub_id: "integration-lazada-sub",
        }),
      },
      "owner-test-token",
    );
    assert.equal(affiliateSetupResponse.status, 200);
    const affiliateSetup = await affiliateSetupResponse.json() as Record<string, any>;
    assert.equal(affiliateSetup.marketplace_auth_enabled, false);
    assert.equal(affiliateSetup.marketplace_accounts.shopee.status, "disconnected");
    assert.equal(affiliateSetup.marketplace_accounts.lazada.status, "disconnected");
    assert.equal(affiliateSetup.marketplace_accounts.shopee.last_synced_at, "");
    assert.equal(affiliateSetup.marketplace_accounts.lazada.last_synced_at, "");

    const videoUnavailable = await request(
      "/api/ai/generate-video",
      { method: "POST", body: JSON.stringify({ prompt: "test" }) },
      "owner-test-token",
    );
    assert.equal(videoUnavailable.status, 503);
    assert.equal((await videoUnavailable.json() as Record<string, any>).code, "VIDEO_GENERATION_UNAVAILABLE");

    const transcriptionUnavailable = await request(
      "/api/ai/transcribe-audio",
      { method: "POST", body: JSON.stringify({ language: "th-TH" }) },
      "owner-test-token",
    );
    assert.equal(transcriptionUnavailable.status, 503);
    assert.equal((await transcriptionUnavailable.json() as Record<string, any>).code, "TRANSCRIPTION_UNAVAILABLE");

    const missingProductFacts = await request(
      "/api/series/generate",
      { method: "POST", body: JSON.stringify({ episode_count: 2 }) },
      "owner-test-token",
    );
    assert.equal(missingProductFacts.status, 400);
    assert.equal((await missingProductFacts.json() as Record<string, any>).code, "PRODUCT_DETAILS_REQUIRED");

    const scriptOnlySeriesResponse = await request(
      "/api/series/generate",
      {
        method: "POST",
        body: JSON.stringify({
          episode_count: 2,
          marketplace: "shopee",
          sponsored_product_name: "Integration Test Product",
          sponsored_product_link: "https://shopee.co.th/product/test",
          sponsored_price: "฿199",
        }),
      },
      "owner-test-token",
    );
    assert.equal(scriptOnlySeriesResponse.status, 200);
    const scriptOnlySeriesPayload = await scriptOnlySeriesResponse.json() as Record<string, any>;
    const scriptOnlySeries = scriptOnlySeriesPayload.series;
    assert.equal(scriptOnlySeries.episodes.length, 2);
    assert.ok(scriptOnlySeries.episodes.every((episode: Record<string, any>) =>
      episode.status === "script_ready" &&
      episode.video_url === "" &&
      episode.keyframe_url === "" &&
      episode.scheduled_time_slot === "Unscheduled" &&
      episode.estimated_views === "Not estimated"
    ));

    const exportUnavailable = await request(
      "/api/series/" + scriptOnlySeries.id + "/export-to-pipeline",
      { method: "POST" },
      "owner-test-token",
    );
    assert.equal(exportUnavailable.status, 503);
    assert.equal((await exportUnavailable.json() as Record<string, any>).code, "MEDIA_RENDERING_UNAVAILABLE");

    const renderUnavailable = await request(
      "/api/functions/renderProjectVideo",
      { method: "POST", body: JSON.stringify({ project_id: "vp_8849201a" }) },
      "owner-test-token",
    );
    assert.equal(renderUnavailable.status, 503);
    assert.equal((await renderUnavailable.json() as Record<string, any>).code, "VIDEO_RENDERING_UNAVAILABLE");

    const previousRows = tables.get("affiliate_state_snapshots") || [];
    const previousSnapshot = previousRows[0] || { state_key: "core_entities" };
    const previousPayload = (previousSnapshot.payload || {}) as Record<string, unknown>;
    tables.set("affiliate_state_snapshots", [{
      ...previousSnapshot,
      state_key: "core_entities",
      // The CAS migration adds revision to persisted snapshots. Keep the restart
      // fixture faithful to the production schema rather than simulating a legacy row.
      revision: Number(previousSnapshot.revision) || 1,
      payload: {
        ...previousPayload,
        videoProjects: [
          { id: "vp_8849201a", product_name: "legacy demo", video_url: "https://sample.invalid/demo.mp4" },
          { id: "vp_7721904b", product_name: "legacy demo", video_url: "https://sample.invalid/demo.mp4" },
          { id: "vp_customer_keep", product_name: "Customer Project", video_url: "" },
        ],
        scheduledPosts: [{ id: "sp_legacy_demo", created_by_id: "usr_01", status: "queued" }],
        users: [{ id: "usr_01" }, { id: ownerId }],
        verticalSeriesProjects: [
          { id: "series_916_ceo_01" },
          scriptOnlySeries,
        ],
        deletedVideoProjects: [["vp_5510398c", { id: "vp_5510398c" }]],
        deletedScheduledPosts: [["sp_deleted_demo", { id: "sp_deleted_demo", created_by_id: "usr_01" }]],
      },
    }]);

    await stopApp();
    await startApp("production");
    const restoredSeriesResponse = await request("/api/series", {}, "owner-test-token");
    assert.equal(restoredSeriesResponse.status, 200);
    const restoredSeriesPayload = await restoredSeriesResponse.json() as Record<string, any>;
    assert.ok(restoredSeriesPayload.series.some((series: Record<string, any>) => series.id === scriptOnlySeries.id),
      "script-only series must survive a production restart through core snapshot persistence");
    assert.equal(restoredSeriesPayload.series.some((series: Record<string, any>) => series.id === "series_916_ceo_01"), false);

    const restoredProjectsResponse = await request("/api/entities/VideoProject", {}, "owner-test-token");
    assert.equal(restoredProjectsResponse.status, 200);
    const restoredProjects = await restoredProjectsResponse.json() as Array<Record<string, any>>;
    assert.deepEqual(restoredProjects.map((project) => project.id), ["vp_customer_keep"]);

    const restoredUsersResponse = await request("/api/entities/User", {}, "owner-test-token");
    assert.equal(restoredUsersResponse.status, 200);
    const restoredUsers = await restoredUsersResponse.json() as Array<Record<string, any>>;
    assert.deepEqual(restoredUsers.map((user) => user.id), [ownerId]);
  } finally {
    failReads = false;
    failWrites = false;
    await stopApp();
    await new Promise<void>((resolve) => supabaseServer.close(() => resolve()));
  }
});
