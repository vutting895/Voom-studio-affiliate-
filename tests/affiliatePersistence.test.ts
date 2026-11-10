import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { afterEach, test } from "node:test";
import { persistAuditLogOr503 } from "../server/v2DomainRoutes.ts";
import {
  AFFILIATE_ENTITY_TABLES,
  checkAffiliatePersistence,
  getSupabaseStorageObjectUrl,
  insertAffiliateAuditLog,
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
const originalNodeEnv = process.env.NODE_ENV;

afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalUrl === undefined) delete process.env.SUPABASE_URL;
  else process.env.SUPABASE_URL = originalUrl;
  if (originalKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  else process.env.SUPABASE_SERVICE_ROLE_KEY = originalKey;
  if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = originalNodeEnv;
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

test("unauthorized Supabase credentials fail closed in production without disabling later persistence checks", async () => {
  configurePersistence();
  process.env.NODE_ENV = "production";
  let calls = 0;
  globalThis.fetch = (async () => {
    calls += 1;
    return new Response(JSON.stringify({ message: "Invalid API key" }), { status: 401 });
  }) as typeof fetch;

  await assert.rejects(loadAffiliateCoreState(), /Supabase state read unauthorized/);
  assert.equal(calls, 1);
  assert.equal(isAffiliatePersistenceConfigured(), true);

  assert.deepEqual(await checkAffiliatePersistence(), {
    configured: true,
    reachable: false,
    hasSnapshot: false,
  });

  await assert.rejects(
    saveAffiliateCoreState({
      videoProjects: [{ id: "must-not-be-acknowledged" }],
      scheduledPosts: [],
      users: [],
    }),
    /Supabase state write unauthorized/
  );
  assert.equal(calls, 2, "a rejected credential must not poison configuration and bypass later write checks");
});

test("load reads the persisted core snapshot", async () => {
  configurePersistence();
  const expected = { videoProjects: [{ id: "vp-1" }], scheduledPosts: [], users: [] };
  globalThis.fetch = (async () =>
    new Response(JSON.stringify([{ payload: expected }]), { status: 200 })) as typeof fetch;

  assert.deepEqual(await loadAffiliateCoreState(), expected);
});

test("snapshot writes are serialized, preserve invocation-time snapshots, and never pollute disk in test mode", async () => {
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

  const localStateFile = path.join(process.cwd(), "server", "data", "core_state.json");
  assert.equal(fs.existsSync(localStateFile), false);
});

test("local and database boot states never synthesize demo business records", () => {
  const emptyState = createDemoSeedState();
  assert.deepEqual(emptyState.videoProjects, []);
  assert.deepEqual(emptyState.scheduledPosts, []);
  assert.deepEqual(emptyState.users, []);

  const cleanDbBoot = resolveInitialAffiliateState({
    nodeEnv: "production",
    persistenceConfigured: true,
    persistedState: null,
  });
  assert.equal(cleanDbBoot.source, "clean_database_init");
  assert.deepEqual(cleanDbBoot.videoProjects, []);
  assert.deepEqual(cleanDbBoot.scheduledPosts, []);
  assert.deepEqual(cleanDbBoot.users, []);

  const cleanLocalBoot = resolveInitialAffiliateState({
    nodeEnv: "development",
    persistenceConfigured: false,
    persistedState: null,
  });
  assert.equal(cleanLocalBoot.source, "clean_local_init");
  assert.deepEqual(cleanLocalBoot.videoProjects, []);
  assert.deepEqual(cleanLocalBoot.scheduledPosts, []);
  assert.deepEqual(cleanLocalBoot.users, []);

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

  assert.throws(
    () => resolveInitialAffiliateState({
      nodeEnv: "production",
      persistenceConfigured: false,
      persistedState: null,
    }),
    /Supabase persistence is required in production/
  );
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

  const spoofedOwner = sanitizeEntityRowForPersistence(
    "video_projects",
    { id: "vp_spoof", owner_id: "attacker-controlled-owner", created_by_id: "attacker-created-by" },
    "verified-owner"
  );
  assert.equal(spoofedOwner.owner_id, "verified-owner");

  assert.throws(
    () => sanitizeEntityRowForPersistence("video_projects", { id: "no-owner" }),
    /verified owner ID is required/
  );
  assert.throws(
    () => getSupabaseStorageObjectUrl("", "clip.mp4"),
    /verified owner ID is required/
  );
  assert.throws(
    () => upsertAffiliateEntityRow("video_projects", { id: "no-owner" }, ""),
    /verified owner ID is required/
  );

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



test("audit persistence fails closed and does not expose rejected credential details", async () => {
  configurePersistence();
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ message: "Invalid API key" }), { status: 401 })) as typeof fetch;

  let statusCode = 0;
  let responseBody: any;
  const response = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(body: unknown) {
      responseBody = body;
      return this;
    },
  } as any;

  const persisted = await persistAuditLogOr503(response, {
    id: "audit_test",
    owner_id: "owner_test",
    actor_id: "owner_test",
    action: "test.audit",
    resource_type: "test",
    status: "succeeded",
    metadata: {},
    created_date: new Date().toISOString(),
  });

  assert.equal(persisted, false);
  assert.equal(statusCode, 503);
  assert.equal(responseBody.code, "AFFILIATE_AUDIT_PERSISTENCE_UNAVAILABLE");
  assert.equal(responseBody.ok, false);
  assert.equal(JSON.stringify(responseBody).includes("Invalid API key"), false);
});

