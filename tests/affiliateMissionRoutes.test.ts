import assert from "node:assert/strict";
import { createServer } from "node:http";
import express from "express";
import { test } from "node:test";
import { registerV2DomainRoutes } from "../server/v2DomainRoutes.ts";

async function startServer(onStateChange?: () => void | Promise<void>) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const tenant = String(req.headers["x-test-tenant"] || "11111111-1111-4111-8111-111111111111");
    (req as any).tenantId = tenant;
    (req as any).authUser = { id: tenant, email: "owner@voom.test" };
    next();
  });
  const handle = registerV2DomainRoutes(app, {
    getVideoProjects: () => [],
    getScheduledPosts: () => [],
    getUsers: () => [],
    getMarketplaceAccounts: () => ({}),
    getPulledAffiliateProducts: () => [],
    getAutoPilotState: () => ({ enabled: false }),
    getIdeationScheduleState: () => ({ enabled: false }),
    executeContentIdeationBatch: async () => ({ created_projects: [], created_posts: [] }),
    getGitStatus: () => null,
    onStateChange,
  });
  const server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("No test server address");
  return {
    handle,
    baseUrl: `http://127.0.0.1:${address.port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

test("mission API enforces owner isolation, idempotency, evidence gates and snapshot round-trip", async () => {
  const ctx = await startServer();
  const ownerA = "11111111-1111-4111-8111-111111111111";
  const ownerB = "22222222-2222-4222-8222-222222222222";
  const request = async (path: string, body?: unknown, owner = ownerA, idempotencyKey?: string) => {
    const response = await fetch(`${ctx.baseUrl}${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        "content-type": "application/json",
        "x-test-tenant": owner,
        ...(idempotencyKey ? { "idempotency-key": idempotencyKey } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return { status: response.status, data: await response.json() as any };
  };

  try {
    const payload = {
      campaign_key: "shopee-ig-reels-dec-2026",
      title: "Instagram Reels December Mission",
      platform: "instagram",
      idempotency_key: "owner-a-mission-1",
    };
    const created = await request("/api/v2/missions", payload);
    assert.equal(created.status, 201);
    const replay = await request("/api/v2/missions", payload);
    assert.equal(replay.status, 200);
    assert.equal(replay.data.idempotent_replay, true);
    const missionId = created.data.mission.id;

    const foreignRead = await request(`/api/v2/missions/${missionId}`, undefined, ownerB);
    assert.equal(foreignRead.status, 403);
    const foreignList = await request("/api/v2/missions", undefined, ownerB);
    assert.equal(foreignList.status, 200);
    assert.deepEqual(foreignList.data.missions, []);
    const foreignEvidenceWrite = await request(
      `/api/v2/missions/${missionId}/evidence`,
      { kind: "other", label: "Cross-tenant attempt" },
      ownerB,
      "foreign-evidence-key"
    );
    assert.equal(foreignEvidenceWrite.status, 403);
    const foreignTransition = await request(
      `/api/v2/missions/${missionId}/transition`,
      { status: "closed" },
      ownerB
    );
    assert.equal(foreignTransition.status, 403);

    const prematureTerms = await request(`/api/v2/missions/${missionId}/transition`, { status: "terms_verified" });
    assert.equal(prematureTerms.status, 409);

    const evidencePayload = { kind: "terms", label: "Shopee terms screenshot", notes: "Overview only" };
    const evidence = await request(`/api/v2/missions/${missionId}/evidence`, evidencePayload, ownerA, "evidence-key-1");
    assert.equal(evidence.status, 201);
    const evidenceReplay = await request(`/api/v2/missions/${missionId}/evidence`, evidencePayload, ownerA, "evidence-key-1");
    assert.equal(evidenceReplay.status, 200);
    assert.equal(evidenceReplay.data.idempotent_replay, true);

    const foreignStoragePath = await request(
      `/api/v2/missions/${missionId}/evidence`,
      { kind: "other", label: "Foreign path", storage_path: "owner-b/evidence/file.png" },
      ownerA,
      "foreign-path-key"
    );
    assert.equal(foreignStoragePath.status, 400);

    const termsVerified = await request(`/api/v2/missions/${missionId}/transition`, { status: "terms_verified" });
    assert.equal(termsVerified.status, 200);
    const eligibleWithoutEvidence = await request(`/api/v2/missions/${missionId}/transition`, { status: "eligible", eligibility_status: "eligible" });
    assert.equal(eligibleWithoutEvidence.status, 409);

    const eligibilityEvidence = await request(
      `/api/v2/missions/${missionId}/evidence`,
      { kind: "eligibility", label: "Account eligibility screenshot" },
      ownerA,
      "eligibility-key-1"
    );
    assert.equal(eligibilityEvidence.status, 201);
    const eligible = await request(`/api/v2/missions/${missionId}/transition`, {
      status: "eligible", eligibility_status: "eligible",
    });
    assert.equal(eligible.status, 200);

    const inProgress = await request(`/api/v2/missions/${missionId}/transition`, { status: "in_progress" });
    assert.equal(inProgress.status, 200);
    const submitWithoutReceipt = await request(`/api/v2/missions/${missionId}/transition`, { status: "submitted" });
    assert.equal(submitWithoutReceipt.status, 409);
    const receipt = await request(
      `/api/v2/missions/${missionId}/evidence`,
      { kind: "submission_receipt", label: "Submission receipt" },
      ownerA,
      "receipt-key"
    );
    assert.equal(receipt.status, 201);
    const submitted = await request(`/api/v2/missions/${missionId}/transition`, { status: "submitted" });
    assert.equal(submitted.status, 200);
    const acceptWithoutDecision = await request(`/api/v2/missions/${missionId}/transition`, { status: "accepted" });
    assert.equal(acceptWithoutDecision.status, 409);
    const decision = await request(
      `/api/v2/missions/${missionId}/evidence`,
      { kind: "provider_decision", label: "Provider decision evidence" },
      ownerA,
      "decision-key"
    );
    assert.equal(decision.status, 201);
    const accepted = await request(`/api/v2/missions/${missionId}/transition`, { status: "accepted" });
    assert.equal(accepted.status, 200);

    const snapshot = ctx.handle.getV2StateSnapshot();
    assert.equal(snapshot.missions?.length, 1);
    assert.equal(snapshot.missionEvidence?.length, 4);
    ctx.handle.hydrateV2StateSnapshot(null, { clearDefaultsWhenEmpty: true });
    assert.equal(ctx.handle.getV2StateSnapshot().missions?.length, 0);
    ctx.handle.hydrateV2StateSnapshot(snapshot);
    assert.equal(ctx.handle.getV2StateSnapshot().missions?.length, 1);
  } finally {
    await ctx.close();
  }
});


