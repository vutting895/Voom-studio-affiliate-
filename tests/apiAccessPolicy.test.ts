import assert from "node:assert/strict";
import { test } from "node:test";
import { isConfiguredWorkspaceOwner, isPublicApiRoute, isSyntheticAuthAllowed } from "../server/apiAccessPolicy.ts";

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

test("synthetic authentication is allowed only in explicit development and test environments", () => {
  assert.equal(isSyntheticAuthAllowed("development"), true);
  assert.equal(isSyntheticAuthAllowed("test"), true);
  assert.equal(isSyntheticAuthAllowed("production"), false);
  assert.equal(isSyntheticAuthAllowed("staging"), false);
  assert.equal(isSyntheticAuthAllowed("development "), false);
  assert.equal(isSyntheticAuthAllowed("TEST"), false);
  assert.equal(isSyntheticAuthAllowed("unknown"), false);
  assert.equal(isSyntheticAuthAllowed(undefined), false);
  assert.equal(isSyntheticAuthAllowed(""), false);
});
