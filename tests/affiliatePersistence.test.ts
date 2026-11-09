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
  const demo = createDemoSeedState();
  assert.deepEqual(demo.videoProjects, []);
  for (const project of demo.videoProjects) {
    assert.equal(project.auto_post, false, `Demo project ${project.id} must have auto_post=false`);
  }
  assert.deepEqual(demo.scheduledPosts, []);

  assert.equal(demo.users.length, 0);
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

  const localBoot = resolveInitialAffiliateState({ nodeEnv: "development", persistenceConfigured: false, persistedState: null });
  assert.equal(localBoot.source, "clean_local_init");
  assert.deepEqual(localBoot.videoProjects, []);
  assert.deepEqual(localBoot.users, []);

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



test("showcase and landing UI do not claim unverified customer counts, demo product prices, or ready modules", () => {
 const productShowcase = fs.readFileSync(path.join(process.cwd(), "src", "components", "ProductPageShowcase.tsx"), "utf-8");
 const landingShowcase = fs.readFileSync(path.join(process.cwd(), "src", "components", "LandingShowcase.tsx"), "utf-8");
 assert.equal(landingShowcase.includes("5,000+ คน"), false);
 assert.equal(landingShowcase.includes("฿ 1,990"), false);
 assert.ok(landingShowcase.includes("ยังไม่มีสินค้าเชื่อมต่อ"));
 assert.ok(productShowcase.includes("ยังไม่ Production Ready"));
 assert.equal(productShowcase.includes("พร้อมใช้งานครบทุกโมดูล"), false);
 assert.equal(productShowcase.includes("7. ระบบหลักสมบูรณ์"), false);
 assert.equal(productShowcase.includes("45 วินาที/คลิป"), false);
 assert.equal(productShowcase.includes("badgeType: \"ready\""), false);
 assert.equal(productShowcase.includes("badgeType: \"verified\""), false);
 assert.equal(productShowcase.includes("อัตโนมัติ 100%"), false);
});

test("project documentation does not claim unverified Base44 or production readiness", () => {
 const readme = fs.readFileSync(path.join(process.cwd(), "README.md"), "utf-8");
 const handoff = fs.readFileSync(path.join(process.cwd(), "docs", "GOOGLE_AI_STUDIO_SYNC.md"), "utf-8");
 assert.equal(readme.includes("@base44/sdk"), false);
 assert.match(readme, /NOT production-ready/);
 assert.match(readme, /No synthetic projects/);
 assert.match(handoff, /NOT production-ready/);
 assert.match(handoff, /Historical handoff/);
 assert.equal(handoff.includes("Status:** Production Ready / Full-Stack Integration Verified"), false);
});

test("campaign and social views never synthesize accounts, campaigns, or scheduled posts", () => {
 const campaignSource = fs.readFileSync(path.join(process.cwd(), "src", "components", "CampaignManagementView.tsx"), "utf-8");
 const socialSource = fs.readFileSync(path.join(process.cwd(), "src", "components", "SocialMediaManagementView.tsx"), "utf-8");
 const appSource = fs.readFileSync(path.join(process.cwd(), "src", "App.tsx"), "utf-8");
 assert.ok(campaignSource.includes("const INITIAL_CAMPAIGNS: CampaignRecord[] = [];"));
 assert.ok(campaignSource.includes("ยังไม่มีข้อมูลแคมเปญ"));
 assert.ok(campaignSource.includes("ยังไม่ได้บันทึกถาวร"));
 assert.equal(socialSource.includes("INITIAL_SOCIAL_ACCOUNTS"), false);
 assert.equal(socialSource.includes("CALENDAR_SLOTS"), false);
 assert.ok(socialSource.includes("channels.map((acc) => ("));
 assert.ok(socialSource.includes("scheduledPosts.map((post) => ("));
 assert.ok(appSource.includes("<SocialMediaManagementView scheduledPosts={posts} channels={channels} onOpenLoginModal={handleOpenLoginModal} onNotify={notify} />"));
});

