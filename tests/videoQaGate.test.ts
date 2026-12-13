import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  createGeminiVideoQaAdapter,
  getBlockedVideoQaEpisodeNumbers,
  isEpisodeReadyForApproval,
  isSampleVideoUrl,
  isTrustedVideoAssetUri,
  isVideoQaEvidenceValid,
  type VideoQaEvidence,
} from "../functions/videoQaGate.ts";

const sha = "a".repeat(64);
const baseEvidence: VideoQaEvidence = {
  schema_version: "1.0.0",
  status: "passed",
  provider: "gemini",
  model: "gemini-3.8-flash",
  interaction_id: "interaction-test-001",
  prompt_version: "voom-affiliate-video-qa-1.0.0",
  video_sha256: sha,
  reviewed_at: "2026-12-12T00:00:00.000Z",
  summary: "ภาพ เสียง และข้อความตรงกับ brief ที่อนุมัติ",
  findings: [],
};

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const serverSource = fs.readFileSync(path.join(repoRoot, "server.ts"), "utf8");

test("server keeps Gemini QA disabled by default and gates export before mutation", () => {
  const qaStart = serverSource.indexOf('app.post("/api/series/:seriesId/episodes/:episodeNumber/video-qa"');
  const exportStart = serverSource.indexOf('app.post("/api/series/:seriesId/export-to-pipeline"');
  assert.notEqual(qaStart, -1);
  assert.notEqual(exportStart, -1);
  const qaRoute = serverSource.slice(qaStart, exportStart);
  assert.ok(qaRoute.indexOf("VOOM_GEMINI_VIDEO_QA_ENABLED") < qaRoute.indexOf("getGenAI()"));
  assert.match(qaRoute, /VIDEO_QA_PROVIDER_DISABLED/);
  const exportRoute = serverSource.slice(exportStart);
  const gateIndex = exportRoute.indexOf("getBlockedVideoQaEpisodeNumbers");
  const mutationIndex = exportRoute.indexOf("videoProjects.unshift");
  assert.ok(gateIndex >= 0 && mutationIndex > gateIndex);
  assert.match(exportRoute, /VIDEO_QA_REQUIRED/);
});

test("sample stock footage is never eligible for Approval", () => {
  const sample = "https://assets.mixkit.co/videos/preview/sample.mp4";
  assert.equal(isSampleVideoUrl(sample), true);
  assert.equal(isEpisodeReadyForApproval({
    video_origin: "sample",
    video_url: sample,
    video_asset_uri: "gs://voom-dev/video.mp4",
    video_sha256: sha,
    video_qa: baseEvidence,
  }), false);
});

test("Approval requires a trusted GCS asset, playable non-sample URL, and matching passed evidence", () => {
  assert.equal(isEpisodeReadyForApproval({
    video_origin: "generated",
    video_url: "https://storage.googleapis.com/voom-dev/video.mp4?signature=test",
    video_asset_uri: "gs://voom-dev/video.mp4",
    video_sha256: sha,
    video_qa: baseEvidence,
  }), true);
});

test("media without server-attested generated or uploaded provenance is blocked", () => {
  assert.equal(isEpisodeReadyForApproval({
    video_url: "https://storage.googleapis.com/voom-dev/unattributed.mp4",
    video_asset_uri: "gs://voom-dev/unattributed.mp4",
    video_sha256: sha,
    video_qa: baseEvidence,
  }), false);
});

test("QA evidence is rejected when the video hash does not match", () => {
  assert.equal(isVideoQaEvidenceValid(baseEvidence, "b".repeat(64)), false);
});

test("failed, review, or severe findings cannot pass the gate", () => {
  assert.equal(isVideoQaEvidenceValid({ ...baseEvidence, status: "failed" }, sha), false);
  assert.equal(isVideoQaEvidenceValid({ ...baseEvidence, status: "needs_review" }, sha), false);
  assert.equal(isVideoQaEvidenceValid({
    ...baseEvidence,
    findings: [{ category: "claims", severity: "high", detail: "Unsupported product claim" }],
  }, sha), false);
  assert.equal(isVideoQaEvidenceValid({
    ...baseEvidence,
    findings: [{ category: "claims", severity: "medium", detail: "Unverified durability claim" }],
  }, sha), false);
});

