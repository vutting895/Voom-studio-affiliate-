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

test("Affiliate AI text routes share one per-owner limiter after owner authentication and before JSON parsing", () => {
  const apiGate = serverSource.indexOf('app.use("/api", ownerApiGate);');
  const rateGuard = serverSource.indexOf("const affiliateTextAiRateGuard");
  const rateMount = serverSource.indexOf('"/api/ai/search-grounding"', rateGuard);
  const parser = serverSource.indexOf('app.use(express.json({ limit: "10mb" }));');
  assert.ok(apiGate !== -1 && rateGuard > apiGate);
  assert.ok(rateMount > rateGuard);
  assert.ok(parser > rateMount);
  assert.match(serverSource.slice(rateGuard, parser), /affiliateTextAiLimiter\.acquire\(ownerId\)/);
  assert.match(serverSource.slice(rateGuard, parser), /AI_TEXT_RATE_LIMITED/);
  assert.match(serverSource.slice(rateGuard, parser), /Retry-After/);
  assert.match(serverSource.slice(rateGuard, parser), /analyzeProduct/);
  assert.match(serverSource.slice(rateGuard, parser), /runAutoPilotCycle/);
  assert.match(serverSource.slice(rateGuard, parser), /search-grounding/);
  assert.match(serverSource.slice(rateGuard, parser), /ai\/chat/);
  assert.match(serverSource.slice(rateGuard, parser), /generate-video/);
  assert.match(serverSource.slice(rateGuard, parser), /generate-image/);
  assert.match(serverSource.slice(rateGuard, parser), /transcribe/);
  assert.match(serverSource.slice(rateGuard, parser), /generate-music/);
  assert.match(serverSource.slice(rateGuard, parser), /live-voice/);
  assert.doesNotMatch(chatRoute, /chatRequestLimiter/);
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

const groundingStart = serverSource.indexOf('app.post("/api/ai/search-grounding"');
const groundingEnd = serverSource.indexOf("// Helper: Synthesize a playable stereo commercial BGM WAV Data-URI", groundingStart);
const groundingRoute = serverSource.slice(groundingStart, groundingEnd);

test("Affiliate search grounding never fabricates market findings or homepage citations", () => {
  assert.ok(groundingStart !== -1 && groundingEnd > groundingStart);
  assert.match(groundingRoute, /SEARCH_GROUNDING_UNAVAILABLE/);
  assert.match(groundingRoute, /res\.status\(503\)/);
  assert.match(groundingRoute, /sources: \[\]/);
  assert.doesNotMatch(groundingRoute, /getGenAI\(\)/);
  assert.doesNotMatch(groundingRoute, /ยอดค้นหาพุ่ง/);
  assert.doesNotMatch(groundingRoute, /shop\.tiktok\.com/);
});

test("Affiliate product analysis only updates a project owned by the authenticated tenant", () => {
  assert.match(analyzeRoute, /const ownerId = \(req as any\)\.tenantId as string \| undefined/);
  assert.match(analyzeRoute, /p\.id === projectId && p\.created_by_id === ownerId/);
  assert.match(analyzeRoute, /created_by_id: ownerId/);
});

const transcriptionStart = serverSource.indexOf('app.post("/api/ai/transcribe-audio"');
const transcriptionEnd = serverSource.indexOf("// Shopee & Lazada Affiliate Auto-Pull Store & Endpoints", transcriptionStart);
const transcriptionRoute = serverSource.slice(transcriptionStart, transcriptionEnd);

test("Affiliate audio transcription fails closed instead of returning a fabricated transcript", () => {
  assert.ok(transcriptionStart !== -1 && transcriptionEnd > transcriptionStart);
  assert.match(transcriptionRoute, /AUDIO_TRANSCRIPTION_UNAVAILABLE/);
  assert.match(transcriptionRoute, /res\.status\(503\)/);
  assert.match(transcriptionRoute, /transcript: null/);
  assert.match(transcriptionRoute, /hooks_extracted: \[\]/);
  assert.doesNotMatch(transcriptionRoute, /หยุดเลื่อนก่อน/);
  assert.doesNotMatch(transcriptionRoute, /model_used: "gemini/);
});
