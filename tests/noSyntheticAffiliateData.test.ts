import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const serverSource = fs.readFileSync(path.join(rootDir, "server.ts"), "utf8");

function extractRoute(startMarker: string, endMarker: string): string {
  const start = serverSource.indexOf(startMarker);
  assert.notEqual(start, -1, "Missing route marker: " + startMarker);
  const end = serverSource.indexOf(endMarker, start);
  assert.notEqual(end, -1, "Missing route boundary: " + endMarker);
  return serverSource.slice(start, end);
}

test("Affiliate process starts without synthetic project, user, or marketplace product seeds", () => {
  assert.match(serverSource, /let videoProjects: VideoProject\[\] = \[\];/);
  assert.match(serverSource, /let users: UserRecord\[\] = \[\];/);
  assert.match(serverSource, /getPulledAffiliateProducts: \(\) => \[\]/);
  for (const marker of [
    "vp_8849201a",
    "vp_7721904b",
    "vp_5510398c",
    "usr_01",
    "series_916_ceo_01",
    "assets.mixkit.co",
    "prod_shopee_brass_pot",
    "prod_lazada_ergo_chair",
    "Siam Brass Craft",
    "ErgoWork Thailand",
    "SoundFlow Studio",
  ]) {
    assert.doesNotMatch(serverSource, new RegExp(marker.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
});

test("VideoProject creation rejects missing or non-HTTPS product links and does not fabricate product facts", () => {
  const route = extractRoute(
    'app.post(["/api/entities/VideoProject", "/entities/VideoProject"]',
    'app.delete(["/api/entities/VideoProject"'
  );
  assert.match(route, /PRODUCT_LINK_REQUIRED/);
  assert.match(route, /PRODUCT_LINK_INVALID/);
  assert.match(route, /MARKETPLACE_UNVERIFIED/);
  assert.match(route, /host === "lazada\.co\.th"/);
  assert.match(route, /host\.endsWith\("\.lazada\.co\.th"\)/);
  assert.match(route, /host === "shopee\.co\.th"/);
  assert.match(route, /host\.endsWith\("\.shopee\.co\.th"\)/);
  assert.match(route, /!inferredMarketplace/);
  assert.match(route, /req as any\)\.authUser\?\.id/);
  assert.match(route, /created_by_id: ownerId/);
  assert.match(route, /auto_post: false/);
  assert.doesNotMatch(route, /Affiliate Partner|สินค้าใหม่จากลิงก์|฿990|usr_01/);
});

test("legacy in-memory user directory fails closed instead of inventing users", () => {
  const route = extractRoute(
    "const userDirectoryUnavailable:",
    "// Backend Functions"
  );
  assert.match(route, /USER_DIRECTORY_UNAVAILABLE/);
  assert.match(route, /status\(503\)/);
  assert.match(route, /Supabase Auth/);
  assert.doesNotMatch(route, /users\.push|Math\.random|operator@paktakra\.com|usr_01/);
});


test("legacy entity writes and unverified product/render/ideation workflows fail closed", () => {
  const entityGate = extractRoute(
    'app.use("/api/entities",',
    'app.use(express.json'
  );
  assert.match(entityGate, /AFFILIATE_ENTITY_PERSISTENCE_UNAVAILABLE/);
  assert.match(entityGate, /status\(503\)/);

  for (const [start, end, code] of [
    ['app.post("/api/functions/analyzeProduct",', "// 2. POST /api/functions/renderProjectVideo", "PRODUCT_ANALYSIS_UNAVAILABLE"],
    ['app.post("/api/functions/renderProjectVideo",', "// 3. POST /api/functions/publishPost", "VIDEO_RENDER_WORKER_UNAVAILABLE"],
    ['const handleIdeateContentBatch =', "const handleGetIdeationScheduler", "IDEATION_WORKER_UNAVAILABLE"],
    ['const handleUpdateIdeationScheduler =', 'app.get("/api/functions/ideationScheduler"', "IDEATION_SCHEDULER_UNAVAILABLE"],
    ['app.post("/api/ai/generate-image",', "// C. Audio Transcription", "AI_IMAGE_PROVIDER_UNAVAILABLE"],
  ] as const) {
    const route = extractRoute(start, end);
    assert.match(route, new RegExp(code));
    assert.match(route, /status\(503\)/);
  }
});

test("V2 routes do not report fake media, Kaggle jobs, analytics, or verified database isolation", () => {
  const v2Source = fs.readFileSync(path.join(rootDir, "server/v2DomainRoutes.ts"), "utf8");
  const migrationSource = fs.readFileSync(
    path.join(rootDir, "supabase/migrations/20261103110000_affiliate_entity_tables.sql"),
    "utf8"
  );

  assert.match(v2Source, /const automationRules: AutomationRuleRecord\[\] = \[\];/);
  assert.match(v2Source, /const auditLogs: AuditLogRecord\[\] = \[\];/);
  assert.match(v2Source, /status: "NOT_VERIFIED"/);
  assert.match(v2Source, /isolated: false/);
  assert.match(v2Source, /KAGGLE_WORKER_UNAVAILABLE/);
  assert.match(v2Source, /MEDIA_STORAGE_UNAVAILABLE/);
  assert.match(v2Source, /AI_WORKER_UNAVAILABLE/);
  assert.match(v2Source, /ANALYTICS_DATA_UNAVAILABLE/);
  for (const marker of [
    "med_brass_pot_video",
    "kg_job_eval_991",
    "art_thai_voice_lora_v2",
    "viral_potential_score: 88.4",
    "ISOLATED_AND_VERIFIED",
    "usr_01",
  ]) {
    assert.equal(v2Source.includes(marker), false, "Unexpected synthetic/false-readiness marker: " + marker);
  }
  assert.equal(migrationSource.includes("usr_01"), false);
});


test("AI, media, series, and runtime configuration endpoints do not report unverified success", () => {
  assert.match(serverSource, /AI_TRANSCRIPTION_UNAVAILABLE/);
  assert.match(serverSource, /SEARCH_GROUNDING_UNAVAILABLE/);
  assert.match(serverSource, /AI_MUSIC_PROVIDER_UNAVAILABLE/);
  assert.match(serverSource, /AI_LIVE_VOICE_UNAVAILABLE/);
  assert.match(serverSource, /SERIES_GENERATION_UNAVAILABLE/);
  assert.match(serverSource, /SERIES_EXPORT_UNAVAILABLE/);
  assert.match(serverSource, /SYSTEM_CONFIG_PERSISTENCE_UNAVAILABLE/);
  assert.match(serverSource, /let verticalSeriesProjects: VerticalSeriesRecord\[\] = \[\];/);
  assert.match(serverSource, /status: "disabled_pending_zero_cost_provider_review"/);
  assert.match(serverSource, /"legacy_snapshot_only"/);
  assert.match(serverSource, /domain_tables_verified: false/);
  assert.equal(serverSource.includes("fallback_preview"), false);
  assert.equal(serverSource.includes("studio-fallback"), false);
  assert.equal(serverSource.includes("assets.mixkit.co"), false);

  const marketplaceAccountsRoute = extractRoute(
    'app.get("/api/marketplace/accounts"',
    'app.get("/api/marketplace/oauth/url"'
  );
  assert.match(marketplaceAccountsRoute, /MARKETPLACE_ACCOUNT_STATE_UNAVAILABLE/);
  assert.match(marketplaceAccountsRoute, /status\(503\)/);
  const marketplaceLogoutRoute = extractRoute(
    'app.post("/api/marketplace/logout"',
    'app.post("/api/marketplace/pull-products"'
  );
  assert.match(marketplaceLogoutRoute, /MARKETPLACE_ACCOUNT_STATE_UNAVAILABLE/);
  assert.match(marketplaceLogoutRoute, /status\(503\)/);
  assert.match(serverSource, /runtime_config: null/);
  assert.match(serverSource, /getMarketplaceAccounts: \(\) => \(\{\}\)/);
});


test("Frontend surfaces do not render synthetic products, campaigns, approvals, or verified infrastructure claims", () => {
  const read = (relativePath: string) => fs.readFileSync(path.join(rootDir, relativePath), "utf8");
  const app = read("src/App.tsx");
  const products = read("src/components/ProductManagementView.tsx");
  const dashboard = read("src/components/DashboardView.tsx");
  const campaigns = read("src/components/CampaignManagementView.tsx");
  const approvals = read("src/components/AutoPilotWorkflowView.tsx");
  const master = read("src/components/MasterControlDashboard.tsx");
  const publish = read("functions/publishDuePosts.ts");
  const creative = read("src/components/AiCreativeSuite.tsx");

  for (const source of [app, products, dashboard, campaigns, approvals, publish, creative]) {
    for (const marker of [
      "vp_8849201a",
      "Siam Brass Craft",
      "ErgoWork Thailand",
      "prod_shopee_brass_pot",
      "assets.mixkit.co",
    ]) {
      assert.equal(source.includes(marker), false, "Synthetic frontend/runtime marker: " + marker);
    }
  }
  assert.match(app, /INITIAL_DEMO_PROJECTS: VideoProject\[\] = \[\]/);
  assert.match(app, /INITIAL_DEMO_CHANNELS: ChannelConnection\[\] = \[\]/);
  assert.match(products, /INITIAL_PRODUCTS: ProductItem\[\] = \[\]/);
  assert.match(dashboard, /metricsAvailable = false/);
  assert.match(dashboard, /CAMPAIGN_SUMMARY_LIST: CampaignRecord\[\] = \[\]/);
  assert.match(campaigns, /INITIAL_CAMPAIGNS: CampaignRecord\[\] = \[\]/);
  assert.match(campaigns, /Campaign persistence is not configured/);
  assert.match(approvals, /INITIAL_APPROVAL_QUEUE: ApprovalQueueItem\[\] = \[\]/);
  assert.match(approvals, /Audit Trail Not Verified/);
  assert.match(master, /boundaryStatus\?\.status \|\| "NOT_VERIFIED"/);
  assert.equal(master.includes("ISOLATED_AND_VERIFIED"), false);
  assert.equal(publish.includes("assets.mixkit.co"), false);
  assert.equal(creative.includes("assets.mixkit.co"), false);
});
