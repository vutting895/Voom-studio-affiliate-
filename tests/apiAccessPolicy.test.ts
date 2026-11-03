import assert from "node:assert/strict";
import { test } from "node:test";
import { isConfiguredWorkspaceOwner, isPublicApiRoute } from "../server/apiAccessPolicy.ts";

const owner = "11111111-1111-4111-8111-111111111111";
const other = "22222222-2222-4222-8222-222222222222";

test("only explicitly designed health and OAuth callback endpoints bypass API bearer auth", () => {
  assert.equal(isPublicApiRoute("GET", "/health/persistence"), true);
  assert.equal(isPublicApiRoute("GET", "/mcp/fly/callback"), true);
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
