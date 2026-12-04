import assert from "node:assert/strict";
import { test } from "node:test";
import { createZernioReadOnlyAdapter } from "../server/zernioReadOnlyAdapter.ts";

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function account(id: string) {
  return { _id: id, platform: "tiktok", username: id };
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
        return jsonResponse({ accounts: [account("acct-1")] });
      }
      return jsonResponse({ posts: [{ _id: "post-1", status: "published" }] });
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

test("posts pass account, platform, cursor, limit and summary filters without changing the opaque cursor", async () => {
  const requests: URL[] = [];
  const adapter = createZernioReadOnlyAdapter({
    apiKey: "sk_test",
    profileId: "profile-123",
    fetchImpl: async (input) => {
      const url = new URL(String(input));
      requests.push(url);
      if (url.pathname.endsWith("/accounts")) return jsonResponse({ accounts: [account("acct-1")] });
      return jsonResponse({
        posts: [{ _id: "post-1", status: "published" }],
        pagination: { limit: 25, nextCursor: null },
      });
    },
  });

  const opaqueCursor = "opaque.cursor/+==";
  const result = await adapter.listPosts({
    accountId: "acct-1",
    platform: "tiktok",
    cursor: opaqueCursor,
    limit: 25,
    view: "summary",
  });
  assert.equal(result.ok, true);
  assert.equal(requests.length, 2);
  const postsUrl = requests[1];
  assert.equal(postsUrl.searchParams.get("profileId"), "profile-123");
  assert.equal(postsUrl.searchParams.get("accountId"), "acct-1");
  assert.equal(postsUrl.searchParams.get("platform"), "tiktok");
  assert.equal(postsUrl.searchParams.get("cursor"), opaqueCursor);
  assert.equal(postsUrl.searchParams.get("limit"), "25");
  assert.equal(postsUrl.searchParams.get("view"), "summary");
  if (result.ok) assert.equal(result.pagination?.nextCursor, null);
});


test("account list platform filter is allow-listed and passed with stable profile scope", async () => {
  let request: URL | undefined;
  const adapter = createZernioReadOnlyAdapter({
    apiKey: "sk_test",
    profileId: "profile-123",
    fetchImpl: async (input) => {
      request = new URL(String(input));
      return jsonResponse({ accounts: [account("acct-1")] });
    },
  });
  const result = await adapter.listAccounts({ platform: "instagram", limit: 20 });
  assert.equal(result.ok, true);
  assert.equal(request?.searchParams.get("profileId"), "profile-123");
  assert.equal(request?.searchParams.get("platform"), "instagram");
  assert.equal(request?.searchParams.get("limit"), "20");
});

test("account cursor traversal collects every page and preserves profile scope", async () => {
  const requests: URL[] = [];
  const adapter = createZernioReadOnlyAdapter({
    apiKey: "sk_test",
    profileId: "profile-123",
    fetchImpl: async (input) => {
      const url = new URL(String(input));
      requests.push(url);
      if (url.searchParams.get("cursor") === "next-page-token") {
        return jsonResponse({ accounts: [account("acct-2")] });
      }
      return jsonResponse({
        accounts: [account("acct-1")],
        pagination: { limit: 500, nextCursor: "next-page-token" },
      });
    },
  });

  const result = await adapter.listAllAccounts();
  assert.equal(result.ok, true);
  if (result.ok) assert.deepEqual(result.data.map((item) => item.id), ["acct-1", "acct-2"]);
  assert.equal(requests.length, 2);
  assert.equal(requests[0].searchParams.get("limit"), "500");
  assert.equal(requests[1].searchParams.get("cursor"), "next-page-token");
  for (const request of requests) assert.equal(request.searchParams.get("profileId"), "profile-123");
});