test("frontend starts without fabricated projects, channels, catalog products, campaigns, or analytics", () => {
 const appSource = fs.readFileSync(path.join(process.cwd(), "src", "App.tsx"), "utf-8");
 const productSource = fs.readFileSync(path.join(process.cwd(), "src", "components", "ProductManagementView.tsx"), "utf-8");
 const dashboardSource = fs.readFileSync(path.join(process.cwd(), "src", "components", "DashboardView.tsx"), "utf-8");
 const analyticsSource = fs.readFileSync(path.join(process.cwd(), "src", "components", "AnalyticsPerformanceView.tsx"), "utf-8");
 assert.equal(appSource.includes("INITIAL_DEMO_PROJECTS"), false);
 assert.equal(appSource.includes("INITIAL_DEMO_CHANNELS"), false);
 assert.ok(appSource.includes("useState<VideoProject[]>([])"));
 assert.ok(appSource.includes("useState<ChannelConnection[]>([])"));
 assert.ok(productSource.includes("const INITIAL_PRODUCTS: ProductItem[] = [];"));
 assert.ok(productSource.includes("ยังไม่มีสินค้าในแคตตาล็อก"));
 assert.ok(dashboardSource.includes("const REVENUE_TREND_DATA:"));
 assert.ok(dashboardSource.includes("const CAMPAIGN_SUMMARY_LIST: CampaignRecord[] = [];"));
 assert.ok(dashboardSource.includes("const totalGMV: number | null = null;"));
 assert.ok(analyticsSource.includes("total_views: 0"));
 assert.ok(analyticsSource.includes("const [hasPerformanceData, setHasPerformanceData] = useState(false);"));
 assert.equal(analyticsSource.includes("108420"), false);
});

test("server startup collections contain no fabricated business, media, automation, or Kaggle records", () => {
 const serverSource = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf-8");
 const routesSource = fs.readFileSync(path.join(process.cwd(), "server", "v2DomainRoutes.ts"), "utf-8");
 assert.ok(serverSource.includes("let videoProjects: VideoProject[] = [];"));
 assert.ok(serverSource.includes("let users: UserRecord[] = [];"));
 assert.ok(serverSource.includes("let verticalSeriesProjects: VerticalSeriesRecord[] = [];"));
 assert.equal(serverSource.includes("auto_post: true"), false);
 assert.ok(serverSource.includes("getPulledAffiliateProducts: () => []"));
 assert.ok(routesSource.includes("const initialMedia: MediaAssetRecord[] = [];"));
 assert.ok(routesSource.includes("const automationRules: AutomationRuleRecord[] = [];"));
 assert.ok(routesSource.includes("const auditLogs: AuditLogRecord[] = [];"));
 assert.ok(routesSource.includes("const kaggleArtifacts = [];"));
 assert.ok(routesSource.includes("const initialKaggleJobs: any[] = [];"));
});


test("active Affiliate routes fail closed instead of fabricating owner, product, video, series, or analytics data", () => {
  const serverSource = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf-8");
  const analyticsSource = fs.readFileSync(
    path.join(process.cwd(), "src", "components", "AnalyticsPerformanceView.tsx"),
    "utf-8"
  );
  const dashboardSource = fs.readFileSync(
    path.join(process.cwd(), "src", "components", "DashboardView.tsx"),
    "utf-8"
  );

  assert.equal(serverSource.includes("usr_01"), false);
  assert.equal(serverSource.includes("vp_01"), false);
  assert.equal(serverSource.includes("sp_01"), false);
  assert.equal(serverSource.includes("fallback_video_url"), false);
  assert.equal(serverSource.includes("Preview Fallback"), false);
  assert.equal(serverSource.includes("restored-affiliate-product"), false);
  assert.equal(serverSource.includes("สินค้าใหม่จากลิงก์"), false);
  assert.equal(serverSource.includes("สินค้า Bulk Import"), false);
  assert.equal(serverSource.includes("สินค้าปักตะกร้า"), false);

  assert.match(serverSource, /code: "PRODUCT_ANALYSIS_UNAVAILABLE"/);
  assert.match(serverSource, /code: "VIDEO_RENDERING_NOT_IMPLEMENTED"/);
  assert.match(serverSource, /code: "CONTENT_IDEATION_NOT_IMPLEMENTED"/);
  assert.match(serverSource, /code: "IDEATION_EXECUTION_DISABLED"/);
  assert.match(serverSource, /code: "SERIES_GENERATION_NOT_IMPLEMENTED"/);
  assert.match(serverSource, /code: "SERIES_EXPORT_DISABLED"/);
  assert.match(serverSource, /created_by_id: ownerId/);

  assert.equal(analyticsSource.includes("สูงกว่าค่าเฉลี่ย 3.8%"), false);
  assert.equal(analyticsSource.includes("อัปเดตข้อมูลล่าสุด: เรียลไทม์"), false);
  assert.match(analyticsSource, /ส่งงาน Kaggle ไม่สำเร็จ/);
  assert.match(dashboardSource, /useState<string>\("UNVERIFIED"\)/);
  assert.equal(dashboardSource.includes("DATABASE: ISOLATED FROM NOVA"), false);
});


