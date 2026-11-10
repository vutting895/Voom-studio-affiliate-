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
// The last snapshot revision observed by this process. Undefined means it has not been loaded yet.
let snapshotUpdatedAt: string | null | undefined;

function getPersistenceConfig() {
  const configuredSupabaseUrl = (process.env.SUPABASE_URL || "").trim();
  let supabaseUrl = "";
  try {
    const parsedUrl = new URL(configuredSupabaseUrl);
    if (
      parsedUrl.protocol === "https:" &&
      !parsedUrl.username &&
      !parsedUrl.password &&
      parsedUrl.pathname === "/" &&
      !parsedUrl.search &&
      !parsedUrl.hash
    ) {
      supabaseUrl = parsedUrl.origin;
    }
  } catch {
    // Invalid or non-HTTPS Supabase URLs remain unconfigured; never send the service-role key.
  }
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

export function getSupabaseStorageObjectUrl(
  ownerId: string,
  storagePath: string
): string {
  const cleanOwner = (ownerId || "usr_01").replace(/[^a-zA-Z0-9_-]/g, "_");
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

export function sanitizeEntityRowForPersistence(
  table: AffiliateEntityTableName,
  row: Record<string, unknown>,
  defaultOwnerId = "usr_01"
): Record<string, unknown> {
  const ownerId =
    typeof row.owner_id === "string" && row.owner_id.trim()
      ? row.owner_id.trim()
      : typeof row.created_by_id === "string" && row.created_by_id.trim()
      ? row.created_by_id.trim()
      : defaultOwnerId;

  const base: Record<string, unknown> = {
    ...row,
    owner_id: ownerId,
  };

  // Never persist raw tokens or secrets in any database table
  delete base.access_token;
  delete base.refresh_token;
  delete base.oauth_token;
  delete base.client_secret;
  delete base.raw_secret;
  delete base.secret_value;
  delete base.api_key;
  delete base.app_key;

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
  snapshotUpdatedAt = undefined;
  writeQueue = Promise.resolve();
}

export function isAffiliatePersistenceConfigured(): boolean {
  const config = getPersistenceConfig();
  return Boolean(config.endpoint && config.serviceRoleKey);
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
}): Promise<Array<{ payload?: AffiliateCoreState; updated_at?: string }>> {
  const config = getPersistenceConfig();
  if (!config.endpoint || !config.serviceRoleKey) {
    return [];
  }

  try {
    const response = await fetch(
      config.endpoint + "?state_key=eq.core_entities&select=payload,updated_at",
      {
        method: "GET",
        headers: headers(config.serviceRoleKey),
        cache: "no-store",
      }
    );

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        unauthorizedConfigSignature = config.signature;
        if (options?.throwOnRemoteFailure) {
          throw new Error("Supabase state read unauthorized (HTTP " + response.status + ")");
        }
        return [];
      }
      if (options?.throwOnRemoteFailure) {
        throw new Error(
          "Supabase state read failed (HTTP " + response.status + ")"
        );
      }
      return [];
    }

    return (await response.json()) as Array<{ payload?: AffiliateCoreState; updated_at?: string }>;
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
    return { configured: true, reachable: false, hasSnapshot: false };
  }
}

export async function loadAffiliateCoreState(options?: {
  throwOnRemoteFailure?: boolean;
}): Promise<AffiliateCoreState | null> {
  if (options?.throwOnRemoteFailure) {
    const rows = await readSnapshotRows({ throwOnRemoteFailure: true });
    snapshotUpdatedAt = rows[0]?.updated_at ?? null;
    return rows[0]?.payload ?? null;
  }
  try {
    const rows = await readSnapshotRows();
    snapshotUpdatedAt = rows[0]?.updated_at ?? null;
    return rows[0]?.payload ?? null;
  } catch {
    return null;
  }
}

export async function upsertAffiliateEntityRow(
  table: AffiliateEntityTableName,
  row: Record<string, unknown>,
  ownerId = "usr_01"
): Promise<boolean> {
  const config = getPersistenceConfig();
  if (!config.restBaseUrl || !config.serviceRoleKey) {
    return false;
  }

  const normalizedRow = sanitizeEntityRowForPersistence(table, row, ownerId);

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
  ownerId = "usr_01",
  extraQuery = "order=created_date.desc"
): Promise<T[]> {
  const config = getPersistenceConfig();
  if (!config.restBaseUrl || !config.serviceRoleKey) {
    return [];
  }

  const query = `select=*&owner_id=eq.${encodeURIComponent(ownerId)}&${extraQuery}`;
  const response = await fetch(`${config.restBaseUrl}/${table}?${query}`, {
    method: "GET",
    headers: headers(config.serviceRoleKey),
    cache: "no-store",
  });

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      unauthorizedConfigSignature = config.signature;
      return [];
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
      return;
    }

    // A process-local queue prevents same-instance races. The updated_at predicate
    // below is the cross-instance compare-and-swap that prevents stale snapshots
    // from silently overwriting a newer write from another Fly machine.
    if (snapshotUpdatedAt === undefined) {
      const currentRows = await readSnapshotRows({ throwOnRemoteFailure: true });
      snapshotUpdatedAt = currentRows[0]?.updated_at ?? null;
    }

    const previousUpdatedAt = snapshotUpdatedAt;
    const nextUpdatedAt = new Date(
      Math.max(Date.now(), previousUpdatedAt ? Date.parse(previousUpdatedAt) + 1 : 0)
    ).toISOString();
    const row = {
      state_key: "core_entities",
      payload: snapshot,
      updated_at: nextUpdatedAt,
    };

    const isInitialInsert = previousUpdatedAt === null;
    const url = isInitialInsert
      ? config.endpoint + "?on_conflict=state_key&select=updated_at"
      : config.endpoint +
        "?state_key=eq.core_entities&updated_at=eq." +
        encodeURIComponent(previousUpdatedAt) +
        "&select=updated_at";
    const response = await fetch(url, {
      method: isInitialInsert ? "POST" : "PATCH",
      headers: headers(config.serviceRoleKey, {
        Prefer: isInitialInsert
          ? "resolution=ignore-duplicates,return=representation"
          : "return=representation",
      }),
      body: JSON.stringify(isInitialInsert ? [row] : row),
    });

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        unauthorizedConfigSignature = config.signature;
        throw new Error("Supabase state write unauthorized (HTTP " + response.status + ")");
      }
      throw new Error(
        "Supabase state write failed (HTTP " + response.status + ")"
      );
    }

    const affectedRows = (await response.json()) as Array<{ updated_at?: string }>;
    if (!Array.isArray(affectedRows) || affectedRows.length !== 1) {
      throw new Error(
        "Supabase snapshot write conflict: another instance changed the snapshot; reload and reconcile before retrying."
      );
    }
    snapshotUpdatedAt = affectedRows[0].updated_at ?? nextUpdatedAt;
  });

  writeQueue = write.catch(() => undefined);
  await write;
}
