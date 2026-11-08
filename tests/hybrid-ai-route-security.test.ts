import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { isPublicApiRoute } from "../server/apiAccessPolicy.ts";

const serverSource = await readFile(new URL("../server.ts", import.meta.url), "utf8");
const chatStart = serverSource.indexOf('app.post("/api/ai/chat"');
const chatEnd = serverSource.indexOf('// E. Google Search Grounding', chatStart);
const chatRoute = serverSource.slice(chatStart, chatEnd);

test("Affiliate chat is behind the global Supabase Auth and configured-owner gate", () => {
  const apiGate = serverSource.indexOf('app.use("/api", ownerApiGate);');
  const chatRoutePosition = serverSource.indexOf('app.post("/api/ai/chat"');
  assert.notEqual(apiGate, -1);
  assert.ok(apiGate < chatRoutePosition);
  assert.equal(isPublicApiRoute("POST", "/ai/chat"), false);
  assert.equal(isPublicApiRoute("GET", "/ai/chat"), false);
});

test("Affiliate chat does not accept a caller-selected model or system persona", () => {
  assert.match(chatRoute, /const selectedModel = "gemini-3\.8-flash"/);
  assert.doesNotMatch(chatRoute, /req\.body\s*\|\|\s*\{\s*model/);
  assert.doesNotMatch(chatRoute, /role_persona/);
  assert.match(chatRoute, /systemInstruction:/);
});

test("Affiliate chat validates bounded conversation structure before provider use", () => {
  assert.match(chatRoute, /Array\.isArray\(messages\)/);
  assert.match(chatRoute, /messages\.length > 20/);
  assert.match(chatRoute, /serializedConversation = JSON\.stringify/);
  assert.match(chatRoute, /serializedConversation\.length > 24_000/);
  assert.match(chatRoute, /8_000/);
  assert.match(chatRoute, /24_000/);
  assert.match(chatRoute, /AI_PROVIDER_UNAVAILABLE/);
});

test("Affiliate chat applies a per-owner request and concurrency guard", () => {
  assert.match(chatRoute, /chatRequestLimiter\.acquire/);
  assert.match(chatRoute, /Retry-After/);
  assert.match(chatRoute, /AI_CHAT_RATE_LIMITED/);
});


test("Affiliate chat fails closed with 503 when Gemini Authorization Key is absent", () => {
  assert.match(chatRoute, /res\.status\(503\)\.json/);
  assert.match(chatRoute, /GEMINI_NOT_CONFIGURED/);
  assert.match(chatRoute, /publishing_enabled: false/);
});
