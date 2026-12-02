import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const __filename = fileURLToPath(import.meta.url);
const rootDir = path.resolve(path.dirname(__filename), "..");
const serverSource = fs.readFileSync(path.join(rootDir, "server.ts"), "utf8");

test("marketplace defaults remain disconnected until verified provider authorization", () => {
  const defaults = serverSource.match(
    /const marketplaceAccounts:[\s\S]*?let pulledAffiliateProducts/
  )?.[0];

  assert.ok(defaults, "marketplace account defaults must remain discoverable");
  assert.match(defaults, /shopee:[\s\S]*?status:\s*"disconnected"/);
  assert.match(defaults, /lazada:[\s\S]*?status:\s*"disconnected"/);
  assert.equal((defaults.match(/auto_pull_enabled:\s*false/g) || []).length, 2);
  assert.doesNotMatch(defaults, /status:\s*"connected"/);
  assert.doesNotMatch(defaults, /last_synced_at:\s*new Date/);
  assert.doesNotMatch(defaults, /shopee_vip_|lazada_vip_|VIP Creator/);
});

test("setup-config cannot fabricate a marketplace connection or sync timestamp", () => {
  const setupConfig = serverSource.match(
    /app\.post\("\/api\/system\/setup-config"[\s\S]*?\/\/ Retired: account identifiers/
  )?.[0];

  assert.ok(setupConfig, "setup-config handler must remain discoverable");
  assert.equal((setupConfig.match(/status:\s*"disconnected"/g) || []).length, 2);
  assert.doesNotMatch(setupConfig, /status:\s*"connected"/);
  assert.doesNotMatch(setupConfig, /last_synced_at:\s*new Date/);
  assert.doesNotMatch(setupConfig, /auto_pull_enabled:\s*true/);
});

test("legacy connect-apis endpoint fails closed without claiming connected", () => {
  const retiredEndpoint = serverSource.match(
    /app\.post\("\/api\/system\/connect-apis"[\s\S]*?\n\}\);/
  )?.[0];

  assert.ok(retiredEndpoint, "retired connect-apis endpoint must remain present");
  assert.match(retiredEndpoint, /res\.status\(409\)/);
  assert.match(retiredEndpoint, /connected:\s*false/);
  assert.match(retiredEndpoint, /PROVIDER_AUTHORIZATION_REQUIRED/);
  assert.doesNotMatch(retiredEndpoint, /connected:\s*true|status:\s*"connected"/);
});


import { spawn } from "node:child_process";
import net from "node:net";

async function reservePort(): Promise<number> {
  const server = net.createServer();
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Could not reserve an ephemeral test port");
  const port = address.port;
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  return port;
}

test("marketplace HTTP routes never fabricate a connection or sync timestamp", { timeout: 30000 }, async () => {
  const port = await reservePort();
  const child = spawn(process.execPath, ["--import", "tsx", "server.ts"], {
    cwd: rootDir,
    env: {
      ...process.env,
      NODE_ENV: "development",
      PORT: String(port),
      SUPABASE_URL: "",
      SUPABASE_SERVICE_ROLE_KEY: "",
      SUPABASE_OWNER_USER_ID: "",
      GEMINI_API_KEY: "",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let logs = "";
  child.stdout?.on("data", (chunk) => { logs += chunk.toString(); });
  child.stderr?.on("data", (chunk) => { logs += chunk.toString(); });
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const deadline = Date.now() + 20000;
    let healthy = false;
    while (Date.now() < deadline) {
      if (child.exitCode !== null) throw new Error(`Affiliate test server exited early: ${child.exitCode}\n${logs}`);
      try {
        const response = await fetch(`${baseUrl}/healthz`);
        if (response.status === 200) { healthy = true; break; }
      } catch {
        // The child server is still starting.
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    assert.equal(healthy, true, `Affiliate test server did not become healthy.\n${logs}`);

    const initialResponse = await fetch(`${baseUrl}/api/marketplace/accounts`);
    assert.equal(initialResponse.status, 200);
    const initial = await initialResponse.json() as { accounts: Array<Record<string, unknown>> };
    assert.equal(initial.accounts.length, 2);
    for (const account of initial.accounts) {
      assert.equal(account.status, "disconnected");
      assert.equal(account.auto_pull_enabled, false);
      assert.equal(account.last_synced_at, "");
    }

    const setupResponse = await fetch(`${baseUrl}/api/system/setup-config`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        shopee_affiliate_id: "test-shopee-id",
        shopee_sub_id: "test-shopee-sub",
        lazada_affiliate_id: "test-lazada-id",
        lazada_sub_id: "test-lazada-sub",
      }),
    });
    assert.equal(setupResponse.status, 200);
    const setup = await setupResponse.json() as { marketplace_accounts: Record<string, Record<string, unknown>> };
    for (const account of Object.values(setup.marketplace_accounts)) {
      assert.equal(account.status, "disconnected");
      assert.equal(account.auto_pull_enabled, false);
      assert.equal(account.last_synced_at, "");
    }

    const connectResponse = await fetch(`${baseUrl}/api/system/connect-apis`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "fake-owner@example.invalid" }),
    });
    assert.equal(connectResponse.status, 409);
    const connect = await connectResponse.json() as Record<string, unknown>;
    assert.equal(connect.connected, false);
    assert.equal(connect.code, "PROVIDER_AUTHORIZATION_REQUIRED");

    const logoutResponse = await fetch(`${baseUrl}/api/marketplace/logout`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ marketplace: "shopee" }),
    });
    assert.equal(logoutResponse.status, 200);
    const logout = await logoutResponse.json() as { account: Record<string, unknown> };
    assert.equal(logout.account.status, "disconnected");
    assert.equal(logout.account.auto_pull_enabled, false);
    assert.equal(logout.account.last_synced_at, "");
  } finally {
    if (child.exitCode === null) {
      child.kill("SIGTERM");
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, 3000);
        child.once("exit", () => { clearTimeout(timer); resolve(); });
      });
      if (child.exitCode === null) child.kill("SIGKILL");
    }
  }
});
