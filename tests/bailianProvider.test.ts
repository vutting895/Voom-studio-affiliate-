import assert from "node:assert/strict";
import { test } from "node:test";
import { getBailianConfig, getBailianReadiness } from "../server/bailianProvider.ts";

test("Bailian is disabled unless explicitly enabled", () => {
  const config = getBailianConfig({});
  assert.equal(config.enabled, false);
  assert.equal(getBailianReadiness(config).ready, false);
});

test("Bailian readiness requires key, regional base URL, and model", () => {
  const config = getBailianConfig({
    BAILIAN_ENABLED: "true",
    BAILIAN_API_KEY: "test-key",
    BAILIAN_BASE_URL: "https://workspace.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1/",
    BAILIAN_MODEL: "qwen-plus",
  });
  assert.equal(config.baseUrl.endsWith("/"), false);
  assert.equal(getBailianReadiness(config).ready, true);
});

test("Bailian readiness reports missing configuration without exposing secrets", () => {
  const readiness = getBailianReadiness(getBailianConfig({ BAILIAN_ENABLED: "true" }));
  assert.deepEqual(readiness.missing, ["BAILIAN_API_KEY", "BAILIAN_BASE_URL", "BAILIAN_MODEL"]);
  assert.equal(JSON.stringify(readiness).includes("test-key"), false);
});