test("server AI and publishing fallbacks never fabricate successful outputs", () => {
  const serverSource = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf-8");
  const v2RoutesSource = fs.readFileSync(
    path.join(process.cwd(), "server", "v2DomainRoutes.ts"),
    "utf-8"
  );

  assert.equal(serverSource.includes("pollinations.ai"), false);
  assert.equal(serverSource.includes("buildSynthesizedMusicWavDataUri"), false);
  assert.equal(serverSource.includes("พร้อมลุยเลยครับ!"), false);
  assert.equal(serverSource.includes("fallback_video_url"), false);
  assert.match(serverSource, /status: "needs_connection"/);
  assert.match(serverSource, /auto_post: false/);
  assert.match(serverSource, /configured_unverified/);

  assert.equal(v2RoutesSource.includes("usr_01"), false);
  assert.equal(v2RoutesSource.includes("vp_8849201a"), false);
  assert.equal(v2RoutesSource.includes("kaggle_gpu_p100"), false);
  assert.equal(v2RoutesSource.includes("demo_fixture"), false);
  assert.match(v2RoutesSource, /data_source: "no_verified_metrics"/);
  assert.match(v2RoutesSource, /code: "KAGGLE_DISPATCH_UNAVAILABLE"/);
  assert.match(v2RoutesSource, /code: "MEDIA_STORAGE_UNAVAILABLE"/);
});


test("database boundary and public showcase never claim unverified isolation or live execution", () => {
  const serverSource = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf-8");
  const v2RoutesSource = fs.readFileSync(
    path.join(process.cwd(), "server", "v2DomainRoutes.ts"),
    "utf-8"
  );
  const landingSource = fs.readFileSync(
    path.join(process.cwd(), "src", "components", "LandingShowcase.tsx"),
    "utf-8"
  );

  assert.equal(serverSource.includes("dailyTrendIdeationPool"), false);
  assert.equal(v2RoutesSource.includes("ISOLATED_AND_VERIFIED"), false);
  assert.equal(v2RoutesSource.includes("owner_id_enforced_rls"), false);
  assert.match(v2RoutesSource, /status: "NOT_VERIFIED"/);
  assert.match(v2RoutesSource, /tenant_isolation: "not_verified"/);
  assert.equal(landingSource.includes("Pipeline ที่ทำงานจริง"), false);
  assert.equal(landingSource.includes("ทุก 3 นาที auto-pilot"), false);
  assert.equal(landingSource.includes("แบบเรียลไทม์"), false);
  assert.match(landingSource, /Pipeline Architecture Preview/);
});


