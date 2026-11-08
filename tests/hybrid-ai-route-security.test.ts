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

const analyzeStart = serverSource.indexOf('app.post("/api/functions/analyzeProduct"');
const analyzeEnd = serverSource.indexOf('// 2. POST /api/functions/renderProjectVideo', analyzeStart);
const analyzeRoute = serverSource.slice(analyzeStart, analyzeEnd);

test("Affiliate product analysis uses the guarded Gemini provider and fails closed", () => {
  assert.ok(analyzeStart !== -1 && analyzeEnd > analyzeStart);
  assert.match(analyzeRoute, /createGeminiProvider\(\)/);
  assert.match(analyzeRoute, /task: "content_generation"/);
  assert.match(analyzeRoute, /responseMimeType: "application\/json"/);
  assert.match(analyzeRoute, /GEMINI_NOT_CONFIGURED/);
  assert.match(analyzeRoute, /AI_PROVIDER_UNAVAILABLE/);
  assert.match(analyzeRoute, /AI_RESPONSE_INVALID/);
  assert.doesNotMatch(analyzeRoute, /getGenAI\(\)/);
});

test("Affiliate product analysis never invents product facts or enables publishing", () => {
  assert.match(analyzeRoute, /product_facts_verified: false/);
  assert.match(analyzeRoute, /product_brand_verified: false/);
  assert.match(analyzeRoute, /product_price_verified: false/);
  assert.match(analyzeRoute, /key_benefits: \[\]/);
  assert.match(analyzeRoute, /brand: "ยังไม่ยืนยัน"/);
  assert.match(analyzeRoute, /price: "ยังไม่ยืนยัน"/);
  assert.match(analyzeRoute, /auto_post: false/);
  assert.match(analyzeRoute, /created_by_id: ownerId/);
  assert.doesNotMatch(analyzeRoute, /เครื่องชงกาแฟแคปซูล/);
  assert.doesNotMatch(analyzeRoute, /Lazada Mall Official/);
});

test("Affiliate product analysis validates product links, channels, and bounded scene output", () => {
  assert.match(analyzeRoute, /parsedLink\.protocol !== "https:"/);
  assert.match(analyzeRoute, /MARKETPLACE_INVALID/);
  assert.match(analyzeRoute, /CHANNELS_INVALID/);
  assert.match(analyzeRoute, /rawScenes\.length < 2/);
  assert.match(analyzeRoute, /rawScenes\.length > 4/);
  assert.match(analyzeRoute, /duration > 15/);
});
