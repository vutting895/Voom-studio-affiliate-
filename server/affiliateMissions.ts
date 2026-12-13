export const MISSION_STATUSES = [
  "intake_pending",
  "terms_verified",
  "eligible",
  "in_progress",
  "submitted",
  "accepted",
  "rejected",
  "closed",
] as const;

export type MissionStatus = (typeof MISSION_STATUSES)[number];

export type MissionEvidenceKind =
  | "campaign_overview"
  | "terms"
  | "eligibility"
  | "content_preview"
  | "published_post"
  | "submission_receipt"
  | "provider_decision"
  | "payout_statement"
  | "other";

export interface AffiliateMissionRecord {
  id: string;
  owner_id: string;
  provider: "shopee";
  campaign_key: string;
  title: string;
  platform: "instagram" | "facebook" | "both";
  status: MissionStatus;
  campaign_start_at: string | null;
  campaign_end_at: string | null;
  timezone: string | null;
  eligibility_status: "unknown" | "eligible" | "ineligible";
  terms_verified_at: string | null;
  idempotency_key: string;
  created_at: string;
  updated_at: string;
}

export interface AffiliateMissionEvidenceRecord {
  id: string;
  owner_id: string;
  mission_id: string;
  kind: MissionEvidenceKind;
  label: string;
  source_url: string | null;
  storage_path: string | null;
  sha256: string | null;
  captured_at: string | null;
  notes: string | null;
  created_at: string;
}

const TRANSITIONS: Record<MissionStatus, readonly MissionStatus[]> = {
  intake_pending: ["terms_verified", "closed"],
  terms_verified: ["eligible", "closed"],
  eligible: ["in_progress", "closed"],
  in_progress: ["submitted", "closed"],
  submitted: ["accepted", "rejected"],
  accepted: ["closed"],
  rejected: ["in_progress", "closed"],
  closed: [],
};

export function canTransitionMission(
  from: MissionStatus,
  to: MissionStatus
): boolean {
  return TRANSITIONS[from]?.includes(to) ?? false;
}

export function validateMissionInput(input: {
  campaign_key?: unknown;
  title?: unknown;
  platform?: unknown;
  idempotency_key?: unknown;
}): string | null {
  if (typeof input.campaign_key !== "string" || !input.campaign_key.trim()) {
    return "campaign_key is required";
  }
  if (typeof input.title !== "string" || !input.title.trim()) {
    return "title is required";
  }
  if (!["instagram", "facebook", "both"].includes(String(input.platform))) {
    return "platform must be instagram, facebook, or both";
  }
  if (typeof input.idempotency_key !== "string" || !input.idempotency_key.trim()) {
    return "idempotency_key is required";
  }
  if (input.idempotency_key.length > 200) {
    return "idempotency_key must be 200 characters or fewer";
  }
  return null;
}

export function validateMissionEvidenceInput(input: {
  kind?: unknown;
  label?: unknown;
  source_url?: unknown;
  storage_path?: unknown;
  sha256?: unknown;
}): string | null {
  const kinds: MissionEvidenceKind[] = [
    "campaign_overview",
    "terms",
    "eligibility",
    "content_preview",
    "published_post",
    "submission_receipt",
    "provider_decision",
    "payout_statement",
    "other",
  ];
  if (!kinds.includes(input.kind as MissionEvidenceKind)) {
    return "kind is invalid";
  }
  if (typeof input.label !== "string" || !input.label.trim()) {
    return "label is required";
  }
  if (input.source_url !== undefined && input.source_url !== null) {
    try {
      const url = new URL(String(input.source_url));
      if (url.protocol !== "https:" && url.protocol !== "http:") {
        return "source_url must use HTTP or HTTPS";
      }
    } catch {
      return "source_url must be a valid URL";
    }
  }
  if (input.sha256 !== undefined && input.sha256 !== null &&
      !/^[a-f0-9]{64}$/i.test(String(input.sha256))) {
    return "sha256 must be a 64-character hexadecimal digest";
  }
  if (input.storage_path !== undefined && input.storage_path !== null &&
      (typeof input.storage_path !== "string" || input.storage_path.startsWith("/") ||
       input.storage_path.split("/").includes(".."))) {
    return "storage_path must be a relative owner-scoped path";
  }
  return null;
}

export function createMissionRecord(input: {
  id: string;
  owner_id: string;
  campaign_key: string;
  title: string;
  platform: "instagram" | "facebook" | "both";
  idempotency_key: string;
  now?: string;
}): AffiliateMissionRecord {
  const now = input.now || new Date().toISOString();
  return {
    id: input.id,
    owner_id: input.owner_id,
    provider: "shopee",
    campaign_key: input.campaign_key.trim(),
    title: input.title.trim(),
    platform: input.platform,
    status: "intake_pending",
    campaign_start_at: null,
    campaign_end_at: null,
    timezone: null,
    eligibility_status: "unknown",
    terms_verified_at: null,
    idempotency_key: input.idempotency_key,
    created_at: now,
    updated_at: now,
  };
}

export function createMissionEvidenceRecord(input: {
  id: string;
  owner_id: string;
  mission_id: string;
  kind: MissionEvidenceKind;
  label: string;
  source_url?: string | null;
  storage_path?: string | null;
  sha256?: string | null;
  captured_at?: string | null;
  notes?: string | null;
  now?: string;
}): AffiliateMissionEvidenceRecord {
  return {
    id: input.id,
    owner_id: input.owner_id,
    mission_id: input.mission_id,
    kind: input.kind,
    label: input.label.trim(),
    source_url: input.source_url || null,
    storage_path: input.storage_path || null,
    sha256: input.sha256 || null,
    captured_at: input.captured_at || null,
    notes: input.notes || null,
    created_at: input.now || new Date().toISOString(),
  };
}
