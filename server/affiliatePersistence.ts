export interface AffiliateCoreState {
  videoProjects: unknown[];
  scheduledPosts: unknown[];
  users: unknown[];
  verticalSeriesProjects?: unknown[];
  deletedVideoProjects?: Array<[string, unknown]>;
  deletedScheduledPosts?: Array<[string, unknown]>;
}

export interface AffiliatePersistenceHealth {
  configured: boolean;
  reachable: boolean;
  hasSnapshot: boolean;
}

export type AffiliateEntityTableName =
  | "video_projects"
  | "scheduled_posts"
  | "affiliate_users"
  | "marketplace_accounts"
  | "social_accounts"
  | "media_assets"
  | "ai_jobs"
  | "automation_rules"
  | "audit_logs"
  | "secret_connections";

export const AFFILIATE_ENTITY_TABLES: readonly AffiliateEntityTableName[] = [
  "video_projects",
  "scheduled_posts",
  "affiliate_users",
  "marketplace_accounts",
  "social_accounts",
  "media_assets",
  "ai_jobs",
  "automation_rules",
  "audit_logs",
  "secret_connections",
] as const;

export const SUPABASE_MEDIA_BUCKET = "voom-media";

// Tracks a (endpoint + serviceRoleKey) signature that returned HTTP 401/403 from Supabase
// so we fail closed / downgrade without spamming unauthorized requests.
let unauthorizedConfigSignature: string | null = null;
// Revision loaded from the single core snapshot. null means this process has not loaded it yet;
// zero means the snapshot row does not exist yet.
let snapshotRevision: number | null = null;
let snapshotWriteBlocked = false;

export function isAffiliateCoreSnapshotWriteBlocked(): boolean {
  return snapshotWriteBlocked;
}

function getPersistenceConfig() {
  const supabaseUrl = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  const isPlaceholder =
    !serviceRoleKey ||
    serviceRoleKey === "MY_SUPABASE_SERVICE_ROLE_KEY" ||
    serviceRoleKey === "YOUR_SUPABASE_SERVICE_ROLE_KEY";
  const restBaseUrl = supabaseUrl ? supabaseUrl + "/rest/v1" : "";
  const storageBaseUrl = supabaseUrl ? supabaseUrl + "/storage/v1" : "";
  const endpoint = restBaseUrl
    ? restBaseUrl + "/affiliate_state_snapshots"
    : "";
  const signature = `${endpoint}|${serviceRoleKey}`;

  if (
    isPlaceholder ||
    (unauthorizedConfigSignature && unauthorizedConfigSignature === signature)
  ) {
    return {
      supabaseUrl: "",
      restBaseUrl: "",
      storageBaseUrl: "",
      endpoint: "",
      serviceRoleKey: "",
      signature,
    };
  }

  return {
    supabaseUrl,
    restBaseUrl,
    storageBaseUrl,
    endpoint,
    serviceRoleKey,
    signature,
  };
}

export function getEntityTableEndpoint(
  table: AffiliateEntityTableName
): string {
  const config = getPersistenceConfig();
  if (!config.restBaseUrl || !config.serviceRoleKey) {
    return "";
  }
  return `${config.restBaseUrl}/${table}`;
}

function requireOwnerId(ownerId: string): string {
  const normalized = typeof ownerId === "string" ? ownerId.trim() : "";
  if (!normalized) {
    throw new Error("Authenticated owner ID is required for entity persistence.");
  }
  return normalized;
}

export function getSupabaseStorageObjectUrl(
  ownerId: string,
  storagePath: string
): string {
  const cleanOwner = requireOwnerId(ownerId).replace(/[^a-zA-Z0-9_-]/g, "_");
  const cleanPath = storagePath.replace(/^\/+/, "");
  const scopedPath = cleanPath.startsWith(`${cleanOwner}/`)
    ? cleanPath
    : `${cleanOwner}/${cleanPath}`;
  const config = getPersistenceConfig();
  if (!config.storageBaseUrl) {
    return `/storage/${SUPABASE_MEDIA_BUCKET}/${scopedPath}`;
  }
  return `${config.storageBaseUrl}/object/public/${SUPABASE_MEDIA_BUCKET}/${scopedPath}`;
}

