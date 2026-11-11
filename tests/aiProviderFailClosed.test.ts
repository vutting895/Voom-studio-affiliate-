import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const serverSource = fs.readFileSync(path.join(rootDir, "server.ts"), "utf8");

function extractRoute(startMarker: string, endMarker: string): string {
  const start = serverSource.indexOf(startMarker);
  assert.notEqual(start, -1, `Missing route marker: ${startMarker}`);
  const end = serverSource.indexOf(endMarker, start);
  assert.notEqual(end, -1, `Missing route boundary: ${endMarker}`);
  return serverSource.slice(start, end);
}

test("AI video endpoint fails closed without a verified zero-cost provider and worker", () => {
  const route = extractRoute(
    'app.post("/api/ai/generate-video"',
    "// Helper: Generate a bespoke high-res Studio Commercial Poster Data-URI"
  );

  assert.match(route, /status\\(503\\)/);
  assert.match(route, /AI_VIDEO_PROVIDER_UNAVAILABLE/);
  assert.doesNotMatch(
    route,
    /getGenAI\\(\\)|ai\\.interactions\\.create|mixkit|Free Preview Mode|Preview Fallback/
  );
});

test("AI chat endpoint fails closed without a verified zero-cost provider", () => {
  const route = extractRoute(
    'app.post("/api/ai/chat"',
    "// E. Google Search Grounding"
  );

  assert.match(route, /status\\(503\\)/);
  assert.match(route, /AI_CHAT_PROVIDER_UNAVAILABLE/);
  assert.doesNotMatch(
    route,
    /getGenAI\\(\\)|ai\\.chats\\.create|Offline Mode|คำแนะนำวางกลยุทธ์ Affiliate|gemini-3\\.1-flash-lite/
  );
});
