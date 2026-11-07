import assert from "node:assert/strict";
import test from "node:test";
import type { Request } from "express";
import { getOwnerGateConfig, verifyOwnerRequest } from "../server/ownerGate.ts";

const authenticatedOwnerId = "11111111-1111-4111-8111-111111111111";

test("legacy owner token configuration cannot disable the verified Supabase identity gate", () => {
  const config = getOwnerGateConfig();
  assert.equal(config.enforced, true);
  assert.equal(config.tokenConfigured, false);
});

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
