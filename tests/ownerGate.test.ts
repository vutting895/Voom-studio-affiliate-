import assert from "node:assert/strict";
import test from "node:test";
import type { Request } from "express";
import { verifyOwnerRequest } from "../server/ownerGate.ts";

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

test("legacy owner gate ignores client owner headers when verified tenant context exists", () => {
  const spoofedOwnerId = "22222222-2222-4222-8222-222222222222";
  const request = {
    tenantId: authenticatedOwnerId,
    headers: {
      "x-owner-id": spoofedOwnerId,
      "x-tenant-id": spoofedOwnerId,
      "x-owner-token": "attacker-controlled-token",
    },
  } as unknown as Request;

  const result = verifyOwnerRequest(request);
  assert.equal(result.authorized, true);
  assert.equal(result.ownerId, authenticatedOwnerId);
});

test("legacy owner gate rejects non-UUID tenant identities even with valid-looking owner headers", () => {
  for (const tenantId of ["usr_01", "not-a-uuid", "", "11111111-1111-1111-1111-111111111111"]) {
    const request = {
      tenantId,
      headers: { "x-owner-id": authenticatedOwnerId },
    } as unknown as Request;

    const result = verifyOwnerRequest(request);
    assert.equal(result.authorized, false, `tenant identity should be rejected: ${tenantId}`);
    assert.equal(result.ownerId, "");
  }
});
