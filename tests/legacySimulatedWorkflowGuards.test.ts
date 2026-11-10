import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("legacy affiliate generation routes fail closed instead of returning sample content as generated", async () => {
  const source = await readFile(new URL("../server.ts", import.meta.url), "utf8");

  const analyzeStart = source.indexOf('app.post("/api/functions/analyzeProduct"');
  const renderStart = source.indexOf('app.post("/api/functions/renderProjectVideo"');
  const publishStart = source.indexOf('app.post("/api/functions/publishPost"');
  assert.ok(analyzeStart >= 0 && renderStart > analyzeStart && publishStart > renderStart);

  const analyzeRoute = source.slice(analyzeStart, renderStart);
  const renderRoute = source.slice(renderStart, publishStart);
  assert.match(analyzeRoute, /status\(503\)/);
  assert.match(analyzeRoute, /PRODUCT_ANALYSIS_UNAVAILABLE/);
  assert.doesNotMatch(analyzeRoute, /Shopee Preferred\+|Lazada Mall Official|฿1,290/);
  assert.match(renderRoute, /status\(503\)/);
  assert.match(renderRoute, /VIDEO_RENDERING_UNAVAILABLE/);
  assert.doesNotMatch(renderRoute, /assets\.mixkit\.co|sampleVideos|status:\s*"ready"/);
});

test("content ideation cannot create sample projects or pretend to render videos", async () => {
  const source = await readFile(new URL("../server.ts", import.meta.url), "utf8");
  const ideationStart = source.indexOf("async function executeContentIdeationBatch(");
  const ideationEnd = source.indexOf("const handleIdeateContentBatch =", ideationStart);
  assert.ok(ideationStart >= 0 && ideationEnd > ideationStart);
  const implementation = source.slice(ideationStart, ideationEnd);
  assert.match(implementation, /statusCode:\s*503/);
  assert.match(implementation, /CONTENT_IDEATION_UNAVAILABLE/);
  assert.doesNotMatch(implementation, /sampleVideos|renderedVideoUrl|created_projects/);
});

test("vertical series generation cannot return sample video URLs as rendered episodes", async () => {
  const source = await readFile(new URL("../server.ts", import.meta.url), "utf8");
  const seriesStart = source.indexOf('app.post("/api/series/generate"');
  const exportStart = source.indexOf('app.post("/api/series/:seriesId/export-to-pipeline"', seriesStart);
  assert.ok(seriesStart >= 0 && exportStart > seriesStart);
  const route = source.slice(seriesStart, exportStart);
  assert.match(route, /status\(503\)/);
  assert.match(route, /SERIES_GENERATION_UNAVAILABLE/);
  assert.doesNotMatch(route, /sampleVideos|mixkit\.co|status:\s*"rendered"/);
});