const SENSITIVE_PERSISTENCE_FIELD_MARKERS = [
  "token",
  "secret",
  "password",
  "authorization",
  "credential",
  "privatekey",
  "apikey",
  "appkey",
  "clientkey",
  "servicekey",
  "servicerolekey",
  "signingkey",
  "partnerkey",
  "webhooksecret",
  "bearer",
  "cookie",
  "jwt",
] as const;

const SAFE_SECRET_METADATA_FIELD_NAMES = new Set([
  "secretname",
  "secretkeyname",
  "secretidentifier",
]);

function isSensitivePersistenceFieldName(name: string): boolean {
  const normalized = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (SAFE_SECRET_METADATA_FIELD_NAMES.has(normalized)) return false;
  return SENSITIVE_PERSISTENCE_FIELD_MARKERS.some((marker) =>
    normalized.includes(marker)
  );
}

/**
 * Remove credential-shaped properties recursively before writing user-controlled
 * JSON into business tables. Supabase service_role bypasses RLS, so this is a
 * server-side data-minimization boundary, not a replacement for owner checks.
 */
function stripSensitivePersistenceFields(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(stripSensitivePersistenceFields);
  }
  if (value === null || typeof value !== "object") {
    return value;
  }

  const sanitized: Record<string, unknown> = {};
  for (const [key, nestedValue] of Object.entries(
    value as Record<string, unknown>
  )) {
    if (isSensitivePersistenceFieldName(key)) continue;
    sanitized[key] = stripSensitivePersistenceFields(nestedValue);
  }
  return sanitized;
}

export function sanitizeEntityRowForPersistence(
  table: AffiliateEntityTableName,
  row: Record<string, unknown>,
  authenticatedOwnerId: string
): Record<string, unknown> {
  const ownerId = requireOwnerId(authenticatedOwnerId);
  const sanitizedRow = stripSensitivePersistenceFields(row) as Record<
    string,
    unknown
  >;
  const base: Record<string, unknown> = {
    ...sanitizedRow,
    // Authenticated request context always wins over caller-supplied row fields.
    owner_id: ownerId,
  };

  if (table === "video_projects") {
    base.auto_post = false;
  } else if (table === "scheduled_posts") {
    base.published_url = undefined;
    if (base.status === "posted") {
      base.status = "queued";
    }
  } else if (table === "automation_rules") {
    base.enabled = false;
    base.auto_publish_immediately = false;
  } else if (table === "secret_connections") {
    base.storage_location = "server_env_only";
  }

  return base;
}

export function resetAffiliatePersistenceStateForTests(): void {
  unauthorizedConfigSignature = null;
  snapshotRevision = null;
  snapshotWriteBlocked = false;
  writeQueue = Promise.resolve();
}

export function isAffiliatePersistenceConfigured(): boolean {
  const config = getPersistenceConfig();
  return Boolean(config.endpoint && config.serviceRoleKey);
}

/**
 * Verify every table used by the domain API before a release is accepted.
 * A zero-row projection checks table availability without reading customer data.
 */
export async function verifyAffiliateEntityTables(): Promise<void> {
  const config = getPersistenceConfig();
  if (!config.restBaseUrl || !config.serviceRoleKey) {
    throw new Error("Supabase persistence is not configured.");
  }

  const results = await Promise.all(
    AFFILIATE_ENTITY_TABLES.map(async (table) => {
      const response = await fetch(
        `${config.restBaseUrl}/${table}?select=id&limit=0`,
        {
          method: "GET",
          headers: headers(config.serviceRoleKey),
          cache: "no-store",
        }
      );

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          unauthorizedConfigSignature = config.signature;
        }
        throw new Error(
          `Supabase entity table (${table}) verification failed (HTTP ${response.status})`
        );
      }
      return table;
    })
  );

  if (results.length !== AFFILIATE_ENTITY_TABLES.length) {
    throw new Error("Supabase entity table verification was incomplete.");
  }
}

function headers(
  serviceRoleKey: string,
  extra?: Record<string, string>
): HeadersInit {
  return {
    apikey: serviceRoleKey,
    Authorization: "Bearer " + serviceRoleKey,
    "Content-Type": "application/json",
    ...extra,
  };
}

