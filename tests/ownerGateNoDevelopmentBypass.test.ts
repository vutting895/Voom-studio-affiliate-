import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";

const serverSource = readFileSync(resolve(process.cwd(), "server.ts"), "utf8");

test("owner API gate never injects a mock tenant when authentication is unconfigured", () => {
  assert.doesNotMatch(
    serverSource,
    /NODE_ENV\s*!==\s*["']production["']/
  );
  assert.doesNotMatch(
    serverSource,
    /00000000-0000-4000-8000-000000000000/
  );
  assert.doesNotMatch(
    serverSource,
    /developer@voomstudio\.local/
  );
});

test("unconfigured owner authentication remains fail-closed in every environment", () => {
  assert.match(serverSource, /AUTH_OWNER_NOT_CONFIGURED/);
  assert.match(serverSource, /SUPABASE_OWNER_USER_ID must be configured/);
});
