import assert from "node:assert/strict";
import { test } from "node:test";
import path from "node:path";
import os from "node:os";
import { mkdtemp, mkdir, rm, writeFile, symlink, realpath } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { buildOfflineRenderPlan, executeFfmpegPlan, resolveManagedInputAsset, verifyRenderedArtifact } from "../server/affiliateVideo/offlineRenderer.ts";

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
  assert.ok(plan.args.some((arg) => arg.endsWith("one image.png")));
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


test("renders and verifies a real MP4 when FFmpeg and ffprobe are installed", async (t) => {
  try {
    execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
    execFileSync("ffprobe", ["-version"], { stdio: "ignore" });
  } catch {
    t.skip("FFmpeg/ffprobe are not installed in this environment");
    return;
  }

  const tempRoot = await mkdtemp(path.join(os.tmpdir(), "affiliate-video-render-"));
  const inputs = path.join(tempRoot, "inputs");
  const outputs = path.join(tempRoot, "outputs");
  await mkdir(inputs);
  await mkdir(outputs);
  const input = path.join(inputs, "fixture.ppm");
  const output = path.join(outputs, "fixture.mp4");
  const header = Buffer.from("P6\n16 16\n255\n");
  const pixels = Buffer.alloc(16 * 16 * 3, 180);
  await writeFile(input, Buffer.concat([header, pixels]));

  try {
    const plan = buildOfflineRenderPlan({
      inputRoot: inputs,
      outputRoot: outputs,
      outputPath: output,
      profile: "vertical_9_16",
      scenes: [{ assetPath: input, mediaKind: "image", durationMs: 1_000 }],
    });
    await executeFfmpegPlan(plan, { timeoutMs: 120_000 });
    const verified = await verifyRenderedArtifact(output, outputs, plan);

    assert.equal(verified.width, 1080);
    assert.equal(verified.height, 1920);
    assert.equal(verified.videoCodec, "h264");
    assert.equal(verified.byteSize > 0, true);
    assert.match(verified.sha256, /^[a-f0-9]{64}$/);
    assert.ok(Math.abs(verified.durationSeconds - 1) <= 0.75);
  } finally {
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test("managed input resolution accepts regular files and rejects symlinked path components", async () => {
  const tempRoot = await mkdtemp(path.join(os.tmpdir(), "affiliate-video-input-path-"));
  const inputs = path.join(tempRoot, "inputs");
  const realDir = path.join(inputs, "real");
  const aliasDir = path.join(inputs, "alias");
  await mkdir(realDir, { recursive: true });
  await writeFile(path.join(realDir, "asset.png"), "fixture");
  await symlink(realDir, aliasDir, "dir");
  try {
    assert.equal(
      await resolveManagedInputAsset(inputs, path.join(realDir, "asset.png")),
      await realpath(path.join(realDir, "asset.png"))
    );
    await assert.rejects(
      resolveManagedInputAsset(inputs, path.join(aliasDir, "asset.png")),
      /must not contain symbolic links/
    );
  } finally {
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test("artifact verification rejects symlinked parent directories inside the output root", async () => {
  const tempRoot = await mkdtemp(path.join(os.tmpdir(), "affiliate-video-output-parent-link-"));
  const outputs = path.join(tempRoot, "outputs");
  const realDir = path.join(outputs, "real");
  const aliasDir = path.join(outputs, "alias");
  await mkdir(realDir, { recursive: true });
  await writeFile(path.join(realDir, "artifact.mp4"), "fixture");
  await symlink(realDir, aliasDir, "dir");
  try {
    await assert.rejects(
      verifyRenderedArtifact(
        path.join(aliasDir, "artifact.mp4"),
        outputs,
        { width: 1080, height: 1920, durationMs: 1_000 }
      ),
      /must not contain symbolic links/
    );
  } finally {
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test("artifact verification rejects symlinks even when their target stays inside the output root", async () => {
  const tempRoot = await mkdtemp(path.join(os.tmpdir(), "affiliate-video-internal-symlink-"));
  const outputs = path.join(tempRoot, "outputs");
  await mkdir(outputs);
  const target = path.join(outputs, "real.mp4");
  const link = path.join(outputs, "linked.mp4");
  await writeFile(target, "not a video");
  await symlink(target, link);
  try {
    await assert.rejects(
      verifyRenderedArtifact(link, outputs, { width: 1080, height: 1920, durationMs: 1_000 }),
      /must not contain symbolic links/
    );
  } finally {
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test("artifact verification rejects symlinks resolving outside the output root", async (t) => {
  try {
    execFileSync("ffprobe", ["-version"], { stdio: "ignore" });
  } catch {
    t.skip("ffprobe is not installed in this environment");
    return;
  }
  const tempRoot = await mkdtemp(path.join(os.tmpdir(), "affiliate-video-symlink-"));
  const outputs = path.join(tempRoot, "outputs");
  await mkdir(outputs);
  const outside = path.join(tempRoot, "outside.mp4");
  const link = path.join(outputs, "linked.mp4");
  await writeFile(outside, "not a video");
  await symlink(outside, link);
  try {
    await assert.rejects(
      verifyRenderedArtifact(link, outputs, { width: 1080, height: 1920, durationMs: 1_000 }),
      /must not contain symbolic links/
    );
  } finally {
    await rm(tempRoot, { recursive: true, force: true });
  }
});
