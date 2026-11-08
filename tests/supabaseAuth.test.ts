import assert from "node:assert/strict";
import { test } from "node:test";
import { requireSupabaseAuth, verifySupabaseAccessToken } from "../server/supabaseAuth.ts";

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

test("requires HTTPS Supabase Auth origin and rejects embedded credentials before network access", async () => {
  let calls = 0;
  for (const supabaseUrl of [
    "http://affiliate-test.supabase.co",
    "https://user:password@affiliate-test.supabase.co",
    "not-a-url",
  ]) {
    await assert.rejects(
      () => verifySupabaseAccessToken("valid-token", {
        supabaseUrl,
        publicApiKey: "test-key",
        fetchImpl: (async () => {
          calls += 1;
          return Response.json({ id: userId });
        }) as typeof fetch,
      }),
      /Supabase Auth verification is not configured/
    );
  }
  assert.equal(calls, 0);
});

test("rejects Supabase Auth redirects without following them", async () => {
  let calls = 0;
  await assert.rejects(
    () => verifySupabaseAccessToken("valid-token", {
      supabaseUrl: "https://affiliate-test.supabase.co",
      publicApiKey: "test-key",
      fetchImpl: (async (_input, init) => {
        calls += 1;
        assert.equal(init?.redirect, "manual");
        return new Response(null, { status: 302, headers: { Location: "https://attacker.example/collect" } });
      }) as typeof fetch,
    }),
    /redirect rejected/
  );
  assert.equal(calls, 1);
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


test("middleware derives tenantId only from the Auth-verified user", async () => {
  const req: any = {
    header: (name: string) => name.toLowerCase() === "authorization" ? "Bearer signed-token" : undefined,
    body: { tenantId: "99999999-9999-4999-8999-999999999999" },
    query: { tenant_id: "88888888-8888-4888-8888-888888888888" },
  };
  let statusCode = 0;
  let responseBody: unknown;
  const res: any = {
    status(code: number) { statusCode = code; return this; },
    json(body: unknown) { responseBody = body; return this; },
  };
  let nextCalled = false;
  const middleware = requireSupabaseAuth({
    supabaseUrl: "https://affiliate-test.supabase.co",
    publicApiKey: "test-key",
    fetchImpl: (async () => new Response(JSON.stringify({ id: userId }), { status: 200 })) as typeof fetch,
  });

  await middleware(req, res, (() => { nextCalled = true; }) as any);
  assert.equal(nextCalled, true);
  assert.equal(statusCode, 0);
  assert.equal(req.tenantId, userId);
  assert.equal(req.authUser.id, userId);
});

test("middleware rejects requests without a bearer token", async () => {
  const req: any = { header: () => undefined };
  let statusCode = 0;
  let responseBody: any;
  const res: any = {
    status(code: number) { statusCode = code; return this; },
    json(body: unknown) { responseBody = body; return this; },
  };
  let nextCalled = false;
  const middleware = requireSupabaseAuth();

  await middleware(req, res, (() => { nextCalled = true; }) as any);
  assert.equal(statusCode, 401);
  assert.equal(responseBody.code, "AUTH_REQUIRED");
  assert.equal(nextCalled, false);
});


test("aborts stalled Supabase Auth verification at the configured deadline", async () => {
  let receivedSignal: AbortSignal | undefined;
  await assert.rejects(
    () => verifySupabaseAccessToken("slow-token", {
      supabaseUrl: "https://affiliate-test.supabase.co",
      publicApiKey: "test-key",
      timeoutMs: 5,
      fetchImpl: ((_input, init) => new Promise<Response>((_resolve, reject) => {
        receivedSignal = init?.signal as AbortSignal;
        receivedSignal.addEventListener("abort", () => reject(new Error("request aborted")), { once: true });
      })) as typeof fetch,
    }),
    /request aborted/
  );
  assert.equal(receivedSignal?.aborted, true);
});

test("returns 503 when Supabase Auth verification exceeds its deadline", async () => {
  const req: any = {
    header: (name: string) => name.toLowerCase() === "authorization" ? "Bearer slow-token" : undefined,
  };
  let statusCode = 0;
  let responseBody: any;
  const res: any = {
    status(code: number) { statusCode = code; return this; },
    json(body: unknown) { responseBody = body; return this; },
  };
  let nextCalled = false;
  const middleware = requireSupabaseAuth({
    supabaseUrl: "https://affiliate-test.supabase.co",
    publicApiKey: "test-key",
    timeoutMs: 5,
    fetchImpl: ((_input, init) => new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal as AbortSignal;
      signal.addEventListener("abort", () => reject(new Error("request aborted")), { once: true });
    })) as typeof fetch,
  });

  await middleware(req, res, (() => { nextCalled = true; }) as any);
  assert.equal(statusCode, 503);
  assert.equal(responseBody.code, "AUTH_UNAVAILABLE");
  assert.equal(nextCalled, false);
});


test("keeps the Auth deadline active while reading the response body", async () => {
  let receivedSignal: AbortSignal | undefined;
  await assert.rejects(
    () => verifySupabaseAccessToken("slow-body-token", {
      supabaseUrl: "https://affiliate-test.supabase.co",
      publicApiKey: "test-key",
      timeoutMs: 5,
      fetchImpl: (async (_input, init) => {
        receivedSignal = init?.signal as AbortSignal;
        const body = new ReadableStream<Uint8Array>({
          start(controller) {
            receivedSignal?.addEventListener("abort", () => controller.error(new Error("body aborted")), { once: true });
          },
        });
        return new Response(body, { status: 200 });
      }) as typeof fetch,
    }),
    /body aborted/
  );
  assert.equal(receivedSignal?.aborted, true);
});
