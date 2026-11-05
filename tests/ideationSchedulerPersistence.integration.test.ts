import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { test } from "node:test";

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

test("ideation scheduler settings survive restart and remain disabled", async () => {
  const appPort = await reservePort();
  const supabasePort = await reservePort();
  const supabaseUrl = `http://127.0.0.1:${supabasePort}`;
  const savedRules = new Map<string, Record<string, unknown>>();
  let failReads = false;
  let failWrites = false;

  const supabaseServer = createServer((req, res) => {
    const url = new URL(req.url || "/", supabaseUrl);
    if (url.pathname === "/auth/v1/user") {
      if (req.headers.apikey !== publishableKey) {
        res.writeHead(401).end("{}");
        return;
      }
      if (req.headers.authorization === "Bearer integration-test-token") {
        res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ id: ownerId }));
        return;
      }
      if (req.headers.authorization === "Bearer foreign-test-token") {
        res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ id: foreignId }));
        return;
      }
      res.writeHead(401).end("{}");
      return;
    }

    if (req.headers.apikey !== serviceRoleKey || req.headers.authorization !== `Bearer ${serviceRoleKey}`) {
      res.writeHead(401).end("{}");
      return;
    }

    if (url.pathname === "/rest/v1/affiliate_state_snapshots" && req.method === "GET") {
      res.writeHead(200, { "content-type": "application/json" }).end("[]");
      return;
    }

    if (url.pathname === "/rest/v1/automation_rules" && req.method === "GET") {
      if (failReads) {
        res.writeHead(503).end("read unavailable");
        return;
      }
      const ownerFilter = url.searchParams.get("owner_id");
      const idFilter = url.searchParams.get("id");
      const rows = Array.from(savedRules.values()).filter((row) =>
        ownerFilter === `eq.${ownerId}` &&
        (idFilter === null || idFilter === `eq.${String(row.id)}`) &&
        row.owner_id === ownerId
      );
      res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(rows));
      return;
    }

    if (url.pathname === "/rest/v1/automation_rules" && req.method === "POST") {
      if (failWrites) {
        res.writeHead(503).end("write unavailable");
        return;
      }
      let body = "";
      req.setEncoding("utf8");
      req.on("data", (chunk) => { body += chunk; });
      req.on("end", () => {
        const records = JSON.parse(body) as Array<Record<string, unknown>>;
        for (const row of records) savedRules.set(String(row.id), row);
        res.writeHead(204).end();
      });
      return;
    }

    res.writeHead(404).end("not found");
  });
  await new Promise<void>((resolve) => supabaseServer.listen(supabasePort, "127.0.0.1", resolve));

  const isBun = Boolean((process.versions as Record<string, string | undefined>).bun);
  const commandArgs = isBun ? ["run", "dev"] : ["--import", "tsx", "server.ts"];
  let child: ReturnType<typeof spawn> | undefined;
  let output = "";

  const startApp = async () => {
    child = spawn(process.execPath, commandArgs, {
      cwd: process.cwd(),
      env: {
        ...process.env,
        NODE_ENV: "test",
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
      if (child.exitCode !== null) throw new Error(`App exited before startup: ${output}`);
      try {
        const response = await fetch(`http://127.0.0.1:${appPort}/healthz`);
        if (response.ok) return;
      } catch {
        // The server may still be booting.
      }
      await delay(100);
    }
    throw new Error(`App did not become ready: ${output}`);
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

  const request = async (path: string, init?: RequestInit, token = "integration-test-token") => {
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    return fetch(`http://127.0.0.1:${appPort}${path}`, {
      ...init,
      headers: { ...headers, ...(init?.headers as Record<string, string> | undefined) },
    });
  };

  try {
    await startApp();

    const anonymousScheduler = await request("/api/functions/ideationScheduler", undefined, "");
    assert.equal(anonymousScheduler.status, 401, "scheduler settings must require an authenticated owner");

    const retiredLegacyScheduler = await request(
      "/functions/ideationScheduler",
      { method: "POST", body: JSON.stringify({ enabled: true }) },
      "",
    );
    assert.equal(retiredLegacyScheduler.status, 410, "legacy scheduler route must stay retired");

    const update = await request("/api/functions/ideationScheduler", {
      method: "POST",
      body: JSON.stringify({
        enabled: true,
        daily_run_times: ["10:15", "18:30"],
        batch_size_per_run: 4,
        sources_enabled: ["google_search"],
        target_channels: ["tiktok", "youtube"],
        auto_publish_immediately: true,
        custom_niche_keyword: "desk setup",
      }),
    });
    assert.equal(update.status, 200);
    const updateState = await update.json() as Record<string, unknown>;
    assert.equal(updateState.enabled, false);
    assert.equal(updateState.auto_publish_immediately, false);
    assert.equal(updateState.execution_implemented, false);
    assert.equal(updateState.settings_persisted, true);
    assert.equal(updateState.auto_publishing_enabled, false);
    assert.equal(updateState.batch_size_per_run, 4);
    assert.deepEqual(updateState.daily_run_times, ["10:15", "18:30"]);
    assert.equal(updateState.custom_niche_keyword, "desk setup");
    assert.match(String(updateState.next_run_at), /อัตโนมัติปิดอยู่/);

    const row = Array.from(savedRules.values())[0];
    assert.ok(row);
    assert.equal(row.owner_id, ownerId);
    assert.equal(row.enabled, false);
    assert.equal(row.auto_publish_immediately, false);
    assert.equal(row.custom_niche_keyword, "desk setup");

    const writesBeforeExecutionAttempts = savedRules.size;
    const rejectedRunNow = await request("/api/functions/ideationScheduler", {
      method: "POST",
      body: JSON.stringify({ run_now: true, batch_size_per_run: 5 }),
    });
    assert.equal(rejectedRunNow.status, 503);
    const rejectedRunNowPayload = await rejectedRunNow.json() as Record<string, unknown>;
    assert.equal(rejectedRunNowPayload.code, "IDEATION_EXECUTION_UNAVAILABLE");
    assert.equal(rejectedRunNowPayload.execution_implemented, false);
    assert.equal(savedRules.size, writesBeforeExecutionAttempts, "run_now must not mutate scheduler persistence");

    const rejectedBatch = await request("/api/functions/ideateContentBatch", {
      method: "POST",
      body: JSON.stringify({ batch_size: 5, auto_publish_immediately: true }),
    });
    assert.equal(rejectedBatch.status, 503);
    const rejectedBatchPayload = await rejectedBatch.json() as Record<string, unknown>;
    assert.equal(rejectedBatchPayload.code, "IDEATION_EXECUTION_UNAVAILABLE");
    assert.equal(rejectedBatchPayload.execution_implemented, false);
    assert.equal(rejectedBatchPayload.auto_publishing_enabled, false);
    assert.equal(savedRules.size, writesBeforeExecutionAttempts, "batch endpoint must not mutate scheduler persistence");

    const anonymousBatch = await request(
      "/api/functions/ideateContentBatch",
      { method: "POST", body: JSON.stringify({ batch_size: 1 }) },
      "",
    );
    assert.equal(anonymousBatch.status, 401, "batch endpoint must reject unauthenticated callers");

    const foreignBatch = await request(
      "/api/functions/ideateContentBatch",
      { method: "POST", body: JSON.stringify({ batch_size: 1 }) },
      "foreign-test-token",
    );
    assert.equal(foreignBatch.status, 403, "batch endpoint must reject foreign tenants");

    const invalid = await request("/api/functions/ideationScheduler", {
      method: "POST",
      body: JSON.stringify({ daily_run_times: ["25:90"] }),
    });
    assert.equal(invalid.status, 400);

    await stopApp();
    await startApp();

    const restored = await request("/api/functions/ideationScheduler");
    assert.equal(restored.status, 200);
    const restoredState = await restored.json() as Record<string, unknown>;
    assert.deepEqual(restoredState.daily_run_times, ["10:15", "18:30"]);
    assert.equal(restoredState.batch_size_per_run, 4);
    assert.deepEqual(restoredState.sources_enabled, ["google_search"]);
    assert.deepEqual(restoredState.target_channels, ["tiktok", "youtube"]);
    assert.equal(restoredState.custom_niche_keyword, "desk setup");
    assert.equal(restoredState.enabled, false);
    assert.equal(restoredState.auto_publish_immediately, false);
    assert.equal(restoredState.execution_implemented, false);
    assert.equal(restoredState.settings_persisted, true);
    assert.equal(restoredState.auto_publishing_enabled, false);

    const foreign = await request("/api/functions/ideationScheduler", undefined, "foreign-test-token");
    assert.equal(foreign.status, 403);

    failWrites = true;
    const failedWrite = await request("/api/functions/ideationScheduler", {
      method: "POST",
      body: JSON.stringify({ batch_size_per_run: 2 }),
    });
    assert.equal(failedWrite.status, 503);
    const failureBody = await failedWrite.json() as { code?: string };
    assert.equal(failureBody.code, "SCHEDULER_PERSISTENCE_UNAVAILABLE");

    failReads = true;
    const failedRead = await request("/api/functions/ideationScheduler");
    assert.equal(failedRead.status, 503);
  } finally {
    await stopApp();
    await new Promise<void>((resolve) => supabaseServer.close(() => resolve()));
  }
});
