import assert from "node:assert/strict";
import { test } from "node:test";
import {
  canTransitionMission,
  createMissionEvidenceRecord,
  createMissionRecord,
  validateMissionEvidenceInput,
  validateMissionInput,
} from "../server/affiliateMissions.ts";

test("mission intake requires explicit campaign, platform and idempotency key", () => {
  assert.equal(validateMissionInput({}), "campaign_key is required");
  assert.equal(validateMissionInput({
    campaign_key: "shopee-ig-reels-dec-2026",
    title: "Instagram Reels December Mission",
    platform: "instagram",
    idempotency_key: "owner-a-mission-1",
  }), null);
});

test("mission records start fail-closed with unknown eligibility and null unverified terms", () => {
  const mission = createMissionRecord({
    id: "mis_test",
    owner_id: "owner-a",
    campaign_key: "shopee-ig-reels-dec-2026",
    title: "Instagram Reels December Mission",
    platform: "instagram",
    idempotency_key: "key-1",
    now: "2026-12-05T00:00:00.000Z",
  });
  assert.equal(mission.status, "intake_pending");
  assert.equal(mission.eligibility_status, "unknown");
  assert.equal(mission.campaign_start_at, null);
  assert.equal(mission.campaign_end_at, null);
  assert.equal(mission.timezone, null);
  assert.equal(mission.terms_verified_at, null);
});

test("mission transitions reject skipped and terminal transitions", () => {
  assert.equal(canTransitionMission("intake_pending", "terms_verified"), true);
  assert.equal(canTransitionMission("intake_pending", "accepted"), false);
  assert.equal(canTransitionMission("accepted", "in_progress"), false);
  assert.equal(canTransitionMission("closed", "submitted"), false);
});

test("evidence validation rejects unsafe URLs, traversal paths and malformed digests", () => {
  assert.match(String(validateMissionEvidenceInput({
    kind: "terms", label: "Terms", source_url: "javascript:alert(1)",
  })), /HTTP or HTTPS/);
  assert.match(String(validateMissionEvidenceInput({
    kind: "terms", label: "Terms", storage_path: "../other-owner/file.png",
  })), /relative owner-scoped/);
  assert.match(String(validateMissionEvidenceInput({
    kind: "terms", label: "Terms", sha256: "abc",
  })), /64-character/);
  assert.equal(validateMissionEvidenceInput({
    kind: "terms", label: "Terms", source_url: "https://shopee.co.th/mission",
    storage_path: "owner-a/evidence/terms.png", sha256: "a".repeat(64),
  }), null);
});

test("evidence records are bound to their owner and mission", () => {
  const evidence = createMissionEvidenceRecord({
    id: "evidence-1",
    owner_id: "owner-a",
    mission_id: "mission-a",
    kind: "terms",
    label: "Terms screenshot",
    now: "2026-12-05T00:00:00.000Z",
  });
  assert.equal(evidence.owner_id, "owner-a");
  assert.equal(evidence.mission_id, "mission-a");
  assert.equal(evidence.source_url, null);
  assert.equal(evidence.storage_path, null);
});
