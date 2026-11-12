import assert from "node:assert/strict";
import { test } from "node:test";
import path from "node:path";
import { buildOfflineRenderPlan } from "../server/affiliateVideo/offlineRenderer.ts";

const root = path.resolve("/tmp/affiliate-video");
const inputRoot = path.join(root, "inputs");
const outputRoot = path.join(root, "outputs");

test("builds a deterministic vertical MP4 plan for an uploaded image", () => {
  const plan = buildOfflineRenderPlan({
    inputRoot,
    outputRoot,
    outputPath: path.join(outputRoot, "job-1.mp4"),
    profile: "vertical_9_16",
    scenes: [{ assetPath: path.join(inputRoot, "product.png"), mediaKind: "image", durationMs: 4_000 }],
  });

  assert.equal(plan.width, 1080);
  assert.equal(plan.height, 1920);
  assert.equal(plan.durationMs, 4_000);
  assert.equal(plan.binary, "ffmpeg");
  assert.ok(plan.args.includes(path.join(inputRoot, "product.png")));
  assert.ok(plan.args.includes("libx264"));
  assert.ok(plan.args.includes("-an"));
  assert.equal(plan.args.at(-1), path.join(outputRoot, "job-1.mp4"));
});

test("builds a multi-scene concat plan without shell command interpolation", () => {
  const plan = buildOfflineRenderPlan({
    inputRoot,
    outputRoot,
    outputPath: path.join(outputRoot, "multi scene.mp4"),
    profile: "square_1_1",
    scenes: [
      { assetPath: path.join(inputRoot, "one image.png"), mediaKind: "image", durationMs: 3_000 },
      { assetPath: path.join(inputRoot, "two.mp4"), mediaKind: "video", durationMs: 5_000 },
    ],
  });

  assert.equal(plan.width, 1080);
  assert.equal(plan.height, 1080);
  assert.equal(plan.durationMs, 8_000);
  assert.ok(plan.args.some((arg) => arg.includes("concat=n=2")));
  assert.ok(plan.args.includes("one image.png"));
  assert.ok(!plan.args.some((arg) => arg.includes("&&") || arg.includes("; ffmpeg")));
});

test("rejects paths outside managed input and output roots", () => {
  assert.throws(() => buildOfflineRenderPlan({
    inputRoot,
    outputRoot,
    outputPath: path.join(outputRoot, "out.mp4"),
    profile: "vertical_9_16",
    scenes: [{ assetPath: "/etc/passwd", mediaKind: "image", durationMs: 4_000 }],
  }), /asset path must be inside/);

  assert.throws(() => buildOfflineRenderPlan({
    inputRoot,
    outputRoot,
    outputPath: "/tmp/outside.mp4",
    profile: "vertical_9_16",
    scenes: [{ assetPath: path.join(inputRoot, "ok.png"), mediaKind: "image", durationMs: 4_000 }],
  }), /Output path must be inside/);
});

test("rejects invalid scene counts, durations, profiles, and total duration", () => {
  const base = {
    inputRoot,
    outputRoot,
    outputPath: path.join(outputRoot, "out.mp4"),
    profile: "vertical_9_16" as const,
  };

  assert.throws(() => buildOfflineRenderPlan({ ...base, scenes: [] }), /between 1 and 12/);
  assert.throws(() => buildOfflineRenderPlan({
    ...base, scenes: [{ assetPath: path.join(inputRoot, "a.png"), mediaKind: "image", durationMs: 999 }],
  }), /duration must be between/);
  assert.throws(() => buildOfflineRenderPlan({
    ...base,
    scenes: Array.from({ length: 5 }, (_, i) => ({
      assetPath: path.join(inputRoot, `${i}.mp4`), mediaKind: "video" as const, durationMs: 15_000,
    })),
  }), /Total render duration/);
  assert.throws(() => buildOfflineRenderPlan({
    ...base, profile: "cinema" as any,
    scenes: [{ assetPath: path.join(inputRoot, "a.png"), mediaKind: "image", durationMs: 4_000 }],
  }), /Unsupported video profile/);
});
