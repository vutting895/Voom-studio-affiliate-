import assert from "node:assert/strict";
import { test } from "node:test";
import { createZernioReadOnlyAdapter } from "../server/zernioReadOnlyAdapter.ts";

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });
}

test("adapter fails closed when server credentials or profile scope are missing", async () => {
  let calls = 0;
  const adapter = createZernioReadOnlyAdapter({
    apiKey: "sk_test",
    profileId: "",
    fetchImpl: async () => {
      calls += 1;
      return jsonResponse({});
    },
  });
  const result = await adapter.listAccounts();
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "NOT_CONFIGURED");
  assert.equal(calls, 0);
});

test("account and post reads are GET-only and always scoped to the configured profile", async () => {
  const requests: Array<{ url: URL; method?: string; authorization?: string }> = [];
  const adapter = createZernioReadOnlyAdapter({
    apiKey: "sk_test_secret",
    profileId: "profile-123",
    fetchImpl: async (input, init) => {
      requests.push({
        url: new URL(String(input)),
        method: init?.method,
        authorization: new Headers(init?.headers).get("authorization") ?? undefined,
      });
      if (new URL(String(input)).pathname.endsWith("/accounts")) {
        return jsonResponse({ accounts: [{ _id: "acct-1", platform: "tiktok", username: "creator" }] });
      }
      return jsonResponse({ posts: [{ id: "post-1", status: "published" }] });
    },
  });

  const accounts = await adapter.listAccounts();
  const posts = await adapter.listPosts();
  assert.equal(accounts.ok, true);
  assert.equal(posts.ok, true);
  assert.equal(requests.length, 2);
  for (const request of requests) {
    assert.equal(request.method, "GET");
    assert.equal(request.url.origin, "https://zernio.com");
    assert.equal(request.url.searchParams.get("profileId"), "profile-123");
    assert.equal(request.authorization, "Bearer sk_test_secret");
  }
  assert.equal("publishPost" in adapter, false);
  assert.equal("schedulePost" in adapter, false);
});

test("account health rejects an account outside the configured profile before requesting it", async () => {
  let calls = 0;
  const adapter = createZernioReadOnlyAdapter({
    apiKey: "sk_test",
    profileId: "profile-123",
    fetchImpl: async () => {
      calls += 1;
      return jsonResponse({ accounts: [{ _id: "owned-account", platform: "tiktok" }] });
    },
  });

  const result = await adapter.getAccountHealth("foreign-account");
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "FORBIDDEN");
  assert.equal(calls, 1);
});

test("analytics validates dates and checks account membership before querying", async () => {
  const requests: URL[] = [];
  const adapter = createZernioReadOnlyAdapter({
    apiKey: "sk_test",
    profileId: "profile-123",
    fetchImpl: async (input) => {
      const url = new URL(String(input));
      requests.push(url);
      if (url.pathname.endsWith("/accounts")) {
        return jsonResponse({ accounts: [{ _id: "acct-1", platform: "tiktok" }] });
      }
      return jsonResponse({ data: [] });
    },
  });

  const invalidRanges = [
    { fromDate: "2026-12-31", toDate: "2026-01-01" },
    { fromDate: "2026-02-30", toDate: "2026-03-01" },
    { fromDate: "2026-13-01", toDate: "2026-13-02" },
  ];
  for (const range of invalidRanges) {
    const invalid = await adapter.getAnalytics(range);
    assert.equal(invalid.ok, false);
  }
  assert.equal(requests.length, 0);

  const valid = await adapter.getAnalytics(
    { fromDate: "2026-12-01", toDate: "2026-12-05" },
    "acct-1",
    "tiktok",
  );
  assert.equal(valid.ok, true);
  assert.equal(requests.length, 2);
  assert.equal(requests[1].pathname, "/api/v1/analytics");
  assert.equal(requests[1].searchParams.get("profileId"), "profile-123");
  assert.equal(requests[1].searchParams.get("accountId"), "acct-1");
  assert.equal(requests[1].searchParams.get("platform"), "tiktok");
});

test("provider errors do not expose response bodies or credentials", async () => {
  const adapter = createZernioReadOnlyAdapter({
    apiKey: "sk_do_not_leak",
    profileId: "profile-123",
    fetchImpl: async () => jsonResponse({ error: "invalid token sk_do_not_leak" }, 403),
  });
  const result = await adapter.listAccounts();
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.code, "FORBIDDEN");
    assert.equal(result.message.includes("sk_do_not_leak"), false);
    assert.equal(result.message.includes("invalid token"), false);
  }
});

test("malformed account and post records fail closed instead of appearing as empty data", async () => {
  const accountAdapter = createZernioReadOnlyAdapter({
    apiKey: "sk_test",
    profileId: "profile-123",
    fetchImpl: async () => jsonResponse({ accounts: [{ username: "missing-id" }] }),
  });
  const accounts = await accountAdapter.listAccounts();
  assert.equal(accounts.ok, false);
  if (!accounts.ok) assert.equal(accounts.code, "INVALID_RESPONSE");

  const postAdapter = createZernioReadOnlyAdapter({
    apiKey: "sk_test",
    profileId: "profile-123",
    fetchImpl: async () => jsonResponse({ posts: [null] }),
  });
  const posts = await postAdapter.listPosts();
  assert.equal(posts.ok, false);
  if (!posts.ok) assert.equal(posts.code, "INVALID_RESPONSE");
});
