import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getRenderWorkerHeartbeatIntervalMs,
  processClaimedRenderJob,
  runAffiliateVideoWorker,
  type ClaimedRenderJob,
  type RenderWorkerStore,
} from "../server/affiliateVideo/worker.ts";

test("heartbeat interval stays below one third of the configured lease", () => {
  assert.equal(getRenderWorkerHeartbeatIntervalMs(30), 10_000);
  assert.equal(getRenderWorkerHeartbeatIntervalMs(90), 30_000);
  assert.equal(getRenderWorkerHeartbeatIntervalMs(300), 60_000);
  assert.throws(() => getRenderWorkerHeartbeatIntervalMs(29), /between 30 and 1800/);
});

function job(overrides: Partial<ClaimedRenderJob> = {}): ClaimedRenderJob {
  return {
    id: "job_123",
    owner_id: "owner_123",
    job_type: "render_video",
    status: "running",
    attempts: 1,
    max_attempts: 3,
    input_payload: { profile: "vertical_9_16", scenes: [] },
    locked_by: "worker-test",
    lease_expires_at: new Date(Date.now() + 300_000).toISOString(),
    ...overrides,
  };
}

function fakeStore(claimed: ClaimedRenderJob[] = [job()]): RenderWorkerStore & {
  retryCalls: Array<{ retryAt: string | null; error: string }>;
  completeCalls: number;
} {
  const state = {
    retryCalls: [] as Array<{ retryAt: string | null; error: string }>,
    completeCalls: 0,
  };
  return {
    ...state,
    retryCalls: state.retryCalls,
    get completeCalls() { return state.completeCalls; },
    preflight: async () => undefined,
    claim: async () => claimed,
    renew: async () => true,
    getAsset: async () => null,
    getProject: async () => true,
    downloadAsset: async () => Buffer.alloc(0),
    uploadArtifact: async () => "owner_123/affiliate-renders/job.mp4",
    insertOutputAsset: async () => undefined,
    complete: async () => { state.completeCalls += 1; return true; },
    retryOrFail: async (_job, _worker, error, retryAt) => {
      state.retryCalls.push({ retryAt, error });
      return true;
    },
    deleteArtifact: async () => undefined,
    deleteOutputAsset: async () => undefined,
  };
}

test("invalid render payload is persisted as retrying, never falsely marked succeeded", async () => {
  const store = fakeStore();
  const result = await processClaimedRenderJob(job(), "worker-test", store);
  assert.equal(result, "retrying");
  assert.equal(store.completeCalls, 0);
  assert.equal(store.retryCalls.length, 1);
  assert.ok(store.retryCalls[0].retryAt);
  assert.match(store.retryCalls[0].error, /between 1 and 12/);
});

test("a stale worker cannot persist retry/failure after its lease is lost", async () => {
  const store = fakeStore();
  store.retryOrFail = async () => false;
  const result = await processClaimedRenderJob(job(), "worker-test", store);
  assert.equal(result, "lease_lost");
  assert.equal(store.completeCalls, 0);
  assert.equal(store.retryCalls.length, 0);
});

test("exhausted jobs are persisted as failed without another retry", async () => {
  const store = fakeStore();
  const result = await processClaimedRenderJob(
    job({ attempts: 3, max_attempts: 3 }),
    "worker-test",
    store
  );
  assert.equal(result, "failed");
  assert.equal(store.retryCalls.length, 1);
  assert.equal(store.retryCalls[0].retryAt, null);
});

test("rejects an asset record whose owner differs from the claimed job owner", async () => {
  const store = fakeStore();
  let downloadCalls = 0;
  store.getAsset = async () => ({
    id: "asset_1",
    owner_id: "different_owner",
    project_id: null,
    asset_type: "image",
    mime_type: "image/png",
    size_bytes: 100,
    storage_bucket: "voom-media",
    storage_path: "different_owner/image.png",
    checksum_sha256: null,
    status: "ready",
  });
  store.downloadAsset = async () => {
    downloadCalls += 1;
    return Buffer.from("should not download");
  };
  const result = await processClaimedRenderJob(
    job({
      input_payload: {
        profile: "vertical_9_16",
        scenes: [{ asset_id: "asset_1", duration_ms: 4_000 }],
      },
    }),
    "worker-test",
    store
  );
  assert.equal(result, "retrying");
  assert.equal(downloadCalls, 0);
  assert.match(store.retryCalls[0].error, /not owned by this user/);
});

test("rejects source assets with a checksum mismatch before rendering", async () => {
  const store = fakeStore();
  store.getAsset = async () => ({
    id: "asset_1",
    owner_id: "owner_123",
    project_id: null,
    asset_type: "image",
    mime_type: "image/png",
    size_bytes: 8,
    storage_bucket: "voom-media",
    storage_path: "owner_123/image.png",
    checksum_sha256: "0".repeat(64),
    status: "ready",
  });
  store.downloadAsset = async () => Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const result = await processClaimedRenderJob(
    job({
      input_payload: {
        profile: "vertical_9_16",
        scenes: [{ asset_id: "asset_1", duration_ms: 4_000 }],
      },
    }),
    "worker-test",
    store
  );
  assert.equal(result, "retrying");
  assert.match(store.retryCalls[0].error, /checksum does not match/);
});

test("Supabase preflight runs before any queue claim", async () => {
  const store = fakeStore();
  let preflightCalls = 0;
  let claimCalls = 0;
  store.preflight = async () => { preflightCalls += 1; };
  store.claim = async () => { claimCalls += 1; return []; };
  const result = await runAffiliateVideoWorker({ workerId: "worker-test", store });
  assert.equal(preflightCalls, 1);
  assert.equal(claimCalls, 1);
  assert.equal(result.claimed, 0);
});

test("failed Supabase preflight prevents queue claims", async () => {
  const store = fakeStore();
  let claimCalls = 0;
  store.preflight = async () => { throw new Error("missing Affiliate schema"); };
  store.claim = async () => { claimCalls += 1; return []; };
  await assert.rejects(
    () => runAffiliateVideoWorker({ workerId: "worker-test", store }),
    /missing Affiliate schema/
  );
  assert.equal(claimCalls, 0);
});

test("a job with a different worker lock is not processed", async () => {
  const store = fakeStore([job({ locked_by: "another-worker" })]);
  const result = await runAffiliateVideoWorker({
    workerId: "worker-test",
    store,
  });
  assert.equal(result.claimed, 1);
  assert.deepEqual(result.results, ["invalid_claim"]);
  assert.equal(store.retryCalls.length, 0);
  assert.equal(store.completeCalls, 0);
});

test("worker rejects an untrimmed owner identifier and records a bounded retry", async () => {
  const store = fakeStore();
  const result = await processClaimedRenderJob(
    job({ owner_id: " owner_123 " }),
    "worker-test",
    store
  );
  assert.equal(result, "retrying");
  assert.equal(store.retryCalls.length, 1);
  assert.match(store.retryCalls[0].error, /invalid owner_id/);
});
