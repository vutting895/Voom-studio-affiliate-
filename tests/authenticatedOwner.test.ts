import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveAuthenticatedOwnerId } from "../server/authenticatedOwner.ts";

const verifiedOwner = "11111111-1111-4111-8111-111111111111";
const attackerOwner = "22222222-2222-4222-8222-222222222222";

test("uses only the tenant ID assigned by Supabase Auth", () => {
  const req = {
    tenantId: verifiedOwner,
    headers: { "x-owner-id": attackerOwner },
    query: { tenant_id: attackerOwner },
    body: { owner_id: attackerOwner },
  } as any;

  assert.equal(resolveAuthenticatedOwnerId(req), verifiedOwner);
});

test("rejects requests without a verified Supabase tenant context", () => {
  for (const req of [
    { headers: { "x-owner-id": verifiedOwner } },
    { tenantId: "usr_01", headers: { "x-owner-id": verifiedOwner } },
    { tenantId: "", headers: { "x-owner-id": verifiedOwner } },
  ]) {
    assert.throws(
      () => resolveAuthenticatedOwnerId(req as any),
      /Verified Supabase tenant context is required/
    );
  }
});

test("normalizes the verified UUID and ignores spoofed owner headers", () => {
  const req = {
    tenantId: verifiedOwner.toUpperCase(),
    headers: { "x-owner-id": attackerOwner },
  } as any;
  assert.equal(resolveAuthenticatedOwnerId(req), verifiedOwner);
});
