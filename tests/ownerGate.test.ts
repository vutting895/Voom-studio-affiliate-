import assert from "node:assert/strict";
import test from "node:test";
import type { Request } from "express";
import { verifyOwnerRequest } from "../server/ownerGate.ts";
import { canAccessTenantRecord, isLocalDevelopmentAuthBypassAllowed } from "../server/apiAccessPolicy.ts";

const authenticatedOwnerId = "11111111-1111-4111-8111-111111111111";

test("legacy owner gate rejects client-supplied owner headers without Supabase identity", () => {
  const request = {
    tenantId: undefined,
    headers: {
      "x-owner-id": authenticatedOwnerId,
      "x-tenant-id": authenticatedOwnerId,
      "x-owner-token": "legacy-client-token",
      authorization: "Bearer legacy-client-token",
    },
  } as unknown as Request;

  const result = verifyOwnerRequest(request);
  assert.equal(result.authorized, false);
  assert.equal(result.ownerId, "");
  assert.equal(result.ownerEmail, "");
});

test("legacy owner gate accepts only a valid UUID from verified tenant context", () => {
  const request = {
    tenantId: authenticatedOwnerId,
    headers: {},
  } as unknown as Request;

  const result = verifyOwnerRequest(request);
  assert.equal(result.authorized, true);
  assert.equal(result.ownerId, authenticatedOwnerId);
  assert.equal(result.ownerEmail, "");
});

test("legacy owner gate rejects malformed tenant identity", () => {
  const request = {
    tenantId: "usr_01",
    headers: {},
  } as unknown as Request;

  const result = verifyOwnerRequest(request);
  assert.equal(result.authorized, false);
  assert.equal(result.ownerId, "");
});


test("local synthetic auth bypass is never allowed in staging or production", () => {
  assert.equal(isLocalDevelopmentAuthBypassAllowed("development"), true);
  assert.equal(isLocalDevelopmentAuthBypassAllowed("test"), true);
  assert.equal(isLocalDevelopmentAuthBypassAllowed("staging"), false);
  assert.equal(isLocalDevelopmentAuthBypassAllowed("production"), false);
  assert.equal(isLocalDevelopmentAuthBypassAllowed(undefined), false);
});

test("tenant record access fails closed for missing owner IDs", () => {
  assert.equal(canAccessTenantRecord(undefined, authenticatedOwnerId, "development"), false);
  assert.equal(canAccessTenantRecord("", authenticatedOwnerId, "development"), false);
  assert.equal(canAccessTenantRecord("usr_01", authenticatedOwnerId, "staging"), false);
  assert.equal(canAccessTenantRecord("usr_01", authenticatedOwnerId, "production"), false);
  assert.equal(canAccessTenantRecord(authenticatedOwnerId, authenticatedOwnerId, "production"), true);
  assert.equal(canAccessTenantRecord("usr_01", authenticatedOwnerId, "development"), true);
});
