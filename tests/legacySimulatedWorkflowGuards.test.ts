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

test("AI media endpoints never substitute stock clips or synthetic SVGs as provider output", async () => {
  const source = await readFile(new URL("../server.ts", import.meta.url), "utf8");
  const videoStart = source.indexOf('app.post("/api/ai/generate-video"');
  const imageStart = source.indexOf('app.post("/api/ai/generate-image"');
  assert.ok(videoStart >= 0 && imageStart > videoStart);
  const videoRoute = source.slice(videoStart, imageStart);
  assert.match(videoRoute, /VIDEO_PROVIDER_UNAVAILABLE/);
  assert.match(videoRoute, /VIDEO_PROVIDER_NOT_CONFIGURED/);
  assert.doesNotMatch(videoRoute, /fallback_video_url|mixkit\.co/);

  const imageEnd = source.indexOf('// C. Audio Transcription', imageStart);
  assert.ok(imageEnd > imageStart);
  const imageRoute = source.slice(imageStart, imageEnd);
  assert.match(imageRoute, /IMAGE_PROVIDER_UNAVAILABLE/);
  assert.doesNotMatch(imageRoute, /buildFreeStudioSvgDataUri\(prompt/);
  assert.doesNotMatch(imageRoute, /voom-free-studio-ai/);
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
