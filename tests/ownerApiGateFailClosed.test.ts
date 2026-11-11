import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const serverSource = fs.readFileSync(path.join(rootDir, "server.ts"), "utf8");
const start = serverSource.indexOf("const ownerApiGate:");
const end = serverSource.indexOf('app.use("/api", ownerApiGate);', start);
assert.notEqual(start, -1, "Owner API gate must be present");
assert.notEqual(end, -1, "Owner API gate registration must be present");
const ownerGateBlock = serverSource.slice(start, end);

test("owner API gate fails closed when the configured owner is missing in every environment", () => {
  assert.match(ownerGateBlock, /AUTH_OWNER_NOT_CONFIGURED/);
  assert.match(ownerGateBlock, /status\\(503\\)/);
  assert.doesNotMatch(ownerGateBlock, /NODE_ENV\\s*!==\\s*"production"/);
  assert.doesNotMatch(ownerGateBlock, /00000000-0000-4000-8000-000000000000/);
  assert.doesNotMatch(ownerGateBlock, /developer@voomstudio\\.local/);
  assert.doesNotMatch(ownerGateBlock, /req\\.path\\.startsWith\\("\\/git\\\/"\\)/);
});

test("only the explicitly public persistence health route bypasses owner API authentication", () => {
  assert.match(ownerGateBlock, /isPublicApiRoute\\(req\\.method, req\\.path\\)/);
  assert.match(ownerGateBlock, /verifySupabaseUser/);
  assert.match(ownerGateBlock, /isConfiguredWorkspaceOwner/);
});