async function readSnapshotRows(options?: {
  throwOnRemoteFailure?: boolean;
}): Promise<Array<{ payload?: AffiliateCoreState }>> {
  const config = getPersistenceConfig();
  if (!config.endpoint || !config.serviceRoleKey) {
    if (options?.throwOnRemoteFailure || process.env.NODE_ENV === "production") {
      throw new Error("Durable Supabase core snapshot persistence is required.");
    }
    return [];
  }

  try {
    const response = await fetch(
      config.endpoint + "?state_key=eq.core_entities&select=payload,revision",
      {
        method: "GET",
        headers: headers(config.serviceRoleKey),
        cache: "no-store",
      }
    );

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        unauthorizedConfigSignature = config.signature;
        if (options?.throwOnRemoteFailure || process.env.NODE_ENV === "production") {
          throw new Error("Supabase state read failed (HTTP " + response.status + ").");
        }
        return [];
      }
      if (options?.throwOnRemoteFailure || process.env.NODE_ENV === "production") {
        throw new Error(
          "Supabase state read failed (HTTP " + response.status + ")"
        );
      }
      return [];
    }

    const rows = (await response.json()) as Array<{
      payload?: AffiliateCoreState;
      revision?: number;
    }>;
    if (
      rows.length > 0 &&
      (!Number.isSafeInteger(rows[0].revision) || Number(rows[0].revision) < 1)
    ) {
      throw new Error("Core snapshot revision is unavailable; the CAS migration is required.");
    }
    return rows;
  } catch (error) {
    if (options?.throwOnRemoteFailure) {
      throw error;
    }
    return [];
  }
}

export async function checkAffiliatePersistence(): Promise<AffiliatePersistenceHealth> {
  if (!isAffiliatePersistenceConfigured()) {
    return { configured: false, reachable: false, hasSnapshot: false };
  }

  try {
    const rows = await readSnapshotRows({ throwOnRemoteFailure: true });
    if (!isAffiliatePersistenceConfigured()) {
      return { configured: false, reachable: false, hasSnapshot: false };
    }
    return {
      configured: true,
      reachable: true,
      hasSnapshot: rows.length > 0,
    };
  } catch {
    return {
      configured: isAffiliatePersistenceConfigured(),
      reachable: false,
      hasSnapshot: false,
    };
  }
}

export async function loadAffiliateCoreState(): Promise<AffiliateCoreState | null> {
  const production = process.env.NODE_ENV === "production";
  try {
    const rows = await readSnapshotRows({ throwOnRemoteFailure: production });
    snapshotRevision = rows[0] ? Number(rows[0].revision) : 0;
    snapshotWriteBlocked = false;
    return rows[0]?.payload ?? null;
  } catch (error) {
    if (production) throw error;
    snapshotRevision = null;
    return null;
  }
}

/**
 * Atomically insert an idempotent domain record. The database uniqueness
 * boundary is (owner_id, idempotency_key), so one owner's key cannot block
 * another owner's request. Callers read the owner-scoped canonical row after
 * this call to handle a concurrent winner.
 */
export async function insertAffiliateEntityRowIfAbsent(
  table: "ai_jobs" | "media_assets",
  row: Record<string, unknown>,
  ownerId: string
): Promise<boolean> {
  const config = getPersistenceConfig();
  if (!config.restBaseUrl || !config.serviceRoleKey) {
    return false;
  }

  const normalizedRow = sanitizeEntityRowForPersistence(table, row, ownerId);
  const response = await fetch(
    `${config.restBaseUrl}/${table}?on_conflict=owner_id,idempotency_key`,
    {
      method: "POST",
      headers: headers(config.serviceRoleKey, {
        Prefer: "resolution=ignore-duplicates,return=minimal",
      }),
      body: JSON.stringify([normalizedRow]),
    }
  );

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      unauthorizedConfigSignature = config.signature;
      return false;
    }
    throw new Error(
      `Supabase entity table (${table}) idempotent insert failed (HTTP ${response.status})`
    );
  }

  return true;
}

export async function upsertAffiliateEntityRow(
  table: AffiliateEntityTableName,
  row: Record<string, unknown>,
  ownerId: string
): Promise<boolean> {
  const authenticatedOwnerId = requireOwnerId(ownerId);
  const config = getPersistenceConfig();
  if (!config.restBaseUrl || !config.serviceRoleKey) {
    return false;
  }

  const normalizedRow = sanitizeEntityRowForPersistence(table, row, authenticatedOwnerId);

  const response = await fetch(`${config.restBaseUrl}/${table}?on_conflict=id`, {
    method: "POST",
    headers: headers(config.serviceRoleKey, {
      Prefer: "resolution=merge-duplicates,return=minimal",
    }),
    body: JSON.stringify([normalizedRow]),
  });

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      unauthorizedConfigSignature = config.signature;
      return false;
    }
    throw new Error(
      `Supabase entity table (${table}) write failed (HTTP ${response.status})`
    );
  }

  return true;
}

