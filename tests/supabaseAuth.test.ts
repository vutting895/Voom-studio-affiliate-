import assert from "node:assert/strict";
import { test } from "node:test";
import { verifySupabaseAccessToken } from "../server/supabaseAuth.ts";

const userId = "11111111-1111-4111-8111-111111111111";

test("verifies bearer token against Supabase Auth /user", async () => {
  let calledUrl = "";
  let authorization = "";
  const user = await verifySupabaseAccessToken("valid-access-token", {
    supabaseUrl: "https://affiliate-test.supabase.co/",
    publicApiKey: "test-publishable-key",
    fetchImpl: (async (input, init) => {
      calledUrl = String(input);
      authorization = new Headers(init?.headers).get("Authorization") || "";
      return new Response(JSON.stringify({ id: userId, email: "owner@example.test" }), { status: 200 });
    }) as typeof fetch,
  });

  assert.equal(calledUrl, "https://affiliate-test.supabase.co/auth/v1/user");
  assert.equal(authorization, "Bearer valid-access-token");
  assert.deepEqual(user, { id: userId, email: "owner@example.test", is_anonymous: false });
});

test("rejects invalid or expired access tokens", async () => {
  const user = await verifySupabaseAccessToken("expired-token", {
    supabaseUrl: "https://affiliate-test.supabase.co",
    publicApiKey: "test-key",
    fetchImpl: (async () => new Response("{}", { status: 401 })) as typeof fetch,
  });
  assert.equal(user, null);
});

test("rejects anonymous users as workspace tenants", async () => {
  const user = await verifySupabaseAccessToken("anonymous-token", {
    supabaseUrl: "https://affiliate-test.supabase.co",
    publicApiKey: "test-key",
    fetchImpl: (async () => new Response(JSON.stringify({ id: userId, is_anonymous: true }), { status: 200 })) as typeof fetch,
  });
  assert.equal(user, null);
});

test("rejects malformed user IDs returned by Auth", async () => {
  const user = await verifySupabaseAccessToken("token", {
    supabaseUrl: "https://affiliate-test.supabase.co",
    publicApiKey: "test-key",
    fetchImpl: (async () => new Response(JSON.stringify({ id: "not-a-uuid" }), { status: 200 })) as typeof fetch,
  });
  assert.equal(user, null);
});

test("rejects malformed bearer token input before network access", async () => {
  let calls = 0;
  const user = await verifySupabaseAccessToken("bad token", {
    supabaseUrl: "https://affiliate-test.supabase.co",
    publicApiKey: "test-key",
    fetchImpl: (async () => {
      calls += 1;
      return new Response("{}", { status: 200 });
    }) as typeof fetch,
  });
  assert.equal(user, null);
  assert.equal(calls, 0);
});

test("fails closed when Auth verification configuration is missing", async () => {
  await assert.rejects(
    () => verifySupabaseAccessToken("token", { supabaseUrl: "", publicApiKey: "" }),
    /Supabase Auth verification is not configured/
  );
});
