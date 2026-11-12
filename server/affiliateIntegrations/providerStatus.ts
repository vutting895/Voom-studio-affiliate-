/**
 * Affiliate provider boundary.
 *
 * Shopee and Lazada are the only product/commission sources.
 * TikTok is a marketing/publishing channel only; TikTok Shop Affiliate is excluded.
 * This module intentionally reports capability state only. It never claims a
 * connection from client input and never exposes credentials or token values.
 */

export type AffiliateMarketplace = "shopee" | "lazada";
export type MarketingChannel = "tiktok";
export type IntegrationStatus =
  | "NOT_CONFIGURED"
  | "AWAITING_USER_AUTH"
  | "PENDING_PLATFORM_APPROVAL"
  | "CONNECTED_UNVERIFIED"
  | "CONNECTED_VERIFIED"
  | "DEGRADED"
  | "MANUAL_FALLBACK";

export interface ProviderEnvironment {
  SHOPEE_AFFILIATE_API_APPROVED?: string;
  SHOPEE_AFFILIATE_SECRET_REF?: string;
  LAZADA_AFFILIATE_API_APPROVED?: string;
  LAZADA_AFFILIATE_SECRET_REF?: string;
  TIKTOK_CLIENT_KEY?: string;
  TIKTOK_CLIENT_SECRET?: string;
  TIKTOK_VIDEO_PUBLISH_SCOPE_APPROVED?: string;
  TIKTOK_CONTENT_POSTING_AUDIT_PASSED?: string;
  TIKTOK_TOKEN_VAULT_CONFIGURED?: string;
}

export interface ProviderStatus {
  provider: AffiliateMarketplace | MarketingChannel;
  role: "PRODUCT_AND_COMMISSION_SOURCE" | "MARKETING_AND_PUBLISHING_CHANNEL";
  status: IntegrationStatus;
  enabledCapabilities: string[];
  blockedCapabilities: string[];
  reasons: string[];
}

const enabled = (value: string | undefined) => value?.trim().toLowerCase() === "true";
const present = (value: string | undefined) => Boolean(value?.trim());

export function getMarketplaceStatus(
  provider: AffiliateMarketplace,
  env: ProviderEnvironment = process.env,
): ProviderStatus {
  const approved = provider === "shopee"
    ? enabled(env.SHOPEE_AFFILIATE_API_APPROVED)
    : enabled(env.LAZADA_AFFILIATE_API_APPROVED);
  const secretRef = provider === "shopee"
    ? env.SHOPEE_AFFILIATE_SECRET_REF
    : env.LAZADA_AFFILIATE_SECRET_REF;

  if (!approved) {
    return {
      provider,
      role: "PRODUCT_AND_COMMISSION_SOURCE",
      status: "MANUAL_FALLBACK",
      enabledCapabilities: ["manual_product_link_entry", "manual_report_import"],
      blockedCapabilities: ["official_api_product_search", "official_api_tracking_link", "live_commission_sync"],
      reasons: ["Official affiliate API approval is not verified; use the provider portal and manual report import."],
    };
  }

  if (!present(secretRef)) {
    return {
      provider,
      role: "PRODUCT_AND_COMMISSION_SOURCE",
      status: "NOT_CONFIGURED",
      enabledCapabilities: ["manual_product_link_entry", "manual_report_import"],
      blockedCapabilities: ["official_api_product_search", "official_api_tracking_link", "live_commission_sync"],
      reasons: ["API approval flag is present but the server-side secret reference is missing."],
    };
  }

  return {
    provider,
    role: "PRODUCT_AND_COMMISSION_SOURCE",
    status: "PENDING_PLATFORM_APPROVAL",
    enabledCapabilities: ["manual_product_link_entry", "manual_report_import"],
    blockedCapabilities: ["official_api_product_search", "official_api_tracking_link", "live_commission_sync"],
    reasons: ["Credential reference is configured, but provider authentication and a live read-only API contract test are still required."],
  };
}

export function getTikTokPublishingStatus(
  env: ProviderEnvironment = process.env,
): ProviderStatus {
  const hasApp = present(env.TIKTOK_CLIENT_KEY) && present(env.TIKTOK_CLIENT_SECRET);
  const scopeApproved = enabled(env.TIKTOK_VIDEO_PUBLISH_SCOPE_APPROVED);
  const auditPassed = enabled(env.TIKTOK_CONTENT_POSTING_AUDIT_PASSED);
  const vaultConfigured = enabled(env.TIKTOK_TOKEN_VAULT_CONFIGURED);

  const missing: string[] = [];
  if (!hasApp) missing.push("A registered TikTok Developer App and server-side client credentials are not configured.");
  if (!scopeApproved) missing.push("The video.publish scope has not been verified as approved.");
  if (!vaultConfigured) missing.push("An encrypted, owner-scoped server-side token vault has not been verified.");
  if (!auditPassed) missing.push("TikTok Content Posting API audit status is not verified; public Direct Post must remain disabled.");

  const ready = hasApp && scopeApproved && auditPassed && vaultConfigured;
  return {
    provider: "tiktok",
    role: "MARKETING_AND_PUBLISHING_CHANNEL",
    status: ready ? "CONNECTED_UNVERIFIED" : hasApp ? "PENDING_PLATFORM_APPROVAL" : "NOT_CONFIGURED",
    enabledCapabilities: ["manual_export_to_tiktok"],
    blockedCapabilities: ready
      ? ["automated_direct_post_until_live_oauth_and_creator_consent"]
      : ["oauth_connect", "direct_post", "scheduled_direct_post"],
    reasons: missing.length ? missing : ["App configuration exists, but creator OAuth and end-to-end publishing verification are still required."],
  };
}

/** Rejects TikTok Shop as an affiliate source by design. */
export function isAllowedAffiliateMarketplace(value: unknown): value is AffiliateMarketplace {
  return value === "shopee" || value === "lazada";
}

export function getAffiliateIntegrationSnapshot(env: ProviderEnvironment = process.env) {
  return {
    affiliateSources: [
      getMarketplaceStatus("shopee", env),
      getMarketplaceStatus("lazada", env),
    ],
    marketingChannels: [getTikTokPublishingStatus(env)],
    excludedSources: ["tiktok_shop_affiliate"] as const,
    automation: {
      productDiscovery: false,
      commissionSync: false,
      directPublishing: false,
      scheduledPublishing: false,
      manualFallbackAvailable: true,
    },
  };
}