export async function queryAffiliateEntityTable<T = Record<string, unknown>>(
  table: AffiliateEntityTableName,
  ownerId: string,
  extraQuery = "order=created_date.desc"
): Promise<T[]> {
  const authenticatedOwnerId = requireOwnerId(ownerId);
  const config = getPersistenceConfig();
  if (!config.restBaseUrl || !config.serviceRoleKey) {
    return [];
  }

  const query = `select=*&owner_id=eq.${encodeURIComponent(authenticatedOwnerId)}&${extraQuery}`;
  const response = await fetch(`${config.restBaseUrl}/${table}?${query}`, {
    method: "GET",
    headers: headers(config.serviceRoleKey),
    cache: "no-store",
  });

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      unauthorizedConfigSignature = config.signature;
    }
    throw new Error(
      `Supabase entity table (${table}) read failed (HTTP ${response.status})`
    );
  }

  return (await response.json()) as T[];
}

let writeQueue: Promise<void> = Promise.resolve();

export async function saveAffiliateCoreState(
  state: AffiliateCoreState
): Promise<void> {
  const snapshot = JSON.parse(JSON.stringify(state)) as AffiliateCoreState;

  const write = writeQueue.then(async () => {
    const config = getPersistenceConfig();
    if (!config.endpoint || !config.serviceRoleKey) {
      if (process.env.NODE_ENV === "production") {
        throw new Error("Durable Supabase core snapshot persistence is required.");
      }
      return;
    }

    // Refresh the revision on first use. Production boot normally calls load first,
    // but this protects other entry points from silently overwriting an existing row.
    if (snapshotRevision === null) {
      const rows = await readSnapshotRows({ throwOnRemoteFailure: process.env.NODE_ENV === "production" });
      snapshotRevision = rows[0] ? Number(rows[0].revision) : 0;
    }

    const expectedRevision = snapshotRevision;
    const timestamp = new Date().toISOString();
    let response: Response;

    if (expectedRevision === 0) {
      // Create only when absent. A concurrent first writer wins; the loser must reload
      // rather than replacing the winner's state.
      response = await fetch(config.endpoint + "?on_conflict=state_key", {
        method: "POST",
        headers: headers(config.serviceRoleKey, {
          Prefer: "resolution=ignore-duplicates,return=representation",
        }),
        body: JSON.stringify([{
          state_key: "core_entities",
          payload: snapshot,
          revision: 1,
          updated_at: timestamp,
        }]),
      });
    } else {
      // Compare-and-swap: a different process that wrote after our last read will
      // make this filtered update return no rows, preventing a lost update.
      response = await fetch(
        config.endpoint +
          "?state_key=eq.core_entities&revision=eq." +
          encodeURIComponent(String(expectedRevision)),
        {
          method: "PATCH",
          headers: headers(config.serviceRoleKey, {
            Prefer: "return=representation",
          }),
          body: JSON.stringify({
            payload: snapshot,
            revision: expectedRevision + 1,
            updated_at: timestamp,
          }),
        }
      );
    }

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        unauthorizedConfigSignature = config.signature;
      }
      if (response.status === 409 || response.status === 412) {
        snapshotWriteBlocked = true;
        throw new Error("SNAPSHOT_WRITE_CONFLICT: core state changed in another process; reload before retrying.");
      }
      throw new Error("Supabase state write failed (HTTP " + response.status + ")");
    }

    const written = (await response.json().catch(() => [])) as Array<{ revision?: number }>;
    const expectedWrittenRevision = expectedRevision + 1;
    if (
      written.length !== 1 ||
      Number(written[0]?.revision) !== expectedWrittenRevision
    ) {
      snapshotWriteBlocked = true;
      throw new Error("SNAPSHOT_WRITE_CONFLICT: core state was not updated at the expected revision.");
    }
    snapshotRevision = expectedWrittenRevision;
  });

  writeQueue = write.catch(() => {
    // A failed/ambiguous production write can leave this process's in-memory state
    // ahead of durable storage. Stop serving application APIs until a fresh load.
    if (process.env.NODE_ENV === "production") snapshotWriteBlocked = true;
  });
  await write;
}
