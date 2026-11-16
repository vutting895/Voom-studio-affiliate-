import assert from "node:assert/strict";
import { test } from "node:test";
import { getOwnerAccessDecision, isConfiguredWorkspaceOwner, isPublicApiRoute } from "../server/apiAccessPolicy.ts";

const owner = "11111111-1111-4111-8111-111111111111";
const other = "22222222-2222-4222-8222-222222222222";

test("only the minimal persistence health endpoint bypasses API bearer auth", () => {
  assert.equal(isPublicApiRoute("GET", "/health/persistence"), true);
  assert.equal(isPublicApiRoute("GET", "/mcp/fly/callback"), false);
  assert.equal(isPublicApiRoute("POST", "/health/persistence"), false);
  assert.equal(isPublicApiRoute("GET", "/entities/VideoProject"), false);
  assert.equal(isPublicApiRoute("GET", "/functions/ideationScheduler"), false);
  assert.equal(isPublicApiRoute("GET", "/git/status"), false);
  assert.equal(isPublicApiRoute("POST", "/mcp/fly/callback"), false);
});

test("only the configured valid Supabase owner UUID is allowed", () => {
  assert.equal(isConfiguredWorkspaceOwner(owner, owner), true);
  assert.equal(isConfiguredWorkspaceOwner(owner.toUpperCase(), owner), true);
  assert.equal(isConfiguredWorkspaceOwner(other, owner), false);
  assert.equal(isConfiguredWorkspaceOwner(undefined, owner), false);
  assert.equal(isConfiguredWorkspaceOwner(owner, undefined), false);
  assert.equal(isConfiguredWorkspaceOwner("usr_01", owner), false);
  assert.equal(isConfiguredWorkspaceOwner(owner, "not-a-uuid"), false);
});


test("owner API policy fails closed when owner configuration is missing or invalid", () => {
  assert.equal(getOwnerAccessDecision("GET", "/git/status", owner, undefined), "owner_not_configured");
  assert.equal(getOwnerAccessDecision("POST", "/git/sync", owner, ""), "owner_not_configured");
  assert.equal(getOwnerAccessDecision("GET", "/git/status", owner, "not-a-uuid"), "owner_not_configured");
});

test("only the configured owner is authorized and public health remains narrowly scoped", () => {
  assert.equal(getOwnerAccessDecision("GET", "/health/persistence", undefined, undefined), "public");
  assert.equal(getOwnerAccessDecision("GET", "/git/status", owner, owner), "owner");
  assert.equal(getOwnerAccessDecision("POST", "/git/sync", other, owner), "forbidden");
  assert.equal(getOwnerAccessDecision("GET", "/git/status", undefined, owner), "forbidden");
});


test("runtime Git sync returns an explicit disabled response and cannot report false success", async () => {
  const { getRuntimeGitSyncDisabledResponse } = await import("../server/apiAccessPolicy.ts");
  const response = getRuntimeGitSyncDisabledResponse();
  assert.equal(response.status, 410);
  assert.equal(response.body.ok, false);
  assert.equal(response.body.code, "RUNTIME_GIT_MUTATION_DISABLED");
});
