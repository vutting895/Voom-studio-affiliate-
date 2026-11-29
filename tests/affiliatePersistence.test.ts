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

const TEST_OWNER_ID = "11111111-1111-4111-8111-111111111111";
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

  const loaded = await loadAffiliateCoreState(TEST_OWNER_ID);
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
  }, TEST_OWNER_ID);
  assert.equal(calls, 1);
});

test("load reads the persisted core snapshot", async () => {
  configurePersistence();
  const expected = { owner_id: TEST_OWNER_ID, videoProjects: [{ id: "vp-1", owner_id: TEST_OWNER_ID }], scheduledPosts: [], users: [] };
  globalThis.fetch = (async () =>
    new Response(JSON.stringify([{ payload: expected }]), { status: 200 })) as typeof fetch;

  assert.deepEqual(await loadAffiliateCoreState(TEST_OWNER_ID), expected);
});

test("snapshot writes are serialized, preserve invocation-time snapshots, and never pollute disk in test mode", async () => {
  configurePersistence();
  const calls: Array<{ body: any; release: () => void }> = [];
  let existingPayload: any = null;
  globalThis.fetch = ((input, init) => {
    if (init?.method === "GET") {
      return Promise.resolve(new Response(JSON.stringify(existingPayload ? [{ payload: existingPayload }] : []), { status: 200 }));
    }
    return new Promise<Response>((resolve) => {
      const body = JSON.parse(String(init?.body));
      existingPayload = body[0].payload;
      calls.push({
        body,
        release: () => resolve(new Response(null, { status: 204 })),
      });
    });
  }) as typeof fetch;

  const first = saveAffiliateCoreState({
    videoProjects: [{ id: "first" }],
    scheduledPosts: [],
    users: [],
  }, TEST_OWNER_ID);
  const second = saveAffiliateCoreState({
    videoProjects: [{ id: "second" }],
    scheduledPosts: [],
    users: [],
  }, TEST_OWNER_ID);

  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(calls.length, 1);
  assert.equal(calls[0].body[0].state_key, "core_entities");
  assert.equal(calls[0].body[0].payload.owner_id, TEST_OWNER_ID);
  assert.equal(calls[0].body[0].payload.videoProjects[0].id, "first");
  assert.equal(calls[0].body[0].payload.videoProjects[0].owner_id, TEST_OWNER_ID);
  assert.equal(calls[0].body[0].payload.videoProjects[0].created_by_id, TEST_OWNER_ID);
  calls[0].release();

  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(calls.length, 2);
  assert.equal(calls[1].body[0].payload.owner_id, TEST_OWNER_ID);
  assert.equal(calls[1].body[0].payload.videoProjects[0].id, "second");
  calls[1].release();

  await Promise.all([first, second]);

  const localStateFile = path.join(process.cwd(), "server", "data", "core_state.json");
  assert.equal(fs.existsSync(localStateFile), false);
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
    "11111111-1111-4111-8111-111111111111"
  );
  assert.equal(sanitizedSecret.owner_id, "11111111-1111-4111-8111-111111111111");
  assert.equal("secret_value" in sanitizedSecret, false);
  assert.equal("access_token" in sanitizedSecret, false);

  const spoofedOwner = sanitizeEntityRowForPersistence(
    "media_assets",
    { id: "asset_spoof", owner_id: "22222222-2222-4222-8222-222222222222", created_by_id: "22222222-2222-4222-8222-222222222222" },
    "11111111-1111-4111-8111-111111111111"
  );
  assert.equal(spoofedOwner.owner_id, "11111111-1111-4111-8111-111111111111");
  assert.equal(spoofedOwner.created_by_id, "11111111-1111-4111-8111-111111111111");
  assert.throws(
    () => sanitizeEntityRowForPersistence("media_assets", { id: "missing-owner" }, "usr_01"),
    /verified UUID ownerId is required/i
  );

  const sanitizedProject = sanitizeEntityRowForPersistence(
    "video_projects",
    {
      id: "vp_1",
      product_name: "Serum",
      auto_post: true,
    },
    "11111111-1111-4111-8111-111111111111"
  );
  assert.equal(sanitizedProject.owner_id, "11111111-1111-4111-8111-111111111111");
  assert.equal(sanitizedProject.auto_post, false);
  assert.throws(() => getSupabaseStorageObjectUrl("usr_01", "clip.mp4"), /verified UUID ownerId is required/i);

  configurePersistence();
  assert.equal(
    getSupabaseStorageObjectUrl("11111111-1111-4111-8111-111111111111", "clip.mp4"),
    "https://affiliate-test.supabase.co/storage/v1/object/public/voom-media/11111111-1111-4111-8111-111111111111/clip.mp4"
  );

  let requestedUrl = "";
  globalThis.fetch = (async (input) => {
    requestedUrl = String(input);
    return new Response(null, { status: 204 });
  }) as typeof fetch;

  const ok = await upsertAffiliateEntityRow(
    "marketplace_accounts",
    { id: "mkt_1", marketplace: "tiktok_shop", account_name: "Shop A" },
    "11111111-1111-4111-8111-111111111111"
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




test("runtime readiness does not claim unverified database RLS or multi-tenant readiness", () => {
  const routes = fs.readFileSync(path.join(process.cwd(), "server", "v2DomainRoutes.ts"), "utf-8");
  assert.equal(routes.includes("owner_id_rls_schema_ready"), false);
  assert.equal(routes.includes('multi_tenant_isolation: "owner_id_rls"'), false);
  assert.match(routes, /database_rls_verified:\s*false/);
  assert.match(routes, /single_owner_gate_only/);
});


test("verified Supabase tenant identity rejects missing and non-UUID owner values", async () => {
  const { resolveAuthenticatedOwnerId } = await import("../server/authenticatedOwner.ts");
  const ownerId = "11111111-1111-4111-8111-111111111111";
  assert.equal(resolveAuthenticatedOwnerId({ tenantId: ownerId.toUpperCase() } as any), ownerId);
  for (const tenantId of [undefined, "", "usr_01", "owner_tenant_a", "not-a-uuid"]) {
    assert.throws(() => resolveAuthenticatedOwnerId({ tenantId } as any), /Verified Supabase tenant context is required/);
  }
});


test("Kaggle artifacts and scheduler posts are scoped to the verified tenant", () => {
  const routes = fs.readFileSync(path.join(process.cwd(), "server", "v2DomainRoutes.ts"), "utf-8");
  assert.equal(routes.includes("const kaggleArtifacts = ["), false);
  assert.match(routes, /app\.get\("\/api\/ai\/kaggle\/artifacts", \(req, res\) =>/);
  assert.match(routes, /\.filter\(\(job\) => job\.owner_id === ownerId\)/);
  assert.match(routes, /req\.body\?\.artifacts\.map\(\(artifact: Record<string, unknown>\) => \(\{ \.\.\.artifact, owner_id: ownerId \}\)\)/);
  assert.match(routes, /ctx\.getScheduledPosts\(\)\s*\.filter\(\(post: any\) => post\.owner_id === ownerId\)/);
  assert.equal(routes.includes("p.owner_id || p.created_by_id || ownerId"), false);
});


test("Git API endpoints do not bypass the configured Supabase owner gate", () => {
  const server = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf-8");
  assert.match(server, /app\.use\("\/api", ownerApiGate\)/);
  assert.equal(server.includes('if (req.path.startsWith("/git/"))'), false);
  assert.match(server, /SUPABASE_OWNER_USER_ID must be configured before API access is enabled/);
});


test("snapshot loading rejects another tenant and legacy unscoped snapshots", async () => {
  configurePersistence();
  const otherOwner = "22222222-2222-4222-8222-222222222222";
  let requestedUrl = "";
  globalThis.fetch = (async (input) => {
    requestedUrl = String(input);
    return new Response(JSON.stringify([{ payload: {
      owner_id: otherOwner,
      videoProjects: [{ id: "other-tenant-project", owner_id: otherOwner }],
      scheduledPosts: [], users: [],
    } }]), { status: 200 });
  }) as typeof fetch;
  assert.equal(await loadAffiliateCoreState(TEST_OWNER_ID), null);
  assert.match(requestedUrl, /state_key=eq\.core_entities/);

  globalThis.fetch = (async () => new Response(JSON.stringify([{ payload: {
    videoProjects: [{ id: "legacy-unscoped" }], scheduledPosts: [], users: [],
  } }]), { status: 200 })) as typeof fetch;
  assert.equal(await loadAffiliateCoreState(TEST_OWNER_ID), null);
});


test("legacy Affiliate entity writes ignore client owner spoofing and keep auto-post disabled", () => {
  const server = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf-8");
  assert.equal(server.includes('created_by_id: req.body.created_by_id || "usr_01"'), false);
  assert.equal(server.includes('created_by_id: item.created_by_id || "usr_01"'), false);
  assert.match(server, /created_by_id: ownerId/);
  assert.match(server, /auto_post: false/);
  assert.equal(server.includes("auto_post: req.body.auto_post ?? false"), false);
  assert.equal(server.includes("auto_post: true"), false);
});


test("persistence health checks only the authenticated tenant snapshot when owner is supplied", async () => {
  configurePersistence();
  let requestedUrl = "";
  globalThis.fetch = (async (input) => {
    requestedUrl = String(input);
    return new Response(JSON.stringify([{ payload: { owner_id: TEST_OWNER_ID } }]), { status: 200 });
  }) as typeof fetch;
  const health = await checkAffiliatePersistence(TEST_OWNER_ID);
  assert.equal(health.configured, true);
  assert.equal(health.reachable, true);
  assert.equal(health.hasSnapshot, true);
  assert.match(requestedUrl, /state_key=eq\.core_entities/);
});


test("snapshot writes refuse to overwrite legacy or differently owned records", async () => {
  configurePersistence();
  for (const payload of [
    { videoProjects: [{ id: "legacy" }], scheduledPosts: [], users: [] },
    { owner_id: "22222222-2222-4222-8222-222222222222", videoProjects: [], scheduledPosts: [], users: [] },
  ]) {
    let postCalls = 0;
    globalThis.fetch = (async (_input, init) => {
      if (init?.method === "POST") postCalls += 1;
      return new Response(JSON.stringify([{ payload }]), { status: 200 });
    }) as typeof fetch;
    await assert.rejects(
      () => saveAffiliateCoreState({ videoProjects: [], scheduledPosts: [], users: [] }, TEST_OWNER_ID),
      /Refusing to overwrite an unscoped or differently owned Affiliate snapshot/
    );
    assert.equal(postCalls, 0);
  }
});
