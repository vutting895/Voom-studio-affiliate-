import assert from "node:assert/strict";
import test from "node:test";
import { requireSupabaseAuth } from "../server/supabaseAuth.ts";
import { verifyOwnerRequest } from "../server/ownerGate.ts";

const verifiedUserId = "11111111-1111-4111-8111-111111111111";
const spoofedUserId = "22222222-2222-4222-8222-222222222222";

function makeRequest(authorization: string) {
  const headers: Record<string, string> = {
    authorization,
    "x-owner-id": spoofedUserId,
    "x-tenant-id": spoofedUserId,
    "x-owner-token": "attacker-controlled-token",
  };

  return {
    method: "POST",
    path: "/api/entities",
    headers,
    header(name: string) {
      return headers[name.toLowerCase()];
    },
  } as any;
}

function makeResponse() {
  const response: any = {
    statusCode: 200,
    body: undefined,
    status(code: number) {
      response.statusCode = code;
      return response;
    },
    json(body: unknown) {
      response.body = body;
      return response;
    },
  };
  return response;
}

test("Supabase verification composes with Owner Gate and ignores spoofed tenant headers", async () => {
  const request = makeRequest("Bearer verified-access-token");
  const response = makeResponse();
  let nextCalled = false;
  let ownerGateResult: ReturnType<typeof verifyOwnerRequest> | undefined;

  const middleware = requireSupabaseAuth({
    supabaseUrl: "https://project.example.supabase.co",
    publicApiKey: "public-test-key",
    fetchImpl: async (input, init) => {
      assert.equal(String(input), "https://project.example.supabase.co/auth/v1/user");
      assert.equal(init?.method, "GET");
      assert.equal(new Headers(init?.headers).get("authorization"), "Bearer verified-access-token");
      return new Response(
        JSON.stringify({ id: verifiedUserId, email: "owner@example.test", is_anonymous: false }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    },
  });

  await middleware(request, response, () => {
    nextCalled = true;
    ownerGateResult = verifyOwnerRequest(request);
  });

  assert.equal(nextCalled, true);
  assert.equal(request.tenantId, verifiedUserId);
  assert.equal(request.authUser.id, verifiedUserId);
  assert.equal(ownerGateResult?.authorized, true);
  assert.equal(ownerGateResult?.ownerId, verifiedUserId);
  assert.notEqual(ownerGateResult?.ownerId, spoofedUserId);
});

test("invalid Supabase access token never reaches Owner Gate as an authenticated tenant", async () => {
  const request = makeRequest("Bearer invalid-access-token");
  const response = makeResponse();
  let nextCalled = false;

  const middleware = requireSupabaseAuth({
    supabaseUrl: "https://project.example.supabase.co",
    publicApiKey: "public-test-key",
    fetchImpl: async () => new Response("{}", { status: 401 }),
  });

  await middleware(request, response, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(response.statusCode, 401);
  assert.equal(response.body?.code, "AUTH_INVALID");
  assert.equal(request.tenantId, undefined);
  assert.equal(verifyOwnerRequest(request).authorized, false);
});
