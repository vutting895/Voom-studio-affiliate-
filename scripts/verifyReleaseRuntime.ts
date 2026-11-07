import {
  AFFILIATE_ENTITY_TABLES,
  checkAffiliatePersistence,
  isAffiliatePersistenceConfigured,
  verifyAffiliateEntityTables,
} from "../server/affiliatePersistence.ts";

async function verifyReleaseRuntime() {
  const nodeEnv = process.env.NODE_ENV || "production";
  const configured = isAffiliatePersistenceConfigured();
  const publicSupabaseUrl = (process.env.VITE_SUPABASE_URL || "").trim();
  const publicSupabaseKey = (process.env.VITE_SUPABASE_PUBLISHABLE_KEY || "").trim();
  const runtimeSupabaseUrl = (process.env.SUPABASE_URL || "").trim();
  const runtimeAuthApiKey = (
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ""
  ).trim();
  const workspaceOwnerId = (process.env.SUPABASE_OWNER_USER_ID || "").trim();
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  let validPublicSupabaseUrl = false;
  let validRuntimeSupabaseUrl = false;
  try {
    validPublicSupabaseUrl = new URL(publicSupabaseUrl).protocol === "https:";
  } catch {
    validPublicSupabaseUrl = false;
  }
  try {
    validRuntimeSupabaseUrl = new URL(runtimeSupabaseUrl).protocol === "https:";
  } catch {
    validRuntimeSupabaseUrl = false;
  }

  console.log(
    `[voom-release-check] verifying runtime (NODE_ENV=${nodeEnv}, supabase_configured=${configured}, public_supabase_configured=${Boolean(publicSupabaseUrl && publicSupabaseKey)}, auth_configured=${Boolean(runtimeAuthApiKey && uuidPattern.test(workspaceOwnerId))})`
  );

  if (nodeEnv === "production" && (!publicSupabaseUrl || !publicSupabaseKey || !validPublicSupabaseUrl)) {
    console.error(
      "[voom-release-check] FAILED: VITE_SUPABASE_URL (HTTPS) and VITE_SUPABASE_PUBLISHABLE_KEY must be supplied as public image build arguments."
    );
    process.exit(1);
  }

  if (nodeEnv === "production" && (!validRuntimeSupabaseUrl || !configured)) {
    console.error(
      "[voom-release-check] FAILED: HTTPS SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required in production."
    );
    process.exit(1);
  }

  if (nodeEnv === "production" && (!runtimeAuthApiKey || !uuidPattern.test(workspaceOwnerId))) {
    console.error(
      "[voom-release-check] FAILED: SUPABASE_PUBLISHABLE_KEY (or SUPABASE_ANON_KEY) and a valid SUPABASE_OWNER_USER_ID UUID are required for the single-owner API gate."
    );
    process.exit(1);
  }

  if (configured) {
    const health = await checkAffiliatePersistence();
    if (!health.reachable) {
      console.error(
        "[voom-release-check] FAILED: Supabase persistence is configured but unreachable during release check."
      );
      process.exit(1);
    }
    await verifyAffiliateEntityTables();
    console.log(
      `[voom-release-check] OK: Supabase persistence reachable (hasSnapshot=${health.hasSnapshot}, verifiedEntityTables=${AFFILIATE_ENTITY_TABLES.length})`
    );
  } else {
    console.log(
      "[voom-release-check] OK: Non-production release verification passed."
    );
  }
}

verifyReleaseRuntime().catch((err) => {
  console.error("[voom-release-check] Unexpected error:", err);
  process.exit(1);
});
