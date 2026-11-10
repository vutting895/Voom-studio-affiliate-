import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { afterEach, test } from "node:test";
import {
  AFFILIATE_ENTITY_TABLES,
  checkAffiliatePersistence,
  getSupabaseStorageObjectUrl,
  isAffiliatePersistenceConfigured,
  loadAffiliateCoreState,
  resetAffiliatePersistenceStateForTests,
  sanitizeEntityRowForPersistence,
  saveAffiliateCoreState,
  upsertAffiliateEntityRow,
} from "../server/affiliatePersistence.ts";
import {
  createDemoSeedState,
  normalizeUnverifiedScheduledPost,
  resolveInitialAffiliateState,
} from "../server/demoSeedData.ts";

const originalFetch = globalThis.fetch;
const originalUrl = process.env.SUPABASE_URL;
const originalKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalUrl === undefined) delete process.env.SUPABASE_URL;
  else process.env.SUPABASE_URL = originalUrl;
  if (originalKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  else process.env.SUPABASE_SERVICE_ROLE_KEY = originalKey;
  resetAffiliatePersistenceStateForTests();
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

test("refuses non-HTTPS, credential-bearing, or malformed Supabase URLs before sending the service-role key", async () => {
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-only-placeholder";
  let calls = 0;
  globalThis.fetch = (async () => {
    calls += 1;
    return new Response("[]", { status: 200 });
  }) as typeof fetch;

  for (const url of [
    "http://affiliate-test.supabase.co",
    "https://user:password@affiliate-test.supabase.co",
    "not-a-url",
    "https://affiliate-test.supabase.co/unexpected-path",
    "https://affiliate-test.supabase.co?redirect=attacker",
  ]) {
    process.env.SUPABASE_URL = url;
    resetAffiliatePersistenceStateForTests();
    assert.equal(isAffiliatePersistenceConfigured(), false);
  }
  assert.equal(calls, 0);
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

test("health reports configured but unreachable when Supabase returns 503", async () => {
  configurePersistence();
  globalThis.fetch = (async () => new Response("Service Unavailable", { status: 503 })) as typeof fetch;

  assert.deepEqual(await checkAffiliatePersistence(), {
    configured: true,
    reachable: false,
    hasSnapshot: false,
  });
});

test("unauthorized Supabase credentials (HTTP 401) downgrade gracefully to local fallback without throwing", async () => {
  configurePersistence();
  let calls = 0;
  globalThis.fetch = (async () => {
    calls += 1;
    return new Response(JSON.stringify({ message: "Invalid API key" }), { status: 401 });
  }) as typeof fetch;

  const loaded = await loadAffiliateCoreState();
  assert.equal(loaded, null);
  assert.equal(calls, 1);
  assert.equal(isAffiliatePersistenceConfigured(), false);

  // Subsequent health checks or writes do not hit the unauthorized endpoint again
  assert.deepEqual(await checkAffiliatePersistence(), {
    configured: false,
    reachable: false,
    hasSnapshot: false,
  });
  await saveAffiliateCoreState({
    videoProjects: [{ id: "local-only" }],
    scheduledPosts: [],
    users: [],
  });
  assert.equal(calls, 1);
});

test("load reads the persisted core snapshot", async () => {
  configurePersistence();
  const expected = { videoProjects: [{ id: "vp-1" }], scheduledPosts: [], users: [] };
  globalThis.fetch = (async () =>
    new Response(JSON.stringify([{ payload: expected }]), { status: 200 })) as typeof fetch;

  assert.deepEqual(await loadAffiliateCoreState(), expected);
});

test("strict production snapshot loading throws on Supabase read failures instead of treating them as first boot", async () => {
  configurePersistence();
  globalThis.fetch = (async () => new Response("Service Unavailable", { status: 503 })) as typeof fetch;
  await assert.rejects(
    () => loadAffiliateCoreState({ throwOnRemoteFailure: true }),
    /Supabase state read failed \(HTTP 503\)/
  );
});

test("strict production snapshot loading throws on invalid Supabase credentials", async () => {
  configurePersistence();
  globalThis.fetch = (async () => new Response("Unauthorized", { status: 401 })) as typeof fetch;
  await assert.rejects(
    () => loadAffiliateCoreState({ throwOnRemoteFailure: true }),
    /Supabase state read unauthorized \(HTTP 401\)/
  );
  assert.equal(isAffiliatePersistenceConfigured(), false);
});


test("snapshot writes reject unauthorized Supabase responses instead of acknowledging unpersisted state", async () => {
  configurePersistence();
  let calls = 0;
  globalThis.fetch = (async () => {
    calls += 1;
    return new Response("Unauthorized", { status: 401 });
  }) as typeof fetch;

  await assert.rejects(
    () => saveAffiliateCoreState({ videoProjects: [{ id: "must-not-be-acknowledged" }], scheduledPosts: [], users: [] }),
    /Supabase state write unauthorized \(HTTP 401\)/
  );
  assert.equal(calls, 1);
  assert.equal(isAffiliatePersistenceConfigured(), false);
});

test("snapshot writes use compare-and-swap across instances and preserve invocation-time snapshots", async () => {
  configurePersistence();
  const calls: Array<{ url: string; method: string; body: any }> = [];
  let revision = "2026-11-09T00:00:00.000Z";
  globalThis.fetch = (async (input, init) => {
    const url = String(input);
    const method = String(init?.method || "GET");
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ url, method, body });

    if (method === "GET") {
      return new Response("[]", { status: 200 });
    }
    if (method === "POST") {
      revision = body[0].updated_at;
      return new Response(JSON.stringify([{ updated_at: revision }]), { status: 201 });
    }
    if (method === "PATCH") {
      revision = body.updated_at;
      return new Response(JSON.stringify([{ updated_at: revision }]), { status: 200 });
    }
    throw new Error("Unexpected persistence method: " + method);
  }) as typeof fetch;

  const first = await saveAffiliateCoreState({
    videoProjects: [{ id: "first" }],
    scheduledPosts: [],
    users: [],
  });
  const firstWrite = calls.find((call) => call.method === "POST");
  assert.ok(firstWrite);
  assert.equal(firstWrite.body[0].payload.videoProjects[0].id, "first");

  const second = await saveAffiliateCoreState({
    videoProjects: [{ id: "second" }],
    scheduledPosts: [],
    users: [],
  });
  const secondWrite = calls.find((call) => call.method === "PATCH");
  assert.ok(secondWrite);
  assert.match(secondWrite.url, /state_key=eq\.core_entities&updated_at=eq\./);
  assert.equal(secondWrite.body.payload.videoProjects[0].id, "second");
  assert.equal(calls.filter((call) => call.method === "GET").length, 1);

  const localStateFile = path.join(process.cwd(), "server", "data", "core_state.json");
  assert.equal(fs.existsSync(localStateFile), false);
});

test("snapshot compare-and-swap rejects a stale instance instead of overwriting a newer revision", async () => {
  configurePersistence();
  const observedRevision = "2026-11-09T00:00:00.000Z";
  let patchUrl = "";
  globalThis.fetch = (async (input, init) => {
    const method = String(init?.method || "GET");
    if (method === "GET") {
      return new Response(JSON.stringify([{
        payload: { videoProjects: [], scheduledPosts: [], users: [] },
        updated_at: observedRevision,
      }]), { status: 200 });
    }
    if (method === "PATCH") {
      patchUrl = String(input);
      // Zero rows means another instance won the compare-and-swap.
      return new Response("[]", { status: 200 });
    }
    throw new Error("Unexpected persistence method: " + method);
  }) as typeof fetch;

  await loadAffiliateCoreState({ throwOnRemoteFailure: true });
  await assert.rejects(
    () => saveAffiliateCoreState({
      videoProjects: [{ id: "stale-write-must-not-win" }],
      scheduledPosts: [],
      users: [],
    }),
    /Supabase snapshot write conflict/
  );
  assert.match(patchUrl, new RegExp("updated_at=eq\\." + encodeURIComponent(observedRevision)));
});

test("demo seed state enforces auto_post=false and isolates demo records from database boots", () => {
  const demo = createDemoSeedState();
  assert.ok(demo.videoProjects.length >= 3);
  for (const project of demo.videoProjects) {
    assert.equal(project.auto_post, false, `Demo project ${project.id} must have auto_post=false`);
  }
  assert.deepEqual(demo.scheduledPosts, []);

  // Database-backed first boot starts clean without demo seed leakage
  const cleanDbBoot = resolveInitialAffiliateState({
    nodeEnv: "production",
    persistenceConfigured: true,
    persistedState: null,
  });
  assert.equal(cleanDbBoot.source, "clean_database_init");
  assert.deepEqual(cleanDbBoot.videoProjects, []);
  assert.deepEqual(cleanDbBoot.scheduledPosts, []);
  assert.deepEqual(cleanDbBoot.users, []);

  // Persisted snapshot normalizes unverified posted statuses to needs_connection
  const persistedBoot = resolveInitialAffiliateState({
    nodeEnv: "production",
    persistenceConfigured: true,
    persistedState: {
      videoProjects: [{ id: "vp_real_1", product_link: "https://shopee.co.th/item", status: "ready", created_date: "", updated_date: "" }],
      scheduledPosts: [{
        id: "sp_unverified_1",
        project_id: "vp_real_1",
        platform: "tiktok",
        status: "posted",
        published_url: "https://fake.example/video/1",
        created_date: "",
        updated_date: "",
      }],
      users: [],
    },
  });
  assert.equal(persistedBoot.source, "persisted_snapshot");
  assert.equal(persistedBoot.scheduledPosts[0].status, "needs_connection");
  assert.equal(persistedBoot.scheduledPosts[0].published_url, undefined);

  // Production without persistence fails closed
  assert.throws(
    () =>
      resolveInitialAffiliateState({
        nodeEnv: "production",
        persistenceConfigured: false,
        persistedState: null,
      }),
    /Supabase persistence is required in production/
  );

  // Unverified post normalization strips published_url
  const normalized = normalizeUnverifiedScheduledPost({
    id: "sp_1",
    project_id: "vp_1",
    platform: "youtube",
    status: "posted",
    published_url: "https://youtube.com/shorts/fake",
    created_date: "2026-10-31T00:00:00Z",
    updated_date: "2026-10-31T00:00:00Z",
  });
  assert.equal(normalized.status, "needs_connection");
  assert.equal(normalized.published_url, undefined);
});

test("Dockerfile and ignore files enforce tsx runtime loader, build verification, and local state exclusion", () => {
  const dockerfile = fs.readFileSync(path.join(process.cwd(), "Dockerfile"), "utf-8");
  const dockerignore = fs.readFileSync(path.join(process.cwd(), ".dockerignore"), "utf-8");
  const gitignore = fs.readFileSync(path.join(process.cwd(), ".gitignore"), "utf-8");

  assert.match(dockerfile, /NODE_OPTIONS="--import tsx"/);
  assert.match(dockerfile, /npm run lint && npm run build/);
  assert.match(dockerfile, /HEALTHCHECK/);
  assert.match(dockerfile, /CMD \["npm", "run", "start"\]/);
  assert.match(dockerignore, /server\/data\/\*\.json/);
  assert.match(gitignore, /server\/data\/\*\.json/);
});

test("persistence permanently removes local JSON fallback and supports 10 entity-separated tables with owner_id and secret stripping", async () => {
  const persistenceSource = fs.readFileSync(
    path.join(process.cwd(), "server", "affiliatePersistence.ts"),
    "utf-8"
  );
  assert.equal(persistenceSource.includes("core_state.json"), false);
  assert.equal(persistenceSource.includes("writeLocalFallbackState"), false);
  assert.equal(persistenceSource.includes("readLocalFallbackState"), false);

  assert.deepEqual(AFFILIATE_ENTITY_TABLES, [
    "video_projects",
    "scheduled_posts",
    "affiliate_users",
    "marketplace_accounts",
    "social_accounts",
    "media_assets",
    "ai_jobs",
    "automation_rules",
    "audit_logs",
    "secret_connections",
  ]);

  const sanitizedSecret = sanitizeEntityRowForPersistence(
    "secret_connections",
    {
      id: "sec_1",
      provider: "shopee",
      secret_name: "SHOPEE_API_KEY",
      secret_value: "SUPER_SECRET_RAW_VALUE",
      access_token: "SHOULD_NOT_PERSIST",
    },
    "owner_tenant_a"
  );
  assert.equal(sanitizedSecret.owner_id, "owner_tenant_a");
  assert.equal("secret_value" in sanitizedSecret, false);
  assert.equal("access_token" in sanitizedSecret, false);

  const sanitizedProject = sanitizeEntityRowForPersistence(
    "video_projects",
    {
      id: "vp_1",
      product_name: "Serum",
      auto_post: true,
    },
    "owner_tenant_a"
  );
  assert.equal(sanitizedProject.owner_id, "owner_tenant_a");
  assert.equal(sanitizedProject.auto_post, false);

  configurePersistence();
  assert.equal(
    getSupabaseStorageObjectUrl("owner_tenant_a", "clip.mp4"),
    "https://affiliate-test.supabase.co/storage/v1/object/public/voom-media/owner_tenant_a/clip.mp4"
  );

  let requestedUrl = "";
  globalThis.fetch = (async (input) => {
    requestedUrl = String(input);
    return new Response(null, { status: 204 });
  }) as typeof fetch;

  const ok = await upsertAffiliateEntityRow(
    "marketplace_accounts",
    { id: "mkt_1", marketplace: "tiktok_shop", account_name: "Shop A" },
    "owner_tenant_a"
  );
  assert.equal(ok, true);
  assert.match(
    requestedUrl,
    /^https:\/\/affiliate-test\.supabase\.co\/rest\/v1\/marketplace_accounts\?on_conflict=id$/
  );
});

test("fly.toml and Frontend enforce safe start/release commands, zero fake ฿45,920 revenue, and disabled Auto-Pilot defaults", () => {
  const flyToml = fs.readFileSync(path.join(process.cwd(), "fly.toml"), "utf-8");
  assert.match(flyToml, /NODE_OPTIONS = "--import tsx"/);
  assert.match(flyToml, /app = "node --import tsx server\.ts"/);
  assert.match(flyToml, /release_command = 'node --import tsx scripts\/verifyReleaseRuntime\.ts'/);
  assert.equal(flyToml.includes("flyctl auth login"), false);

  const appTsx = fs.readFileSync(path.join(process.cwd(), "src", "App.tsx"), "utf-8");
  const landingTsx = fs.readFileSync(
    path.join(process.cwd(), "src", "components", "LandingShowcase.tsx"),
    "utf-8"
  );
  const autoPilotHubTsx = fs.readFileSync(
    path.join(process.cwd(), "src", "components", "AutoPilotHub.tsx"),
    "utf-8"
  );

  assert.equal(appTsx.includes("45,920"), false);
  assert.equal(landingTsx.includes("45,920"), false);
  assert.match(appTsx, /enabled:\s*false/);
  assert.match(autoPilotHubTsx, /useState\(false\)/);
});


