export type SocialPlatform = "tiktok" | "youtube" | "instagram" | "facebook";

export function socialPublishingDisabled(platform: SocialPlatform) {
  return {
    status: "needs_connection" as const,
    error: `Social publishing is disabled until secure ${platform.toUpperCase()} OAuth and tenant-scoped token storage are verified.`,
  };
}

/** Queue-only state used until real provider OAuth and tenant-scoped storage pass review. */
export function queuedSocialPostState() {
  return {
    status: "queued" as const,
    published_url: undefined,
  };
}

/** No social-account state can be asserted by a client-supplied login action. */
export function socialConnectionDisabled() {
  return { status: "needs_connection" as const, connected: false, publishing_enabled: false, error: "Social account connection is disabled until verified provider OAuth and tenant-scoped token storage are implemented." };
}

/** OAuth routes remain closed until state validation, code exchange, and token vault exist. */
export function socialOAuthDisabled() {
  return { status: "disabled" as const, connected: false, publishing_enabled: false, error: "Social OAuth is not configured. No authorization code or client-supplied token is accepted." };
}


/** Safe read-only status payload while social OAuth and account ownership remain disabled. */
export function readOnlySocialChannelStatus() {
  return {
    channels: [],
    auto_pilot_interval_minutes: 0,
    chrome_server_nodes: 0,
    active_residential_proxies: 0,
    publishing_enabled: false,
  };
}
