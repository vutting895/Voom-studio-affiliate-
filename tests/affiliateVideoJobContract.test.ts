import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeRenderVideoJobInput } from "../server/affiliateVideo/renderJobContract.ts";

test("accepts a bounded render request using storage asset IDs only", () => {
  const input = normalizeRenderVideoJobInput({
    profile: "vertical_9_16",
    project_id: "project_123",
    scenes: [
      { asset_id: "med_image_1", duration_ms: 4_000 },
      { asset_id: "med_video_2", duration_ms: 5_000, media_kind: "video" },
    ],
    auto_post: false,
    ignored_client_field: "must not be persisted",
  });
  assert.deepEqual(input, {
    schema_version: 1,
    profile: "vertical_9_16",
    project_id: "project_123",
    scenes: [
      { asset_id: "med_image_1", duration_ms: 4_000 },
      { asset_id: "med_video_2", duration_ms: 5_000 },
    ],
    auto_post: false,
  });
});

test("rejects client filesystem paths and public URLs as asset identifiers", () => {
  assert.throws(() => normalizeRenderVideoJobInput({
    profile: "vertical_9_16",
    scenes: [{ asset_id: "/tmp/user.mp4", duration_ms: 4_000 }],
  }), /valid asset_id/);
  assert.throws(() => normalizeRenderVideoJobInput({
    profile: "vertical_9_16",
    scenes: [{ asset_id: "https://example.invalid/video.mp4", duration_ms: 4_000 }],
  }), /valid asset_id/);
});

test("rejects invalid profiles, scene durations, scene counts, and total duration", () => {
  assert.throws(() => normalizeRenderVideoJobInput({
    profile: "cinema",
    scenes: [{ asset_id: "med_1", duration_ms: 4_000 }],
  }), /Unsupported video profile/);
  assert.throws(() => normalizeRenderVideoJobInput({
    profile: "vertical_9_16",
    scenes: [{ asset_id: "med_1", duration_ms: 999 }],
  }), /duration_ms must be between/);
  assert.throws(() => normalizeRenderVideoJobInput({
    profile: "vertical_9_16",
    scenes: Array.from({ length: 13 }, (_, index) => ({ asset_id: `med_${index}`, duration_ms: 1_000 })),
  }), /between 1 and 12/);
  assert.throws(() => normalizeRenderVideoJobInput({
    profile: "vertical_9_16",
    scenes: Array.from({ length: 5 }, (_, index) => ({ asset_id: `med_${index}`, duration_ms: 15_000 })),
  }), /Total render duration/);
});

test("rejects voiceover assets until audio mixing is implemented", () => {
  assert.throws(() => normalizeRenderVideoJobInput({
    profile: "vertical_9_16",
    scenes: [{ asset_id: "med_1", duration_ms: 4_000 }],
    voiceover_asset_id: "med_voice_1",
  }), /Voiceover\/audio mixing is not yet supported/);
});

test("rejects any attempt to enable automatic publishing", () => {
  assert.throws(() => normalizeRenderVideoJobInput({
    profile: "vertical_9_16",
    scenes: [{ asset_id: "med_1", duration_ms: 4_000 }],
    auto_post: true,
  }), /Automatic publishing is disabled/);
  assert.throws(() => normalizeRenderVideoJobInput({
    profile: "vertical_9_16",
    scenes: [{ asset_id: "med_1", duration_ms: 4_000 }],
    auto_publish_immediately: true,
  }), /Automatic publishing is disabled/);
});
