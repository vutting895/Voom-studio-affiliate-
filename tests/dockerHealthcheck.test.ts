import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const root = process.cwd();

test("Docker healthcheck uses the public health endpoint configured by Fly", () => {
  const dockerfile = readFileSync(join(root, "Dockerfile"), "utf8");
  const flyConfig = readFileSync(join(root, "fly.toml"), "utf8");

  assert.match(dockerfile, /\/healthz/);
  assert.doesNotMatch(dockerfile, /\/api\/mcp\/fly/);
  assert.match(flyConfig, /path\s*=\s*'\/healthz'/);
});
