import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const server = readFileSync(new URL("../server.ts", import.meta.url), "utf8");

function section(startMarker, endMarker) {
  const start = server.indexOf(startMarker);
  const end = server.indexOf(endMarker, start);
  assert.notEqual(start, -1, `Missing start marker: ${startMarker}`);
  assert.notEqual(end, -1, `Missing end marker: ${endMarker}`);
  return server.slice(start, end);
}

const authMiddleware = section(
  'app.use(["/api", "/entities", "/functions", "/oauth", "/auth", "/workflows"]',
  "// Base44 SDK Client Initialization"
);
assert.match(authMiddleware, /auth\.getUser\(match\[1\]\)/);
assert.match(authMiddleware, /VOOM_SINGLE_TENANT_OWNER_ID/);
assert.match(authMiddleware, /status\(401\)/);
assert.match(authMiddleware, /status\(403\)/);
assert.match(authMiddleware, /status\(503\)/);

const publishingGate = section(
  "function isSocialPublishingEnabled(): boolean",
  "async function publishToPlatform("
);
assert.match(publishingGate, /return false/);

const channelStatus = section(
  'app.post("/api/functions/channelStatus"',
  '// Construct OAuth 2.0 Provider Authorization URL'
);
assert.match(channelStatus, /action !== "logout_account"/);
assert.ok(channelStatus.includes("status(503)"));
assert.match(channelStatus, /has_oauth_token: false/);
assert.doesNotMatch(channelStatus, /status: "connected"|session_|oauth_popup|credentials/);

const tokenMap = section(
  "const platformOAuthTokens: Record<string, string> = {};",
  "async function publishToPlatform("
);
assert.ok(!tokenMap.includes("process.env") && !tokenMap.includes("ACCESS_TOKEN"));

const oauthRoutes = section(
  'app.get("/api/oauth/:platform/url"',
  "// ============================================================================\n// 5. Auto-Pilot"
);
assert.match(oauthRoutes, /status\(503\)/);
assert.match(oauthRoutes, /status\(410\)/);
assert.match(oauthRoutes, /state validation/);

const autoPilotRoutes = section(
  'app.get("/api/functions/autoPilotStatus"',
  "// ============================================================================\n// 5B. AI Auto-Content Ideation"
);
assert.match(autoPilotRoutes, /autoPilotState\.enabled = false/);
assert.match(autoPilotRoutes, /auto_pilot_not_ready/);
assert.match(autoPilotRoutes, /status\(503\)/);
assert.doesNotMatch(autoPilotRoutes, /published_url|status:\s*"posted"|total_posts_published\s*\+=/);

const scheduledPublishing = section(
  'app.post("/api/workflows/publishDuePosts"',
  "// 4. POST /api/functions/channelStatus"
);
assert.match(scheduledPublishing, /enabled === true/);
assert.match(scheduledPublishing, /run_now === true/);
assert.match(scheduledPublishing, /scheduled_publishing_not_ready/);
assert.match(scheduledPublishing, /status\(503\)/);
assert.match(scheduledPublishing, /enabled: false/);

console.log("Security regression checks passed: auth owner gate, OAuth fail-closed, and social publishing OFF.");