test("account membership checks include accounts on later cursor pages", async () => {
  const requests: URL[] = [];
  const adapter = createZernioReadOnlyAdapter({
    apiKey: "sk_test",
    profileId: "profile-123",
    fetchImpl: async (input) => {
      const url = new URL(String(input));
      requests.push(url);
      if (url.pathname.endsWith("/accounts")) {
        return url.searchParams.get("cursor")
          ? jsonResponse({ accounts: [account("acct-later")] })
          : jsonResponse({ accounts: [account("acct-first")], pagination: { nextCursor: "page-2" } });
      }
      return jsonResponse({ posts: [{ _id: "post-1" }] });
    },
  });

  const result = await adapter.listPosts({ accountId: "acct-later" });
  assert.equal(result.ok, true);
  assert.equal(requests.length, 3);
  assert.equal(requests[2].pathname, "/api/v1/posts");
});

test("account pagination rejects duplicate IDs, repeated cursors and page-budget exhaustion", async () => {
  const duplicateAdapter = createZernioReadOnlyAdapter({
    apiKey: "sk_test",
    profileId: "profile-123",
    fetchImpl: async (input) => new URL(String(input)).searchParams.get("cursor")
      ? jsonResponse({ accounts: [account("acct-1")] })
      : jsonResponse({ accounts: [account("acct-1")], pagination: { nextCursor: "page-2" } }),
  });
  const duplicate = await duplicateAdapter.listAllAccounts();
  assert.equal(duplicate.ok, false);
  if (!duplicate.ok) assert.equal(duplicate.code, "INVALID_RESPONSE");

  const repeatedCursorAdapter = createZernioReadOnlyAdapter({
    apiKey: "sk_test",
    profileId: "profile-123",
    fetchImpl: async () => jsonResponse({ accounts: [], pagination: { nextCursor: "same-cursor" } }),
  });
  const repeated = await repeatedCursorAdapter.listAllAccounts();
  assert.equal(repeated.ok, false);
  if (!repeated.ok) assert.match(repeated.message, /page budget|repeated a cursor/);

  const budgetAdapter = createZernioReadOnlyAdapter({
    apiKey: "sk_test",
    profileId: "profile-123",
    fetchImpl: async () => jsonResponse({ accounts: [], pagination: { nextCursor: "next" } }),
  });
  const budget = await budgetAdapter.listAllAccounts({ maxPages: 1 });
  assert.equal(budget.ok, false);
  if (!budget.ok) assert.match(budget.message, /page budget/);
});

test("malformed pagination and missing post IDs fail closed", async () => {
  const malformedPagination = createZernioReadOnlyAdapter({
    apiKey: "sk_test",
    profileId: "profile-123",
    fetchImpl: async () => jsonResponse({ accounts: [account("acct-1")], pagination: { nextCursor: 42 } }),
  });
  const badPage = await malformedPagination.listAccounts();
  assert.equal(badPage.ok, false);
  if (!badPage.ok) assert.equal(badPage.code, "INVALID_RESPONSE");

  const missingPostId = createZernioReadOnlyAdapter({
    apiKey: "sk_test",
    profileId: "profile-123",
    fetchImpl: async () => jsonResponse({ posts: [{ status: "published" }] }),
  });
  const badPost = await missingPostId.listPosts();
  assert.equal(badPost.ok, false);
  if (!badPost.ok) assert.equal(badPost.code, "INVALID_RESPONSE");
});

test("account health rejects an account outside the configured profile before requesting it", async () => {
  let calls = 0;
  const adapter = createZernioReadOnlyAdapter({
    apiKey: "sk_test",
    profileId: "profile-123",
    fetchImpl: async () => {
      calls += 1;
      return jsonResponse({ accounts: [account("owned-account")] });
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
        return jsonResponse({ accounts: [account("acct-1")] });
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

test("invalid query filters and pagination limits are rejected before network access", async () => {
  let calls = 0;
  const adapter = createZernioReadOnlyAdapter({
    apiKey: "sk_test",
    profileId: "profile-123",
    fetchImpl: async () => {
      calls += 1;
      return jsonResponse({ posts: [] });
    },
  });
  assert.equal((await adapter.listPosts({ platform: "threads" as never })).ok, false);
  assert.equal((await adapter.listAccounts({ platform: "threads" as never })).ok, false);
  assert.equal((await adapter.listPosts({ limit: 501 })).ok, false);
  assert.equal((await adapter.listPosts({ view: "full" as never })).ok, false);
  assert.equal(calls, 0);
});
