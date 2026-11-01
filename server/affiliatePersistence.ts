export interface AffiliateCoreState {
  videoProjects: unknown[];
  scheduledPosts: unknown[];
  users: unknown[];
  deletedVideoProjects?: Array<[string, unknown]>;
  deletedScheduledPosts?: Array<[string, unknown]>;
}

const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const STATE_ENDPOINT = SUPABASE_URL
  ? `${SUPABASE_URL}/rest/v1/affiliate_state_snapshots`
  : "";

export function isAffiliatePersistenceConfigured(): boolean {
  return Boolean(STATE_ENDPOINT && SUPABASE_SERVICE_ROLE_KEY);
}

function headers(extra?: Record<string, string>): HeadersInit {
  return {
    apikey: SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
    "Content-Type": "application/json",
    ...extra,
  };
}

async function readState(): Promise<AffiliateCoreState | null> {
  if (!isAffiliatePersistenceConfigured()) return null;

  const response = await fetch(
    `${STATE_ENDPOINT}?state_key=eq.core_entities&select=payload`,
    { method: "GET", headers: headers(), cache: "no-store" }
  );

  if (!response.ok) {
    throw new Error(`Supabase state read failed (HTTP ${response.status})`);
  }

  const rows = (await response.json()) as Array<{ payload?: AffiliateCoreState }>;
  return rows[0]?.payload ?? null;
}

export async function loadAffiliateCoreState(): Promise<AffiliateCoreState | null> {
  return readState();
}

export async function saveAffiliateCoreState(state: AffiliateCoreState): Promise<void> {
  if (!isAffiliatePersistenceConfigured()) {
    throw new Error("Supabase persistence is not configured");
  }

  const response = await fetch(`${STATE_ENDPOINT}?on_conflict=state_key`, {
    method: "POST",
    headers: headers({ Prefer: "resolution=merge-duplicates,return=minimal" }),
    body: JSON.stringify([
      {
        state_key: "core_entities",
        payload: state,
        updated_at: new Date().toISOString(),
      },
    ]),
  });

  if (!response.ok) {
    throw new Error(`Supabase state write failed (HTTP ${response.status})`);
  }
}