test("dashboard, analytics, and showcase expose no fabricated performance or readiness claims", () => {
  const dashboardSource = fs.readFileSync(
    path.join(process.cwd(), "src", "components", "DashboardView.tsx"),
    "utf-8"
  );
  const analyticsSource = fs.readFileSync(
    path.join(process.cwd(), "src", "components", "AnalyticsPerformanceView.tsx"),
    "utf-8"
  );
  const landingSource = fs.readFileSync(
    path.join(process.cwd(), "src", "components", "LandingShowcase.tsx"),
    "utf-8"
  );
  const productPageSource = fs.readFileSync(
    path.join(process.cwd(), "src", "components", "ProductPageShowcase.tsx"),
    "utf-8"
  );

  for (const sample of ["256,400", "18,810", "3,420", "1,284", "42%", "89%"]) {
    assert.equal(dashboardSource.includes(sample), false);
    assert.equal(analyticsSource.includes(sample), false);
  }
  assert.equal(analyticsSource.includes("วิเคราะห์โดย Gemini 3.8 Flash อิงตามพฤติกรรมผู้บริโภคในไทย"), false);
  assert.equal(analyticsSource.includes("โพสต์ช่วงเวลา 12:15 และ 20:45"), false);
  assert.equal(landingSource.includes("ทุก 3 นาที auto-pilot"), false);
  assert.equal(landingSource.includes("Pipeline ที่ทำงานจริง"), false);
  assert.equal(productPageSource.includes("2026-11-07 · Verified"), false);
  assert.equal(productPageSource.includes("RLS สมบูรณ์"), false);
  assert.match(productPageSource, /Source review only/);
});


test("social channel UI does not initiate OAuth or imply provider verification", () => {
  const socialSource = fs.readFileSync(
    path.join(process.cwd(), "src", "components", "SocialMediaManagementView.tsx"),
    "utf-8"
  );
  assert.equal(socialSource.includes("apiClient.functions.oauthLoginUrl"), false);
  assert.equal(socialSource.includes("window.open("), false);
  assert.equal(socialSource.includes("เชื่อมต่อ OAuth ปลอดภัย"), false);
  assert.match(socialSource, /OAuth ปิดใช้งาน/);
  assert.match(socialSource, /API CONNECTED · UNVERIFIED/);
});


test("fleet and automation screens expose read-only state without OAuth or publishing actions", () => {
  const fleetSource = fs.readFileSync(
    path.join(process.cwd(), "src", "components", "FleetAndUsers.tsx"),
    "utf-8"
  );
  const automationSource = fs.readFileSync(
    path.join(process.cwd(), "src", "components", "AutoPilotHub.tsx"),
    "utf-8"
  );

  assert.equal(fleetSource.includes("apiClient"), false);
  assert.equal(fleetSource.includes("window.open"), false);
  assert.equal(fleetSource.includes("oauth_token"), false);
  assert.equal(fleetSource.includes("suwapat787@gmail.com"), false);
  assert.equal(fleetSource.includes("Residential #512"), false);
  assert.match(fleetSource, /OAuth and Fleet Controls · Disabled/);

  assert.equal(automationSource.includes("apiClient"), false);
  assert.equal(automationSource.includes("runAutoPilotCycle"), false);
  assert.equal(automationSource.includes("publishDuePosts"), false);
  assert.equal(automationSource.includes("?? 12"), false);
  assert.equal(automationSource.includes("18:30 น."), false);
  assert.equal(automationSource.includes("?? 4"), false);
  assert.match(automationSource, /Auto-Pilot · Disabled/);
});


test("schedule queue is read-only while publishing and connector setup are disabled", () => {
  const scheduleSource = fs.readFileSync(
    path.join(process.cwd(), "src", "components", "ScheduleQueue.tsx"),
    "utf-8"
  );
  assert.equal(scheduleSource.includes("apiClient"), false);
  assert.equal(scheduleSource.includes("publishDuePosts"), false);
  assert.equal(scheduleSource.includes("connectorToken"), false);
  assert.equal(scheduleSource.includes("window.open"), false);
  assert.match(scheduleSource, /Scheduling and Publishing · Disabled/);
  assert.match(scheduleSource, /Scheduled Post Records · Read Only/);
});


test("pipeline studio and product analysis do not infer product facts from a URL", () => {
  const serverSource = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf-8");
  const pipelineSource = fs.readFileSync(
    path.join(process.cwd(), "src", "components", "PipelineStudio.tsx"),
    "utf-8"
  );

  assert.match(serverSource, /code: "PRODUCT_SOURCE_NOT_VERIFIED"/);
  assert.equal(serverSource.includes("สกัดจาก URL และบริบทสินค้า"), false);
  assert.equal(pipelineSource.includes("apiClient"), false);
  assert.equal(pipelineSource.includes("authenticatedFetch"), false);
  assert.equal(pipelineSource.includes("@suwapat_"), false);
  assert.equal(pipelineSource.includes("฿1,990"), false);
  assert.equal(pipelineSource.includes("MarketplaceAffiliateModal"), false);
  assert.match(pipelineSource, /Pipeline Studio · Read Only/);
});


