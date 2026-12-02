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
    /const marketplaceAccounts:[\\s\\S]*?let pulledAffiliateProducts/
  )?.[0];

  assert.ok(defaults, "marketplace account defaults must remain discoverable");
  assert.match(defaults, /shopee:[\\s\\S]*?status:\\s*"disconnected"/);
  assert.match(defaults, /lazada:[\\s\\S]*?status:\\s*"disconnected"/);
  assert.equal((defaults.match(/auto_pull_enabled:\\s*false/g) || []).length, 2);
  assert.doesNotMatch(defaults, /status:\\s*"connected"/);
  assert.doesNotMatch(defaults, /last_synced_at:\\s*new Date/);
  assert.doesNotMatch(defaults, /shopee_vip_|lazada_vip_|VIP Creator/);
});

test("setup-config cannot fabricate a marketplace connection or sync timestamp", () => {
  const setupConfig = serverSource.match(
    /app\\.post\\("\\/api\\/system\\/setup-config"[\\s\\S]*?\\/\\/ Retired: account identifiers/
  )?.[0];

  assert.ok(setupConfig, "setup-config handler must remain discoverable");
  assert.equal((setupConfig.match(/status:\\s*"disconnected"/g) || []).length, 2);
  assert.doesNotMatch(setupConfig, /status:\\s*"connected"/);
  assert.doesNotMatch(setupConfig, /last_synced_at:\\s*new Date/);
  assert.doesNotMatch(setupConfig, /auto_pull_enabled:\\s*true/);
});

test("legacy connect-apis endpoint fails closed without claiming connected", () => {
  const retiredEndpoint = serverSource.match(
    /app\\.post\\("\\/api\\/system\\/connect-apis"[\\s\\S]*?\\n\\}\\);/
  )?.[0];

  assert.ok(retiredEndpoint, "retired connect-apis endpoint must remain present");
  assert.match(retiredEndpoint, /res\\.status\\(409\\)/);
  assert.match(retiredEndpoint, /connected:\\s*false/);
  assert.match(retiredEndpoint, /PROVIDER_AUTHORIZATION_REQUIRED/);
  assert.doesNotMatch(retiredEndpoint, /connected:\\s*true|status:\\s*"connected"/);
});
