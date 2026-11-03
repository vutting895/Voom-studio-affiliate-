import fs from "fs";
import path from "path";

export interface AffiliateCoreState {
  videoProjects: unknown[];
  scheduledPosts: unknown[];
  users: unknown[];
  deletedVideoProjects?: Array<[string, unknown]>;
  deletedScheduledPosts?: Array<[string, unknown]>;
  verticalSeriesProjects?: unknown[];
}

export interface AffiliatePersistenceHealth {
  configured: boolean;
  reachable: boolean;
  hasSnapshot: boolean;
  mode?: string;
}

const LOCAL_STATE_PATH = path.join(process.cwd(), "server", "data", "core_state.json");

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
    if (process.env.NODE_ENV === "production") throw new Error("Durable Supabase persistence is required in production.");
    // Fall back to local git-tracked core_state.json
    try {
      if (fs.existsSync(LOCAL_STATE_PATH)) {
        const raw = fs.readFileSync(LOCAL_STATE_PATH, "utf-8");
        const parsed = JSON.parse(raw) as AffiliateCoreState;
        return [{ payload: parsed }];
      }
    } catch (e) {
      console.warn("Failed to read local core_state.json:", e);
    }
    return [];
  }

  try {
    const response = await fetch(
      config.endpoint + "?state_key=eq.core_entities&select=payload",
      { method: "GET", headers: headers(config.serviceRoleKey), cache: "no-store" }
    );

    if (!response.ok) {
      if (process.env.NODE_ENV === "production") throw new Error("Supabase state read failed (HTTP " + response.status + ").");
      console.warn(`Supabase state read failed (HTTP ${response.status}). Falling back to local state.`);
      if (fs.existsSync(LOCAL_STATE_PATH)) {
        const raw = fs.readFileSync(LOCAL_STATE_PATH, "utf-8");
        return [{ payload: JSON.parse(raw) }];
      }
      return [];
    }

    return (await response.json()) as Array<{ payload?: AffiliateCoreState }>;
  } catch (err) {
    if (process.env.NODE_ENV === "production") throw err;
    console.warn("Supabase connection error during read:", err instanceof Error ? err.message : err);
    if (fs.existsSync(LOCAL_STATE_PATH)) {
      try {
        const raw = fs.readFileSync(LOCAL_STATE_PATH, "utf-8");
        return [{ payload: JSON.parse(raw) }];
      } catch {}
    }
    return [];
  }
}

export async function checkAffiliatePersistence(): Promise<AffiliatePersistenceHealth> {
  if (!isAffiliatePersistenceConfigured()) {
    return { configured: false, reachable: false, hasSnapshot: false };
  }

  try {
    const rows = await readSnapshotRows();
    return { configured: true, reachable: true, hasSnapshot: rows.length > 0 };
  } catch {
    return { configured: true, reachable: false, hasSnapshot: false };
  }
}

export async function loadAffiliateCoreState(): Promise<AffiliateCoreState | null> {
  try {
    const rows = await readSnapshotRows();
    return rows[0]?.payload ?? null;
  } catch (err) {
    if (process.env.NODE_ENV === "production") throw err;
    console.warn("Failed to load affiliate core state:", err instanceof Error ? err.message : err);
    return null;
  }
}

let writeQueue: Promise<void> = Promise.resolve();

export async function saveAffiliateCoreState(state: AffiliateCoreState): Promise<void> {
  const snapshot = JSON.parse(JSON.stringify(state)) as AffiliateCoreState;
  const config = getPersistenceConfig();
  const production = process.env.NODE_ENV === "production";
  if (production && (!config.endpoint || !config.serviceRoleKey)) throw new Error("Durable Supabase persistence is required in production.");

  // Local snapshots are permitted only for development; customer state is never written to a deployed filesystem or Git workspace.
  if (!production) {
    try {
      const dir = path.dirname(LOCAL_STATE_PATH);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(LOCAL_STATE_PATH, JSON.stringify(snapshot, null, 2), "utf-8");
    } catch (e) {
      console.warn("Failed to write local development snapshot:", e);
    }
  }

  const write = writeQueue.then(async () => {
    if (!config.endpoint || !config.serviceRoleKey) {
      if (production) throw new Error("Durable Supabase persistence is required in production.");
      return;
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

  writeQueue = write.catch(() => undefined);
  await write;
}