test("audit persistence succeeds only after Supabase confirms the write", async () => {
  configurePersistence();
  globalThis.fetch = (async () => new Response(null, { status: 204 })) as typeof fetch;

  let statusCode = 0;
  let responseBody: any;
  const response = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(body: unknown) {
      responseBody = body;
      return this;
    },
  } as any;

  const persisted = await persistAuditLogOr503(response, {
    id: "audit_test",
    owner_id: "owner_test",
    actor_id: "owner_test",
    action: "test.audit",
    resource_type: "test",
    status: "succeeded",
    metadata: {},
    created_date: new Date().toISOString(),
  });

  assert.equal(persisted, true);
  assert.equal(statusCode, 0);
  assert.equal(responseBody, undefined);
});


test("Affiliate UI uses honest empty and unavailable states instead of synthetic business metrics", () => {
  const read = (relativePath: string) =>
    fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");
  const app = read("src/App.tsx");
  const dashboard = read("src/components/DashboardView.tsx");
  const products = read("src/components/ProductManagementView.tsx");
  const analytics = read("src/components/AnalyticsPerformanceView.tsx");
  const campaigns = read("src/components/CampaignManagementView.tsx");
  const autopilot = read("src/components/AutoPilotHub.tsx");
  const pipeline = read("src/components/PipelineStudio.tsx");
  const readme = read("README.md");

  assert.equal(app.includes("GoogleDriveManager"), false);
  assert.equal(app.includes("NovaMediaStudio"), false);
  assert.equal(app.includes("firebase"), false);
  assert.match(dashboard, /const totalGMV: number \| null = null/);
  assert.match(dashboard, /const totalCommission: number \| null = null/);
  assert.match(products, /const INITIAL_PRODUCTS: ProductItem\[\] = \[\]/);
  assert.match(analytics, /No synthetic analytics fallback/);
  assert.match(campaigns, /session นี้เท่านั้น ยังไม่ได้บันทึกถาวร/);
  assert.match(autopilot, /Auto-Pilot · Disabled/);
  assert.match(pipeline, /Pipeline Studio · Read Only/);
  assert.match(readme, /NOT production-ready/);
  assert.equal(readme.includes("฿384,500"), false);
});


test("owner gate has no hardcoded personal email or default owner identity", () => {
  const ownerGate = fs.readFileSync(path.join(process.cwd(), "server/ownerGate.ts"), "utf8");
  const persistence = fs.readFileSync(path.join(process.cwd(), "server/affiliatePersistence.ts"), "utf8");
  assert.match(ownerGate, /process\.env\.VOOM_OWNER_EMAIL\s*\|\|\s*""/);
  assert.doesNotMatch(ownerGate, /suwapat787@gmail\.com/);
  assert.doesNotMatch(persistence, /usr_01|ownerId\s*=\s*["']usr_/);
});


test("audit persistence uses append-only insert without upsert or update semantics", async () => {
  configurePersistence();
  const originalFetch = globalThis.fetch;
  let requestUrl = "";
  let requestMethod = "";
  let requestPrefer = "";
  let requestBody: Array<Record<string, unknown>> = [];
  globalThis.fetch = (async (input, init) => {
    requestUrl = String(input);
    requestMethod = String(init?.method || "");
    requestPrefer = new Headers(init?.headers).get("Prefer") || "";
    requestBody = JSON.parse(String(init?.body || "[]"));
    return new Response(null, { status: 204 });
  }) as typeof fetch;

  try {
    const inserted = await insertAffiliateAuditLog({
      id: "audit_append_only",
      owner_id: "11111111-1111-4111-8111-111111111111",
      actor_id: "11111111-1111-4111-8111-111111111111",
      action: "test.append_only",
      resource_type: "test",
      status: "succeeded",
      metadata: {},
      created_date: new Date().toISOString(),
    }, "11111111-1111-4111-8111-111111111111");

    assert.equal(inserted, true);
    assert.match(requestUrl, /\/audit_logs$/);
    assert.equal(requestUrl.includes("on_conflict"), false);
    assert.equal(requestMethod, "POST");
    assert.equal(requestPrefer, "return=minimal");
    assert.equal(requestBody[0].owner_id, "11111111-1111-4111-8111-111111111111");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Affiliate entity migration requires UUID owners and makes audit rows append-only", () => {
  const migration = fs.readFileSync(
    path.join(process.cwd(), "supabase/migrations/20261103110000_affiliate_entity_tables.sql"),
    "utf8"
  );
  assert.equal((migration.match(/owner_id text not null check/g) || []).length, 10);
  assert.doesNotMatch(migration, /default 'usr_01'/);
  assert.match(migration, /ai_jobs_owner_idempotency_unique/);
  assert.match(migration, /scheduled_posts_owner_idempotency_unique/);
  assert.match(migration, /affiliate_users_owner_email_unique/);
  assert.match(migration, /grant select, insert on table public\.audit_logs to service_role/);
  assert.doesNotMatch(migration, /grant all on table public\.audit_logs to service_role/);
  assert.match(migration, /status text not null default 'unconfigured' check \(status in \('configured_unverified', 'unconfigured'\)\)/);
  assert.match(migration, /verification_status text not null default 'not_verified'/);
});
