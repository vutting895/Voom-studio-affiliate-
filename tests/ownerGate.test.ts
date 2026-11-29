import assert from "node:assert/strict";
import test from "node:test";
import type { Request } from "express";
import { getOwnerGateConfig, verifyOwnerRequest } from "../server/ownerGate.ts";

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


test("owner gate readiness reflects SUPABASE_OWNER_USER_ID, not an unused legacy API token", () => {
  const previousOwner = process.env.SUPABASE_OWNER_USER_ID;
  const previousLegacyToken = process.env.VOOM_OWNER_API_TOKEN;
  try {
    delete process.env.SUPABASE_OWNER_USER_ID;
    process.env.VOOM_OWNER_API_TOKEN = "configured-but-not-used";
    assert.equal(getOwnerGateConfig().enforced, false);
    process.env.SUPABASE_OWNER_USER_ID = authenticatedOwnerId;
    assert.equal(getOwnerGateConfig().enforced, true);
    assert.equal(getOwnerGateConfig().ownerIdConfigured, true);
  } finally {
    if (previousOwner === undefined) delete process.env.SUPABASE_OWNER_USER_ID;
    else process.env.SUPABASE_OWNER_USER_ID = previousOwner;
    if (previousLegacyToken === undefined) delete process.env.VOOM_OWNER_API_TOKEN;
    else process.env.VOOM_OWNER_API_TOKEN = previousLegacyToken;
  }
});
