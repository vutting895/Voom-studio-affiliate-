import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import {
  loadTenantAffiliateState,
  saveTenantAffiliateState,
} from "../server/tenantAffiliatePersistence.ts";

const originalFetch = globalThis.fetch;
const originalUrl = process.env.SUPABASE_URL;
const originalKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const tenantA = "11111111-1111-4111-8111-111111111111";

afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalUrl === undefined) delete process.env.SUPABASE_URL;
  else process.env.SUPABASE_URL = originalUrl;
  if (originalKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  else process.env.SUPABASE_SERVICE_ROLE_KEY = originalKey;
});

function configure() {
  process.env.SUPABASE_URL = "https://affiliate-test.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-only-placeholder";
}

test("rejects non-UUID tenant identifiers before making a request", async () => {
  let calls = 0;
  globalThis.fetch = (async () => {
    calls += 1;
    return new Response("[]", { status: 200 });
  }) as typeof fetch;

  await assert.rejects(() => loadTenantAffiliateState("tenant-A"), /verified Supabase Auth tenant UUID/);
  assert.equal(calls, 0);
});

test("loads only the requested tenant and returns its revision", async () => {
  configure();
  globalThis.fetch = (async (input, init) => {
    assert.equal(init?.method, "GET");
    const url = new URL(String(input));
    assert.equal(url.pathname, "/rest/v1/affiliate_tenant_snapshots");
    assert.equal(url.searchParams.get("tenant_id"), "eq." + tenantA);
    assert.equal(url.searchParams.get("state_key"), "eq.core_entities");
    return new Response(JSON.stringify([{
      payload: { videoProjects: [], scheduledPosts: [], users: [] },
      revision: 4,
    }]), { status: 200 });
  }) as typeof fetch;

  const snapshot = await loadTenantAffiliateState(tenantA);
  assert.equal(snapshot?.revision, 4);
  assert.deepEqual(snapshot?.payload.videoProjects, []);
});

test("returns null when the requested tenant has no snapshot", async () => {
  configure();
  globalThis.fetch = (async () => new Response("[]", { status: 200 })) as typeof fetch;
  assert.equal(await loadTenantAffiliateState(tenantA), null);
});

test("writes through the atomic RPC with the caller's expected revision", async () => {
  configure();
  const state = { videoProjects: [{ id: "vp-a" }], scheduledPosts: [], users: [] };
  globalThis.fetch = (async (input, init) => {
    assert.equal(String(input), "https://affiliate-test.supabase.co/rest/v1/rpc/save_affiliate_tenant_snapshot");
    assert.equal(init?.method, "POST");
    const body = JSON.parse(String(init?.body));
    assert.equal(body.p_tenant_id, tenantA);
    assert.equal(body.p_expected_revision, 3);
    assert.equal(body.p_payload.videoProjects[0].id, "vp-a");
    return new Response("4", { status: 200 });
  }) as typeof fetch;

  assert.equal(await saveTenantAffiliateState(tenantA, state, 3), 4);
});

test("reports a stale concurrent write as a reloadable revision conflict", async () => {
  configure();
  globalThis.fetch = (async () =>
    new Response('{"message":"tenant snapshot revision conflict","code":"40001"}', { status: 409 })) as typeof fetch;

  await assert.rejects(
    () => saveTenantAffiliateState(tenantA, { videoProjects: [], scheduledPosts: [], users: [] }, 2),
    /revision conflict; reload before retrying/
  );
});

test("rejects invalid expected revisions", async () => {
  configure();
  await assert.rejects(
    () => saveTenantAffiliateState(tenantA, { videoProjects: [], scheduledPosts: [], users: [] }, -1),
    /non-negative expected snapshot revision/
  );
});


test("recognizes SQLSTATE 40001 from a non-409 response with a generic message", async () => {
  configure();
  globalThis.fetch = (async () =>
    new Response('{"message":"database operation failed","code":"40001"}', { status: 500 })) as typeof fetch;

  await assert.rejects(
    () => saveTenantAffiliateState(tenantA, { videoProjects: [], scheduledPosts: [], users: [] }, 2),
    /revision conflict; reload before retrying/
  );
});
