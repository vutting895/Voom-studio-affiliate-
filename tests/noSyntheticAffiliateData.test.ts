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
  assert.match(route, /host === "lazada\\.co\\.th"/);
  assert.match(route, /host\.endsWith\("\\.lazada\\.co\\.th"\)/);
  assert.match(route, /host === "shopee\\.co\\.th"/);
  assert.match(route, /host\.endsWith\("\\.shopee\\.co\\.th"\)/);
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
