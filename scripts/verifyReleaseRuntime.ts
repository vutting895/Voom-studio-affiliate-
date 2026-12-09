import {
  AFFILIATE_ENTITY_TABLES,
  checkAffiliatePersistence,
  isAffiliatePersistenceConfigured,
  verifyAffiliateEntityTables,
} from "../server/affiliatePersistence.ts";

async function verifyReleaseRuntime() {
  const nodeEnv = process.env.NODE_ENV || "production";
  const configured = isAffiliatePersistenceConfigured();

  console.log(
    `[voom-release-check] verifying runtime (NODE_ENV=${nodeEnv}, supabase_configured=${configured})`
  );

  if (nodeEnv === "production" && !configured) {
    console.error(
      "[voom-release-check] FAILED: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required in production."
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