test("only Google Cloud Storage asset URIs are accepted; arbitrary URLs are rejected", () => {
  assert.equal(isTrustedVideoAssetUri("gs://voom-dev/video.mp4"), true);
  assert.equal(isTrustedVideoAssetUri("https://example.com/video.mp4"), false);
  assert.equal(isTrustedVideoAssetUri("file:///tmp/video.mp4"), false);
});

test("export preflight reports every episode without complete QA evidence", () => {
  const blocked = getBlockedVideoQaEpisodeNumbers([
    { episode_number: 1, video_origin: "sample", video_url: "https://assets.mixkit.co/sample.mp4", video_asset_uri: "gs://voom-dev/1.mp4", video_sha256: sha, video_qa: baseEvidence },
    { episode_number: 2, video_origin: "generated", video_url: "https://storage.googleapis.com/voom-dev/2.mp4", video_asset_uri: "gs://voom-dev/2.mp4", video_sha256: sha, video_qa: baseEvidence },
    { episode_number: 3, video_origin: "generated", video_url: "https://storage.googleapis.com/voom-dev/3.mp4", video_asset_uri: "gs://voom-dev/3.mp4", video_sha256: sha, video_qa: { ...baseEvidence, video_sha256: "b".repeat(64) } },
  ]);
  assert.deepEqual(blocked, [1, 3]);
});

test("malformed client-supplied QA evidence is rejected without throwing", () => {
  assert.equal(isVideoQaEvidenceValid({ model: null } as unknown as VideoQaEvidence, sha), false);
});

test("Gemini adapter builds a video-understanding request using the mocked Interactions API", async () => {
  let captured: Record<string, unknown> | undefined;
  const adapter = createGeminiVideoQaAdapter({
    model: "gemini-3.8-flash",
    now: () => new Date("2026-12-12T00:00:00.000Z"),
    client: {
      interactions: {
        async create(input) {
          captured = input;
          return {
            id: "mock-interaction-001",
            model: "gemini-3.8-flash",
            output_text: JSON.stringify({
              verdict: "pass",
              summary: "ผ่านการตรวจ mock",
              findings: [],
            }),
          };
        },
      },
    },
  });

  const evidence = await adapter.analyze({
    uri: "gs://voom-dev/affiliate/video.mp4",
    mime_type: "video/mp4",
    sha256: sha,
  }, {
    product_name: "น้ำหอมตัวอย่าง",
    product_brief: "คลิปแสดงขวดและแพ็กเกจตามข้อมูลสินค้า",
    approved_claims: ["ขนาดบรรจุ 30 ml"],
    prohibited_claims: ["ติดทนนาน 24 ชั่วโมง หากไม่มีหลักฐาน"],
  });

  assert.equal(evidence.status, "passed");
  assert.equal(evidence.video_sha256, sha);
  assert.equal(evidence.interaction_id, "mock-interaction-001");
  const input = captured?.input as Array<Record<string, unknown>>;
  assert.equal(input[0].type, "video");
  assert.equal(input[0].uri, "gs://voom-dev/affiliate/video.mp4");
  assert.equal(input[0].mime_type, "video/mp4");
  assert.equal(input[1].type, "text");
});

test("Gemini adapter fails closed on malformed model output", async () => {
  const adapter = createGeminiVideoQaAdapter({
    model: "gemini-3.8-flash",
    client: {
      interactions: {
        async create() {
          return { id: "mock-invalid", output_text: "not-json" };
        },
      },
    },
  });

  await assert.rejects(
    adapter.analyze({ uri: "gs://voom-dev/video.mp4", mime_type: "video/mp4", sha256: sha }, {
      product_name: "Product",
      product_brief: "Brief",
      approved_claims: [],
      prohibited_claims: [],
    }),
  );
});

test("Gemini adapter rejects untrusted video URIs before invoking the provider", async () => {
  let calls = 0;
  const adapter = createGeminiVideoQaAdapter({
    model: "gemini-3.8-flash",
    client: {
      interactions: {
        async create() {
          calls += 1;
          return { id: "should-not-run", output_text: "{}" };
        },
      },
    },
  });

  await assert.rejects(
    adapter.analyze({ uri: "https://attacker.example/video.mp4", mime_type: "video/mp4", sha256: sha }, {
      product_name: "Product",
      product_brief: "Brief",
      approved_claims: [],
      prohibited_claims: [],
    }),
    /VIDEO_QA_UNTRUSTED_ASSET_URI/,
  );
  assert.equal(calls, 0);
});
