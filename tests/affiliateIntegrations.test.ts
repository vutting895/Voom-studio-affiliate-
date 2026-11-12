import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getAffiliateIntegrationSnapshot,
  getMarketplaceStatus,
  getTikTokPublishingStatus,
  isAllowedAffiliateMarketplace,
} from "../server/affiliateIntegrations/providerStatus.ts";

test("Shopee and Lazada remain the only affiliate sources", () => {
  assert.equal(isAllowedAffiliateMarketplace("shopee"), true);
  assert.equal(isAllowedAffiliateMarketplace("lazada"), true);
  assert.equal(isAllowedAffiliateMarketplace("tiktok"), false);
  assert.equal(isAllowedAffiliateMarketplace("tiktok_shop"), false);
  assert.equal(isAllowedAffiliateMarketplace("tiktok_shop_affiliate"), false);
});

test("marketplace APIs default to manual fallback without verified approval", () => {
  for (const provider of ["shopee", "lazada"] as const) {
    const status = getMarketplaceStatus(provider, {});
    assert.equal(status.status, "MANUAL_FALLBACK");
    assert.deepEqual(status.enabledCapabilities, ["manual_product_link_entry", "manual_report_import"]);
    assert.ok(status.blockedCapabilities.includes("live_commission_sync"));
  }
});

test("an approval flag without a server-side secret reference cannot enable API access", () => {
  const status = getMarketplaceStatus("shopee", { SHOPEE_AFFILIATE_API_APPROVED: "true" });
  assert.equal(status.status, "NOT_CONFIGURED");
  assert.ok(status.blockedCapabilities.includes("official_api_tracking_link"));
});

test("configured marketplace secret reference still requires provider authentication verification", () => {
  const status = getMarketplaceStatus("lazada", {
    LAZADA_AFFILIATE_API_APPROVED: "true",
    LAZADA_AFFILIATE_SECRET_REF: "secret-manager://lazada-affiliate",
  });
  assert.equal(status.status, "PENDING_PLATFORM_APPROVAL");
  assert.ok(status.enabledCapabilities.includes("manual_report_import"));
  assert.ok(status.blockedCapabilities.includes("official_api_product_search"));
});

test("TikTok publishing remains disabled until app, scope, audit and token vault gates pass", () => {
  const status = getTikTokPublishingStatus({});
  assert.equal(status.status, "NOT_CONFIGURED");
  assert.ok(status.enabledCapabilities.includes("manual_export_to_tiktok"));
  assert.ok(status.blockedCapabilities.includes("direct_post"));

  const configured = getTikTokPublishingStatus({
    TIKTOK_CLIENT_KEY: "configured",
    TIKTOK_CLIENT_SECRET: "configured",
    TIKTOK_VIDEO_PUBLISH_SCOPE_APPROVED: "true",
    TIKTOK_TOKEN_VAULT_CONFIGURED: "true",
  });
  assert.equal(configured.status, "PENDING_PLATFORM_APPROVAL");
  assert.ok(configured.blockedCapabilities.includes("scheduled_direct_post"));
});

test("the combined snapshot never enables automated publishing or TikTok Shop Affiliate", () => {
  const snapshot = getAffiliateIntegrationSnapshot({});
  assert.deepEqual(snapshot.excludedSources, ["tiktok_shop_affiliate"]);
  assert.equal(snapshot.automation.directPublishing, false);
  assert.equal(snapshot.automation.scheduledPublishing, false);
  assert.equal(snapshot.automation.manualFallbackAvailable, true);
});
