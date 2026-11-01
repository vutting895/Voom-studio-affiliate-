export interface AffiliateCoreState {
  videoProjects: unknown[];
  scheduledPosts: unknown[];
  users: unknown[];
  deletedVideoProjects?: Array<[string, unknown]>;
  deletedScheduledPosts?: Array<[string, unknown]>;
}

// Read env lazily because server.ts loads dotenv during module initialization.
function getPersistenceConfig() {
  const supabaseUrl = (process.env.SUPABASE_URL || "").replace(/\\/+$/, "");
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  return {
    endpoint: supabaseUrl + "/rest/v1/affiliate_state_snapshots",
    serviceRoleKey,
  };
}

export function isAffiliatePersistenceConfigured(): boolean {
  const config = getPersistenceConfig();
  return Boolean(config.endpoint && config.serviceRoleKey);
}

function headers(serviceRoleKey: string, extra?: Record<string, string>): HeadersInit {
  return {
    apikey: serviceRoleKey,
    Authorization: "Bearer " + serviceRoleKey,
    "Content-Type": "application/json",
    ...extra,
  };
}

export async function loadAffiliateCoreState(): Promise<AffiliateCoreState | null> {
  const config = getPersistenceConfig();
  if (!config.endpoint || !config.serviceRoleKey) return null;

  const response = await fetch(
    config.endpoint + "?state_key=eq.core_entities&select=payload",
    { method: "GET", headers: headers(config.serviceRoleKey), cache: "no-store" }
  );

  if (!response.ok) {
    throw new Error("Supabase state read failed (HTTP " + response.status + ")");
  }

  const rows = (await response.json()) as Array<{ payload?: AffiliateCoreState }>;
  return rows[0]?.payload ?? null;
}

export async function saveAffiliateCoreState(state: AffiliateCoreState): Promise<void> {
  const config = getPersistenceConfig();
  if (!config.endpoint || !config.serviceRoleKey) {
    throw new Error("Supabase persistence is not configured");
  }

  const response = await fetch(config.endpoint + "?on_conflict=state_key", {
    method: "POST",
    headers: headers(config.serviceRoleKey, {
      Prefer: "resolution=merge-duplicates,return=minimal",
    }),
    body: JSON.stringify([
      {
        state_key: "core_entities",
        payload: state,
        updated_at: new Date().toISOString(),
      },
    ]),
  });

  if (!response.ok) {
    throw new Error("Supabase state write failed (HTTP " + response.status + ")");
  }
}