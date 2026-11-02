export type SocialPlatform = "tiktok" | "youtube" | "instagram" | "facebook";

export function socialPublishingDisabled(platform: SocialPlatform) {
  return {
    status: "needs_connection" as const,
    error: `Social publishing is disabled until secure ${platform.toUpperCase()} OAuth and tenant-scoped token storage are verified.`,
  };
}
