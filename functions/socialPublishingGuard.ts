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


/** Manual and scheduled publishing workflow stays disabled until the OAuth release gates pass. */
export function socialWorkflowDisabled() {
  return {
    enabled: false as const,
    publishing_enabled: false as const,
    status: "disabled" as const,
    error: "Scheduled and manual publishing workflows are disabled until verified provider OAuth, tenant ownership, and secure token storage are implemented.",
  };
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

export type SocialChannelRecord = {
  id: string;
  platform: SocialPlatform;
  status: "connected" | "needs_connection";
  [key: string]: unknown;
};

/** Read-only channel status used by initial app hydration. */
export function readSocialChannelStatus<T extends SocialChannelRecord>(channels: T[]) {
  return {
    channels: channels.map((channel) => {
      const {
        access_token: _accessToken,
        refresh_token: _refreshToken,
        oauth_token: _oauthToken,
        token: _token,
        ...safeChannel
      } = channel as T & {
        access_token?: unknown;
        refresh_token?: unknown;
        oauth_token?: unknown;
        token?: unknown;
      };
      return { ...safeChannel, has_oauth_token: false };
    }),
    publishing_enabled: false as const,
  };
}

/** Only logout is accepted; client assertions can never create a connection. */
export function applySocialChannelAction<T extends SocialChannelRecord>(
  channels: T[], action: unknown, platform?: unknown, channelId?: unknown
) {
  if (action !== "logout_account") return null;
  return channels.map((channel) => {
    if ((platform && channel.platform === platform) || (channelId && channel.id === channelId)) {
      return { ...channel, status: "needs_connection" as const, auth_method: undefined, last_login_at: undefined };
    }
    return channel;
  });
}

/** Shared constructor used by actual Auto-Pilot and ideation post creation. */
export function createQueuedSocialPost<T extends Record<string, unknown>>(post: T) {
  return { ...post, ...queuedSocialPostState() };
}


/**
 * Testable publishing boundary shared by legacy server publisher routes.
 * The callback represents the external provider operation and must never run
 * until OAuth, tenant ownership, and token storage have passed the release gates.
 */
export async function guardedSocialPublish<T>(
  platform: SocialPlatform,
  _post: T,
  _providerPublish?: () => Promise<unknown>
) {
  return socialPublishingDisabled(platform);
}

/**
 * Shared orchestration for Auto-Pilot and ideation. Immediate-publish requests
 * are deliberately ignored while the publishing gate is closed.
 */
export function queueSocialPostForWorkflow<T extends Record<string, unknown>>(
  post: T,
  _workflow: "auto-pilot" | "ideation",
  _publishImmediately: boolean,
  _providerPublish?: () => Promise<unknown>
) {
  return createQueuedSocialPost(post);
}