test("AI media endpoints fail closed without making provider calls", async () => {
  const source = await readFile(new URL("../server.ts", import.meta.url), "utf8");
  const videoStart = source.indexOf('app.post("/api/ai/generate-video"');
  const imageStart = source.indexOf('app.post("/api/ai/generate-image"');
  const transcribeStart = source.indexOf('app.post("/api/ai/transcribe"');
  assert.ok(videoStart >= 0 && imageStart > videoStart && transcribeStart > imageStart);
  const videoRoute = source.slice(videoStart, imageStart);
  const imageRoute = source.slice(imageStart, transcribeStart);
  assert.match(videoRoute, /VIDEO_PROVIDER_DISABLED/);
  assert.match(imageRoute, /IMAGE_PROVIDER_DISABLED/);
  assert.match(videoRoute + imageRoute, /provider_calls_disabled:\s*true/);
  assert.doesNotMatch(source, /GoogleGenAI|getGenAI\(|generateContent\(|image\.pollinations\.ai/);
});

test("legacy audio transcription and series listing expose no canned or seeded records", async () => {
  const source = await readFile(new URL("../server.ts", import.meta.url), "utf8");
  const transcriptionStart = source.indexOf('app.post("/api/ai/transcribe-audio"');
  const marketplaceStart = source.indexOf("// Shopee & Lazada Affiliate Auto-Pull Store", transcriptionStart);
  assert.ok(transcriptionStart >= 0 && marketplaceStart > transcriptionStart);
  const transcriptionRoute = source.slice(transcriptionStart, marketplaceStart);
  assert.match(transcriptionRoute, /AUDIO_TRANSCRIPTION_UNAVAILABLE/);
  assert.doesNotMatch(transcriptionRoute, /สวัสดีค่ะทุกคน|hooks_extracted|captions_srt/);

  assert.match(source, /let verticalSeriesProjects:\s*VerticalSeriesRecord\[\]\s*=\s*\[\]\s*;/);
  assert.doesNotMatch(source, /series_916_ceo_01/);
});

test("server boot state contains no demo projects, fake users, or hardcoded trend products", async () => {
  const source = await readFile(new URL("../server.ts", import.meta.url), "utf8");
  assert.match(source, /let videoProjects:\s*VideoProject\[\]\s*=\s*\[\]\s*;/);
  assert.match(source, /let users:\s*UserRecord\[\]\s*=\s*\[\]\s*;/);
  assert.match(source, /const dailyTrendIdeationPool:\s*any\[\]\s*=\s*\[\]\s*;/);
  assert.doesNotMatch(source, /vp_8849201a|vp_7721904b|vp_5510398c|ops\.alpha@paktakra\.com|content\.beta@paktakra\.com|CoolJet Thailand|BrewCraft Studio/);
  assert.doesNotMatch(source, /created_by_id:\s*[^,]*usr_01/);
});

test("AI media routes are registered only once and cannot fall through to stock media handlers", async () => {
  const source = await readFile(new URL("../server.ts", import.meta.url), "utf8");
  assert.equal((source.match(/app\.post\("\/api\/ai\/generate-image"/g) || []).length, 1);
  assert.equal((source.match(/app\.post\("\/api\/ai\/generate-video"/g) || []).length, 1);
  assert.doesNotMatch(source, /assets\.mixkit\.co|studio-fallback|Studio Synth Engine|buildSynthesizedMusicWavDataUri/);
});

test("restore endpoints cannot fabricate projects or scheduled posts for unknown IDs", async () => {
  const source = await readFile(new URL("../server.ts", import.meta.url), "utf8");
  const videoStart = source.indexOf('app.put(["/api/entities/VideoProject/:id/restore"');
  const postStart = source.indexOf('app.put(["/api/entities/ScheduledPost/:id/restore"');
  const userStart = source.indexOf('// User Endpoints');
  assert.ok(videoStart >= 0 && postStart > videoStart && userStart > postStart);
  const videoRestore = source.slice(videoStart, postStart);
  const postRestore = source.slice(postStart, userStart);
  assert.match(videoRestore, /VIDEO_PROJECT_NOT_ARCHIVED/);
  assert.match(postRestore, /SCHEDULED_POST_NOT_ARCHIVED/);
  assert.doesNotMatch(videoRestore, /restored-affiliate-product|usr_01/);
  assert.doesNotMatch(postRestore, /vp_01|usr_01|20:30/);
});

test("AI chat, market research, music, and live voice are disabled under zero-cost policy", async () => {
  const source = await readFile(new URL("../server.ts", import.meta.url), "utf8");
  const searchStart = source.indexOf('app.post("/api/ai/search-grounding"');
  const musicStart = source.indexOf('app.post("/api/ai/generate-music"');
  const liveStart = source.indexOf('app.post("/api/ai/live-voice"');
  const flyStart = source.indexOf("// Fly.io Read-Only MCP Connector", liveStart);
  const chatStart = source.indexOf('app.post("/api/ai/chat"');
  assert.ok(chatStart >= 0 && searchStart > chatStart && musicStart > searchStart && liveStart > musicStart && flyStart > liveStart);
  const chatRoute = source.slice(chatStart, searchStart);
  const searchRoute = source.slice(searchStart, musicStart);
  const musicRoute = source.slice(musicStart, liveStart);
  const liveRoute = source.slice(liveStart, flyStart);
  assert.match(chatRoute, /AI_PROVIDER_DISABLED/);
  assert.match(searchRoute, /MARKET_RESEARCH_DISABLED/);
  assert.match(musicRoute, /MUSIC_PROVIDER_DISABLED/);
  assert.match(liveRoute, /LIVE_VOICE_DISABLED/);
  assert.match(chatRoute + searchRoute + musicRoute + liveRoute, /provider_calls_disabled:\s*true/);
});
test("persisted legacy projects and posts are normalized before serving", async () => {
  const source = await readFile(new URL("../server.ts", import.meta.url), "utf8");
  assert.match(source, /function normalizeUnverifiedVideoProject\(/);
  assert.match(source, /function normalizeUnverifiedScheduledPost\(/);
  assert.match(source, /persistedState\.videoProjects as VideoProject\[\]\)\.filter\(\(project\) => !LEGACY_DEMO_VIDEO_PROJECT_IDS\.has\(project\.id\)\)\.map\(normalizeUnverifiedVideoProject\)/);
  assert.match(source, /persistedState\.scheduledPosts as ScheduledPost\[\]\)\.filter\(\(post\) => !LEGACY_DEMO_VIDEO_PROJECT_IDS\.has\(post\.project_id\)\)\.map\(normalizeUnverifiedScheduledPost\)/);
  assert.match(source, /videoProjects\.unshift\(normalizeUnverifiedVideoProject\(rp as VideoProject\)\)/);
  assert.match(source, /scheduledPosts\.unshift\(normalizeUnverifiedScheduledPost\(sp as ScheduledPost\)\)/);
  assert.match(source, /auto_post:\s*false/);
  assert.match(source, /Legacy media completion is unverified/);
});

test("project and post mutations cannot claim auto-publish, rendered, queued, or published states", async () => {
  const source = await readFile(new URL("../server.ts", import.meta.url), "utf8");
  assert.doesNotMatch(source, /vp_01|sp_01|created_by_id:\s*[^,]*usr_01/);
  assert.match(source, /created_by_id:\s*\(req as any\)\.tenantId/);
  assert.match(source, /const safeRecord = normalizeUnverifiedVideoProject\(newRecord\)/);
  assert.match(source, /const safePost = normalizeUnverifiedScheduledPost\(newPost\)/);
  assert.match(source, /status:\s*"needs_connection"/);
  assert.match(source, /auto_post:\s*false/);
});

test("runtime Git sync cannot initialize, stage, or commit to the runtime branch", async () => {
  const source = await readFile(new URL("../server.ts", import.meta.url), "utf8");
  const syncStart = source.indexOf('app.post("/api/git/sync"');
  const syncEnd = source.indexOf("//", syncStart);
  assert.ok(syncStart >= 0 && syncEnd > syncStart);
  const route = source.slice(syncStart, syncEnd);
  assert.match(route, /GIT_SYNC_DISABLED_PR_ONLY/);
  assert.match(route, /status\(409\)/);
  assert.doesNotMatch(route, /execSync|git init|git add|git commit|git push/);
});

test("legacy normalization preserves previous status and media/publication references for audit", async () => {
  const source = await readFile(new URL("../server.ts", import.meta.url), "utf8");
  const projectNormalizerStart = source.indexOf("function normalizeUnverifiedVideoProject(");
  const postNormalizerStart = source.indexOf("function normalizeUnverifiedScheduledPost(");
  const usersStart = source.indexOf("let users: UserRecord[]");
  assert.ok(projectNormalizerStart >= 0 && postNormalizerStart > projectNormalizerStart && usersStart > postNormalizerStart);
  const projectNormalizer = source.slice(projectNormalizerStart, postNormalizerStart);
  const postNormalizer = source.slice(postNormalizerStart, usersStart);
  assert.match(projectNormalizer, /legacy_status:\s*mustDowngrade\s*\?\s*\(project\.legacy_status\s*\|\|\s*project\.status\)/);
  assert.match(projectNormalizer, /hasUnverifiedMedia\s*=\s*typeof project\.video_url/);
  assert.match(projectNormalizer, /video_url:\s*hasUnverifiedMedia\s*\?\s*undefined/);
  assert.match(projectNormalizer, /legacy_video_url:\s*hasUnverifiedMedia\s*&&\s*project\.video_url/);
  assert.match(projectNormalizer, /verification_status:\s*mustDowngrade\s*\?\s*"not_verified"/);
  assert.match(postNormalizer, /historical_published_url:\s*post\.published_url/);
  assert.match(postNormalizer, /hasUnverifiedMedia\s*=\s*typeof post\.video_url/);
  assert.match(postNormalizer, /video_url:\s*hasUnverifiedMedia\s*\?\s*undefined/);
  assert.match(postNormalizer, /legacy_video_url:\s*hasUnverifiedMedia\s*&&\s*post\.video_url/);
  assert.match(postNormalizer, /legacy_status:\s*mustDowngrade\s*\?\s*\(post\.legacy_status\s*\|\|\s*post\.status\)/);
  assert.match(postNormalizer, /published_url:\s*undefined/);
});
