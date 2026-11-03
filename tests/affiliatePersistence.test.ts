import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import {
  checkAffiliatePersistence,
  isAffiliatePersistenceConfigured,
  loadAffiliateCoreState,
  saveAffiliateCoreState,
} from "../server/affiliatePersistence.ts";

const originalFetch = globalThis.fetch;
const originalUrl = process.env.SUPABASE_URL;
const originalKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const originalNodeEnv = process.env.NODE_ENV;

afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalUrl === undefined) delete process.env.SUPABASE_URL;
  else process.env.SUPABASE_URL = originalUrl;
  if (originalKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  else process.env.SUPABASE_SERVICE_ROLE_KEY = originalKey;
  if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = originalNodeEnv;
});

function configurePersistence() {
  process.env.SUPABASE_URL = "https://affiliate-test.supabase.co/";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-only-placeholder";
}

test("persistence is not configured when the URL is missing, even if a key exists", () => {
  delete process.env.SUPABASE_URL;
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-only-placeholder";
  assert.equal(isAffiliatePersistenceConfigured(), false);
});

test("health reports an unconfigured local-memory state without making a request", async () => {
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  let calls = 0;
  globalThis.fetch = (async () => {
    calls += 1;
    return new Response("[]", { status: 200 });
  }) as typeof fetch;

  assert.deepEqual(await checkAffiliatePersistence(), {
    configured: false,
    reachable: false,
    hasSnapshot: false,
  });
  assert.equal(calls, 0);
});

test("health checks Supabase reachability and whether a snapshot exists", async () => {
  configurePersistence();
  globalThis.fetch = (async (input) => {
    assert.match(String(input), /^https:\/\/affiliate-test\.supabase\.co\/rest\/v1\/affiliate_state_snapshots/);
    return new Response(JSON.stringify([{ payload: {} }]), { status: 200 });
  }) as typeof fetch;

  assert.deepEqual(await checkAffiliatePersistence(), {
    configured: true,
    reachable: true,
    hasSnapshot: true,
  });
});

test("load reads the persisted core snapshot", async () => {
  configurePersistence();
  const expected = { videoProjects: [{ id: "vp-1" }], scheduledPosts: [], users: [] };
  globalThis.fetch = (async () =>
    new Response(JSON.stringify([{ payload: expected }]), { status: 200 })) as typeof fetch;

  assert.deepEqual(await loadAffiliateCoreState(), expected);
});

test("production reads and writes fail closed without durable configuration", async () => {
  process.env.NODE_ENV = "production";
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  let calls = 0;
  globalThis.fetch = (async () => { calls += 1; return new Response("[]", { status: 200 }); }) as typeof fetch;
  await assert.rejects(loadAffiliateCoreState(), /Durable Supabase persistence is required in production/);
  await assert.rejects(saveAffiliateCoreState({ videoProjects: [], scheduledPosts: [], users: [] }), /Durable Supabase persistence is required in production/);
  assert.equal(calls, 0);
});

test("production database read failures are fatal instead of treated as an empty first boot", async () => {
  process.env.NODE_ENV = "production";
  configurePersistence();
  globalThis.fetch = (async () => new Response("unavailable", { status: 503 })) as typeof fetch;
  await assert.rejects(loadAffiliateCoreState(), /Supabase state read failed \(HTTP 503\)/);
});

test("snapshot writes are serialized and preserve invocation-time snapshots", async () => {
  configurePersistence();
  const calls: Array<{ body: any; release: () => void }> = [];
  globalThis.fetch = ((input, init) =>
    new Promise<Response>((resolve) => {
      const body = JSON.parse(String(init?.body));
      calls.push({
        body,
        release: () => resolve(new Response(null, { status: 204 })),
      });
    })) as typeof fetch;

  const first = saveAffiliateCoreState({
    videoProjects: [{ id: "first" }],
    scheduledPosts: [],
    users: [],
  });
  const second = saveAffiliateCoreState({
    videoProjects: [{ id: "second" }],
    scheduledPosts: [],
    users: [],
  });

  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(calls.length, 1);
  assert.equal(calls[0].body[0].payload.videoProjects[0].id, "first");
  calls[0].release();

  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(calls.length, 2);
  assert.equal(calls[1].body[0].payload.videoProjects[0].id, "second");
  calls[1].release();

  await Promise.all([first, second]);
});
