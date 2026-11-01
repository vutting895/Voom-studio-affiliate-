export interface AffiliateCoreState {
  videoProjects: unknown[];
  scheduledPosts: unknown[];
  users: unknown[];
  deletedVideoProjects?: Array<[string, unknown]>;
  deletedScheduledPosts?: Array<[string, unknown]>;
}

export interface AffiliatePersistenceHealth {
  configured: boolean;
  reachable: boolean;
  hasSnapshot: boolean;
}

// Read env lazily because server.ts loads dotenv during module initialization.
function getPersistenceConfig() {
  const supabaseUrl = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  return {
    endpoint: supabaseUrl ? supabaseUrl + "/rest/v1/affiliate_state_snapshots" : "",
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

async function readSnapshotRows(): Promise<Array<{ payload?: AffiliateCoreState }>> {
  const config = getPersistenceConfig();
  if (!config.endpoint || !config.serviceRoleKey) {
    throw new Error("Supabase persistence is not configured");
  }

  const response = await fetch(
    config.endpoint + "?state_key=eq.core_entities&select=payload",
    { method: "GET", headers: headers(config.serviceRoleKey), cache: "no-store" }
  );

  if (!response.ok) {
    throw new Error("Supabase state read failed (HTTP " + response.status + ")");
  }

  return (await response.json()) as Array<{ payload?: AffiliateCoreState }>;
}

export async function checkAffiliatePersistence(): Promise<AffiliatePersistenceHealth> {
  if (!isAffiliatePersistenceConfigured()) {
    return { configured: false, reachable: false, hasSnapshot: false };
  }

  const rows = await readSnapshotRows();
  return { configured: true, reachable: true, hasSnapshot: rows.length > 0 };
}

export async function loadAffiliateCoreState(): Promise<AffiliateCoreState | null> {
  const rows = await readSnapshotRows();
  return rows[0]?.payload ?? null;
}

// Serialize writes within this Node process so overlapping API mutations cannot
// complete their database writes out of order. This is single-instance protection;
// use a transactional multi-writer store before running multiple app instances.
let writeQueue: Promise<void> = Promise.resolve();

export async function saveAffiliateCoreState(state: AffiliateCoreState): Promise<void> {
  // Capture a detached snapshot at invocation time, not after waiting in the queue.
  const snapshot = JSON.parse(JSON.stringify(state)) as AffiliateCoreState;
  const write = writeQueue.then(async () => {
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
          payload: snapshot,
          updated_at: new Date().toISOString(),
        },
      ]),
    });

    if (!response.ok) {
      throw new Error("Supabase state write failed (HTTP " + response.status + ")");
    }
  });

  // Keep the queue usable after a failed write; this caller still receives the error.
  writeQueue = write.catch(() => undefined);
  await write;
}