test("mission mutations roll back in-memory state and audit records when persistence fails", async () => {
  let failPersistence = false;
  const ctx = await startServer(async () => {
    if (failPersistence) throw new Error("simulated persistence failure");
  });
  const owner = "11111111-1111-4111-8111-111111111111";
  const request = async (path: string, body?: unknown, key?: string) => {
    const response = await fetch(`${ctx.baseUrl}${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        "content-type": "application/json",
        "x-test-tenant": owner,
        ...(key ? { "idempotency-key": key } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return { status: response.status, data: await response.json() as any };
  };

  try {
    const created = await request("/api/v2/missions", {
      campaign_key: "shopee-ig-reels-dec-2026",
      title: "Persistence rollback test",
      platform: "instagram",
      idempotency_key: "rollback-mission",
    });
    assert.equal(created.status, 201);
    const missionId = created.data.mission.id;

    failPersistence = true;
    const failedEvidence = await request(`/api/v2/missions/${missionId}/evidence`, {
      kind: "terms", label: "Should roll back",
    }, "rollback-evidence");
    assert.equal(failedEvidence.status, 503);
    const afterEvidenceFailure = await request(`/api/v2/missions/${missionId}`);
    assert.equal(afterEvidenceFailure.data.evidence.length, 0);

    failPersistence = false;
    const terms = await request(`/api/v2/missions/${missionId}/evidence`, {
      kind: "terms", label: "Terms evidence",
    }, "terms-evidence");
    assert.equal(terms.status, 201);

    failPersistence = true;
    const failedTransition = await request(`/api/v2/missions/${missionId}/transition`, {
      status: "terms_verified",
    });
    assert.equal(failedTransition.status, 503);
    const afterTransitionFailure = await request(`/api/v2/missions/${missionId}`);
    assert.equal(afterTransitionFailure.data.mission.status, "intake_pending");
    assert.equal(afterTransitionFailure.data.mission.terms_verified_at, null);
  } finally {
    await ctx.close();
  }
});
