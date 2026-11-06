import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { afterEach, test } from "node:test";
import {
  AFFILIATE_ENTITY_TABLES,
  checkAffiliatePersistence,
  getSupabaseStorageObjectUrl,
  isAffiliatePersistenceConfigured,
  isAffiliateCoreSnapshotWriteBlocked,
  loadAffiliateCoreState,
  resetAffiliatePersistenceStateForTests,
  sanitizeEntityRowForPersistence,
  saveAffiliateCoreState,
  upsertAffiliateEntityRow,
  queryAffiliateEntityTable,
  verifyAffiliateEntityTables,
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
    return new Response(JSON.stringify([{ payload: {}, revision: 1 }]), { status: 200 });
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

test("release verification probes each entity table without reading row data", async () => {
  configurePersistence();
  const requested: string[] = [];
  globalThis.fetch = (async (input) => {
    requested.push(String(input));
    return new Response("[]", { status: 200 });
  }) as typeof fetch;

  await verifyAffiliateEntityTables();

  assert.equal(requested.length, AFFILIATE_ENTITY_TABLES.length);
  for (const table of AFFILIATE_ENTITY_TABLES) {
    assert.ok(
      requested.some((url) => url.endsWith(`/${table}?select=id&limit=0`)),
      `Expected release verifier to probe ${table}`
    );
  }
});

test("entity table authorization failures reject reads instead of pretending the table is empty", async () => {
  configurePersistence();
  globalThis.fetch = (async () =>
    new Response("Forbidden", { status: 403 })) as typeof fetch;

  await assert.rejects(
    () => queryAffiliateEntityTable("ai_jobs", "11111111-1111-4111-8111-111111111111"),
    /HTTP 403/
  );
  assert.equal(isAffiliatePersistenceConfigured(), false);
});

test("development-only unauthorized Supabase credentials (HTTP 401) downgrade gracefully without throwing", async () => {
  process.env.NODE_ENV = "test";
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


test("production core snapshot reads and writes fail closed when Supabase is not configured", async () => {
  process.env.NODE_ENV = "production";
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;

  await assert.rejects(
    () => loadAffiliateCoreState(),
    /Durable Supabase core snapshot persistence is required/
  );
  await assert.rejects(
    () => saveAffiliateCoreState({ videoProjects: [], scheduledPosts: [], users: [] }),
    /Durable Supabase core snapshot persistence is required/
  );
});

test("production core snapshot reads fail closed on Supabase authorization errors", async () => {
  process.env.NODE_ENV = "production";
  configurePersistence();
  globalThis.fetch = (async () => new Response("Forbidden", { status: 403 })) as typeof fetch;

  await assert.rejects(() => loadAffiliateCoreState(), /Supabase state read failed \(HTTP 403\)/);
  assert.equal(isAffiliatePersistenceConfigured(), false);
});

test("production core snapshot writes fail closed when Supabase rejects server credentials", async () => {
  process.env.NODE_ENV = "production";
  configurePersistence();
  globalThis.fetch = (async () => new Response("Unauthorized", { status: 401 })) as typeof fetch;

  await assert.rejects(
    () => saveAffiliateCoreState({ videoProjects: [], scheduledPosts: [], users: [] }),
    /Supabase state read failed \(HTTP 401\)/
  );
  assert.equal(isAffiliatePersistenceConfigured(), false);
});

test("load reads the persisted core snapshot", async () => {
  configurePersistence();
  const expected = { videoProjects: [{ id: "vp-1" }], scheduledPosts: [], users: [] };
  globalThis.fetch = (async () =>
    new Response(JSON.stringify([{ payload: expected, revision: 7 }]), { status: 200 })) as typeof fetch;

  assert.deepEqual(await loadAffiliateCoreState(), expected);
});

test("snapshot writes serialize locally and use compare-and-swap revisions across processes", async () => {
  configurePersistence();
  let revision = 0;
  let persistedPayload: any = null;
  const writes: Array<{ method: string; url: string; body: any }> = [];

  globalThis.fetch = (async (input, init) => {
    const url = new URL(String(input));
    const method = String(init?.method || "GET").toUpperCase();
    if (method === "GET") {
      return new Response(
        JSON.stringify(revision ? [{ payload: persistedPayload, revision }] : []),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    const body = JSON.parse(String(init?.body || "{}"));
    writes.push({ method, url: url.toString(), body });
    if (method === "POST") {
      if (revision !== 0) return Response.json([]);
      persistedPayload = body[0].payload;
      revision = 1;
      return Response.json([{ revision }]);
    }
    if (method === "PATCH") {
      const expected = Number(url.searchParams.get("revision")?.replace(/^eq\./, ""));
      if (expected !== revision) return Response.json([]);
      persistedPayload = body.payload;
      revision = Number(body.revision);
      return Response.json([{ revision }]);
    }
    return new Response("Unsupported method", { status: 405 });
  }) as typeof fetch;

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

  await Promise.all([first, second]);
  assert.deepEqual(writes.map((write) => write.method), ["POST", "PATCH"]);
  assert.equal(writes[0].body[0].revision, 1);
  assert.match(writes[1].url, /revision=eq\.1$/);
  assert.equal(writes[1].body.revision, 2);
  assert.equal(revision, 2);
  assert.equal(persistedPayload.videoProjects[0].id, "second");

  const localStateFile = path.join(process.cwd(), "server", "data", "core_state.json");
  assert.equal(fs.existsSync(localStateFile), false);
});

test("server blocks application API traffic after a stale snapshot write until reload", () => {
  const server = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf-8");
  const ownerGate = server.indexOf('app.use("/api", ownerApiGate);');
  const conflictGate = server.indexOf('isAffiliateCoreSnapshotWriteBlocked()');
  const jsonParser = server.indexOf('app.use(express.json({ limit: "10mb" }));');
  assert.ok(ownerGate >= 0);
  assert.ok(conflictGate > ownerGate);
  assert.ok(jsonParser > conflictGate);
  assert.match(server, /SNAPSHOT_WRITE_CONFLICT_RELOAD_REQUIRED/);

  const routes = fs.readFileSync(path.join(process.cwd(), "server", "v2DomainRoutes.ts"), "utf-8");
  assert.match(routes, /write_conflict_reload_required/);
  assert.match(routes, /write_blocked: snapshotWriteBlocked/);
});

test("snapshot conflict blocks the stale API process until a successful reload", async () => {
  configurePersistence();
  process.env.NODE_ENV = "production";
  let revision = 2;
  globalThis.fetch = (async (input, init) => {
    const method = String(init?.method || "GET").toUpperCase();
    if (method === "GET") {
      return Response.json([{ payload: { videoProjects: [], scheduledPosts: [], users: [] }, revision }]);
    }
    revision += 1;
    return Response.json([]);
  }) as typeof fetch;

  await loadAffiliateCoreState();
  assert.equal(isAffiliateCoreSnapshotWriteBlocked(), false);
  await assert.rejects(
    () => saveAffiliateCoreState({ videoProjects: [{ id: "stale" }], scheduledPosts: [], users: [] }),
    /SNAPSHOT_WRITE_CONFLICT/,
  );
  assert.equal(isAffiliateCoreSnapshotWriteBlocked(), true);

  revision = 3;
  await loadAffiliateCoreState();
  assert.equal(isAffiliateCoreSnapshotWriteBlocked(), false);
});

test("tenant tables do not rely on the synthetic usr_01 owner fallback", () => {
  const migration = fs.readFileSync(
    path.join(process.cwd(), "supabase", "migrations", "20261106140000_remove_synthetic_owner_defaults.sql"),
    "utf-8",
  );
  for (const table of AFFILIATE_ENTITY_TABLES) {
    assert.match(
      migration,
      new RegExp("alter table public\\." + table + " alter column owner_id drop default", "i"),
    );
  }
  assert.match(migration, /alter table public\.audit_logs alter column actor_id drop default/i);
});

test("core snapshot migration adds a positive monotonic CAS revision", () => {
  const migration = fs.readFileSync(
    path.join(process.cwd(), "supabase", "migrations", "20261106130000_affiliate_core_snapshot_cas.sql"),
    "utf-8",
  );
  assert.match(migration, /add column if not exists revision bigint not null default 1/i);
  assert.match(migration, /check \(revision >= 1\)/i);
  assert.match(migration, /compare-and-swap/i);
});

test("snapshot compare-and-swap rejects a stale writer instead of overwriting a newer revision", async () => {
  configurePersistence();
  process.env.NODE_ENV = "production";
  let revision = 4;
  const writes: Array<{ method: string; url: string; body: any }> = [];
  globalThis.fetch = (async (input, init) => {
    const url = new URL(String(input));
    const method = String(init?.method || "GET").toUpperCase();
    if (method === "GET") {
      return Response.json([{ payload: { videoProjects: [], scheduledPosts: [], users: [] }, revision }]);
    }
    const body = JSON.parse(String(init?.body || "{}"));
    writes.push({ method, url: url.toString(), body });
    // Simulate another application instance winning the write after our load.
    revision = 5;
    return Response.json([]);
  }) as typeof fetch;

  await loadAffiliateCoreState();
  await assert.rejects(
    () => saveAffiliateCoreState({ videoProjects: [{ id: "stale" }], scheduledPosts: [], users: [] }),
    /SNAPSHOT_WRITE_CONFLICT/,
  );
  assert.equal(writes.length, 1);
  assert.match(writes[0].url, /revision=eq\.4$/);
  assert.equal(revision, 5);
  assert.equal(isAffiliateCoreSnapshotWriteBlocked(), true);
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
  assert.match(dockerfile, /\/healthz/);
  assert.match(dockerfile, /ARG VITE_SUPABASE_URL/);
  assert.match(dockerfile, /ARG VITE_SUPABASE_PUBLISHABLE_KEY/);
  assert.doesNotMatch(dockerfile, /ARG SUPABASE_SERVICE_ROLE_KEY/);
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

  const sanitizedNestedJob = sanitizeEntityRowForPersistence(
    "ai_jobs",
    {
      id: "job_nested_secret",
      token: "SHOULD_NOT_PERSIST",
      SUPABASE_SERVICE_ROLE_KEY: "SHOULD_NOT_PERSIST",
      input_payload: {
        product_id: "safe-product-id",
        connection_config: {
          marketplace: "shopee",
          apiKey: "SHOULD_NOT_PERSIST",
          refreshToken: "SHOULD_NOT_PERSIST",
          password: "SHOULD_NOT_PERSIST",
        },
        steps: [
          {
            authorization: "Bearer SHOULD_NOT_PERSIST",
            private_key: "SHOULD_NOT_PERSIST",
            description: "Keep this non-secret description",
          },
        ],
      },
    },
    "owner_tenant_a"
  );
  assert.equal("token" in sanitizedNestedJob, false);
  assert.equal("SUPABASE_SERVICE_ROLE_KEY" in sanitizedNestedJob, false);
  assert.deepEqual(sanitizedNestedJob.input_payload, {
    product_id: "safe-product-id",
    connection_config: {
      marketplace: "shopee",
    },
    steps: [
      {
        description: "Keep this non-secret description",
      },
    ],
  });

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

  const ownerCannotBeOverridden = sanitizeEntityRowForPersistence(
    "ai_jobs",
    {
      id: "job_owner_override",
      owner_id: "attacker_tenant",
      created_by_id: "legacy_tenant",
    },
    "owner_tenant_a"
  );
  assert.equal(ownerCannotBeOverridden.owner_id, "owner_tenant_a");
  assert.throws(
    () => sanitizeEntityRowForPersistence("ai_jobs", { id: "job_missing_owner" }, ""),
    /Authenticated owner ID is required/
  );
  assert.throws(
    () => getSupabaseStorageObjectUrl("", "clip.mp4"),
    /Authenticated owner ID is required/
  );

  configurePersistence();
  await assert.rejects(
    () => queryAffiliateEntityTable("ai_jobs", ""),
    /Authenticated owner ID is required/
  );
  await assert.rejects(
    () => upsertAffiliateEntityRow("ai_jobs", { id: "job_missing_owner" }, ""),
    /Authenticated owner ID is required/
  );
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
  const releaseVerifier = fs.readFileSync(
    path.join(process.cwd(), "scripts", "verifyReleaseRuntime.ts"),
    "utf-8"
  );
  assert.match(releaseVerifier, /VITE_SUPABASE_URL/);
  assert.match(releaseVerifier, /VITE_SUPABASE_PUBLISHABLE_KEY/);
  assert.match(releaseVerifier, /SUPABASE_PUBLISHABLE_KEY/);
  assert.match(releaseVerifier, /SUPABASE_OWNER_USER_ID/);
  assert.match(releaseVerifier, /uuidPattern\.test\(workspaceOwnerId\)/);
  assert.match(releaseVerifier, /protocol === "https:"/);

  const flyToml = fs.readFileSync(path.join(process.cwd(), "fly.toml"), "utf-8");
  assert.match(flyToml, /NODE_OPTIONS = "--import tsx"/);
  assert.match(flyToml, /app = "node --import tsx server\.ts"/);
  assert.match(flyToml, /release_command = 'node --import tsx scripts\/verifyReleaseRuntime\.ts'/);
  assert.match(flyToml, /\[build\.args\]/);
  assert.match(flyToml, /VITE_SUPABASE_URL = ""/);
  assert.match(flyToml, /VITE_SUPABASE_PUBLISHABLE_KEY = ""/);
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