test("single-owner user profile cannot be deleted through the entity API", () => {
  const serverSource = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf-8");
  assert.match(serverSource, /code: "OWNER_PROFILE_DELETE_DISABLED"/);
});


test("product catalog does not claim provider verification or fabricated commission rates", () => {
  const productSource = fs.readFileSync(
    path.join(process.cwd(), "src", "components", "ProductManagementView.tsx"),
    "utf-8"
  );
  assert.equal(productSource.includes("VERIFIED PRODUCT CATALOG"), false);
  assert.equal(productSource.includes("18.7%"), false);
  assert.match(productSource, /NO VERIFIED PROVIDER DATA/);
  assert.match(productSource, /ไม่มีข้อมูลที่ยืนยันได้/);
});


test("AI Creative Suite starts empty and never substitutes sample media or claims free output", () => {
  const creativeSource = fs.readFileSync(
    path.join(process.cwd(), "src", "components", "AiCreativeSuite.tsx"),
    "utf-8"
  );
  const seriesSource = fs.readFileSync(
    path.join(process.cwd(), "src", "components", "VerticalSeriesStudio.tsx"),
    "utf-8"
  );

  assert.equal(creativeSource.includes("mixkit-"), false);
  assert.equal(creativeSource.includes("tiktok_creator_showcase_1793450028275.jpg"), false);
  assert.equal(creativeSource.includes("fallback_image_url"), false);
  assert.equal(creativeSource.includes("fallback_video_url"), false);
  assert.equal(creativeSource.includes("voom-free-flux-ai"), false);
  assert.equal(creativeSource.includes("สร้างรูปภาพฟรี"), false);
  assert.match(creativeSource, /user_text: liveVoiceInput/);
  assert.equal(seriesSource.includes("saveNovaCreationToFirestore"), false);
  assert.equal(seriesSource.includes("../services/firebase"), false);
  assert.equal(seriesSource.includes("estimated_views"), false);
  assert.match(seriesSource, /Vertical Series Studio · Read Only/);
});


test("Affiliate app has no NOVA Firebase or Firestore integration", () => {
  const appSource = fs.readFileSync(path.join(process.cwd(), "src", "App.tsx"), "utf-8");
  const setupSource = fs.readFileSync(
    path.join(process.cwd(), "src", "components", "SystemSetupModal.tsx"),
    "utf-8"
  );
  const portfolioSource = fs.readFileSync(
    path.join(process.cwd(), "src", "components", "PortfolioLibrary.tsx"),
    "utf-8"
  );
  const seriesSource = fs.readFileSync(
    path.join(process.cwd(), "src", "components", "VerticalSeriesStudio.tsx"),
    "utf-8"
  );
  const serverSource = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf-8");

  assert.equal(appSource.includes("NovaMediaStudio"), false);
  assert.equal(appSource.includes("media_studio"), false);
  assert.equal(appSource.includes("firestore"), false);
  assert.equal(appSource.includes("PROJECT NOVA"), false);
  assert.equal(setupSource.includes("services/firebase"), false);
  assert.equal(setupSource.includes("setup-config"), false);
  assert.equal(portfolioSource.includes("services/firebase"), false);
  assert.equal(portfolioSource.includes("subscribeToUserNovaCreations"), false);
  assert.equal(seriesSource.includes("services/firebase"), false);
  assert.equal(seriesSource.includes("saveNovaCreationToFirestore"), false);
  assert.equal(serverSource.includes("firebase_cloud"), false);
  assert.match(serverSource, /code: "SETUP_CONFIG_MUTATION_DISABLED"/);

  assert.equal(fs.existsSync(path.join(process.cwd(), "src", "components", "NovaMediaStudio.tsx")), false);
  assert.equal(fs.existsSync(path.join(process.cwd(), "src", "services", "firebase.ts")), false);
  assert.equal(fs.existsSync(path.join(process.cwd(), "firebase-applet-config.json")), false);
  assert.equal(fs.existsSync(path.join(process.cwd(), "firestore.rules")), false);
});
