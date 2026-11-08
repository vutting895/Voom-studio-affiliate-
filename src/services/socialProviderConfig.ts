export type SocialProvider = "tiktok" | "instagram" | "youtube" | "facebook";

export interface SocialProviderConfig {
  id: SocialProvider;
  label: string;
  product: string;
  developerPortal: string;
  documentation: string;
  callbackPath: string;
  initialPermission: string;
  publishingPermission: string;
  setupNote: string;
}

export const SOCIAL_PROVIDER_CONFIG: readonly SocialProviderConfig[] = [
  {
    id: "tiktok",
    label: "TikTok",
    product: "Login Kit (Web)",
    developerPortal: "https://developers.tiktok.com/apps/",
    documentation: "https://developers.tiktok.com/docs/en/login-kit-web",
    callbackPath: "/api/oauth/tiktok/callback",
    initialPermission: "user.info.basic",
    publishingPermission: "video.publish / video.upload (requires product and permission review)",
    setupNote: "Register a TikTok developer app, add Login Kit for Web, then register the exact HTTPS callback URI. Content Posting API access is a separate approval gate.",
  },
  {
    id: "instagram",
    label: "Instagram",
    product: "Instagram API / Instagram Login",
    developerPortal: "https://developers.facebook.com/apps/",
    documentation: "https://developers.facebook.com/docs/instagram-platform/",
    callbackPath: "/api/oauth/instagram/callback",
    initialPermission: "Request only the account identity scopes supported by the selected Instagram login product.",
    publishingPermission: "Request Instagram content publishing permissions only after the account type and API product have been verified.",
    setupNote: "Create a Meta app and select the Instagram API login product appropriate to the account. Publishing is limited by the supported professional-account/API model.",
  },
  {
    id: "youtube",
    label: "YouTube",
    product: "Google OAuth Web Client + YouTube Data API v3",
    developerPortal: "https://console.cloud.google.com/apis/credentials",
    documentation: "https://developers.google.com/youtube/data/guides/authentication",
    callbackPath: "/api/oauth/youtube/callback",
    initialPermission: "openid email (only if account identity is needed)",
    publishingPermission: "https://www.googleapis.com/auth/youtube.upload (request only when the user enables uploads)",
    setupNote: "Create a Google Cloud project, enable YouTube Data API v3, configure an OAuth consent screen and a Web application client, then add the exact HTTPS callback URI.",
  },
  {
    id: "facebook",
    label: "Facebook Page",
    product: "Meta Login + Pages API",
    developerPortal: "https://developers.facebook.com/apps/",
    documentation: "https://developers.facebook.com/docs/facebook-login/",
    callbackPath: "/api/oauth/facebook/callback",
    initialPermission: "Request basic identity only where the chosen Meta login product supports it.",
    publishingPermission: "Request Page discovery/management/publishing permissions only after Page ownership and app review requirements are confirmed.",
    setupNote: "Create a separate Meta app configuration for the Facebook Page workflow. A personal Facebook login alone does not prove Page ownership or publishing access.",
  },
] as const;

/**
 * Build the callback URI from the active application origin. The API host must
 * be the same origin or provide a verified reverse proxy for this path.
 * Only HTTPS is permitted in production; localhost is permitted for development.
 */
export function getSocialCallbackUri(provider: SocialProvider, origin: string): string {
  const config = SOCIAL_PROVIDER_CONFIG.find((item) => item.id === provider);
  if (!config) throw new Error("Unsupported social provider");
  let parsed: URL;
  try { parsed = new URL(origin); }
  catch { throw new Error("A valid application origin is required"); }
  const localHttp = parsed.protocol === "http:" && (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1");
  if (
    (parsed.protocol !== "https:" && !localHttp) ||
    parsed.username || parsed.password || parsed.search || parsed.hash ||
    parsed.pathname !== "/" || origin !== parsed.origin
  ) {
    throw new Error("OAuth callback origin must be a clean HTTPS origin (or localhost for development)");
  }
  return parsed.origin + config.callbackPath;
}