export interface AffiliateCoreState {
  owner_id?: string;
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

const OWNER_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function requireOwnerId(ownerId: string): string {
  const normalized = typeof ownerId === "string" ? ownerId.trim().toLowerCase() : "";
  if (!OWNER_ID_PATTERN.test(normalized)) {
    throw new Error("A verified UUID ownerId is required for Affiliate data access");
  }
  return normalized;
}

// Tracks a (endpoint + serviceRoleKey) signature that returned HTTP 401/403 from Supabase
// so we fail closed / downgrade without spamming unauthorized requests.
let unauthorizedConfigSignature: string | null = null;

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

export function getSupabaseStorageObjectUrl(
  ownerId: string,
  storagePath: string
): string {
  const cleanOwner = requireOwnerId(ownerId);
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
  ownerId: string
): Record<string, unknown> {
  // The authenticated server context is authoritative; never trust row.owner_id or created_by_id.
  const verifiedOwnerId = requireOwnerId(ownerId);

  const base: Record<string, unknown> = {
    ...row,
    owner_id: verifiedOwnerId,
    created_by_id: verifiedOwnerId,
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
}): Promise<Array<{ payload?: AffiliateCoreState }>> {
  const config = getPersistenceConfig();
  if (!config.endpoint || !config.serviceRoleKey) {
    return [];
  }

  try {
    const response = await fetch(
      config.endpoint + "?state_key=eq.core_entities&select=payload",
      {
        method: "GET",
        headers: headers(config.serviceRoleKey),
        cache: "no-store",
      }
    );

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        unauthorizedConfigSignature = config.signature;
        return [];
      }
      if (options?.throwOnRemoteFailure) {
        throw new Error(
          "Supabase state read failed (HTTP " + response.status + ")"
        );
      }
      return [];
    }

    return (await response.json()) as Array<{ payload?: AffiliateCoreState }>;
  } catch (error) {
    if (options?.throwOnRemoteFailure) {
      throw error;
    }
    return [];
  }
}

export async function checkAffiliatePersistence(ownerId?: string): Promise<AffiliatePersistenceHealth> {
  if (!isAffiliatePersistenceConfigured()) {
    return { configured: false, reachable: false, hasSnapshot: false };
  }

  try {
    const verifiedOwnerId = ownerId ? requireOwnerId(ownerId) : undefined;
    const rows = await readSnapshotRows({ throwOnRemoteFailure: true });
    if (!isAffiliatePersistenceConfigured()) {
      return { configured: false, reachable: false, hasSnapshot: false };
    }
    return {
      configured: true,
      reachable: true,
      hasSnapshot: verifiedOwnerId
        ? rows.some((row) => row.payload?.owner_id === verifiedOwnerId)
        : rows.length > 0,
    };
  } catch {
    return { configured: true, reachable: false, hasSnapshot: false };
  }
}

export async function loadAffiliateCoreState(ownerId: string): Promise<AffiliateCoreState | null> {
  const verifiedOwnerId = requireOwnerId(ownerId);
  try {
    const rows = await readSnapshotRows();
    const payload = rows[0]?.payload;
    if (!payload || payload.owner_id !== verifiedOwnerId) return null;

    const scopeRows = (values: unknown[] | undefined) =>
      (Array.isArray(values) ? values : []).filter(
        (value) =>
          Boolean(value) &&
          typeof value === "object" &&
          !Array.isArray(value) &&
          (value as Record<string, unknown>).owner_id === verifiedOwnerId
      );
    const scopeDeletedRows = (values: Array<[string, unknown]> | undefined) =>
      (Array.isArray(values) ? values : []).filter(
        (entry) =>
          Array.isArray(entry) &&
          entry.length === 2 &&
          Boolean(entry[1]) &&
          typeof entry[1] === "object" &&
          !Array.isArray(entry[1]) &&
          (entry[1] as Record<string, unknown>).owner_id === verifiedOwnerId
      );

    return {
      ...payload,
      videoProjects: scopeRows(payload.videoProjects),
      scheduledPosts: scopeRows(payload.scheduledPosts),
      users: scopeRows(payload.users),
      deletedVideoProjects: scopeDeletedRows(payload.deletedVideoProjects),
      deletedScheduledPosts: scopeDeletedRows(payload.deletedScheduledPosts),
    };
  } catch {
    return null;
  }
}

export async function upsertAffiliateEntityRow(
  table: AffiliateEntityTableName,
  row: Record<string, unknown>,
  ownerId: string
): Promise<boolean> {
  const config = getPersistenceConfig();
  if (!config.restBaseUrl || !config.serviceRoleKey) {
    return false;
  }

  const verifiedOwnerId = requireOwnerId(ownerId);
  const normalizedRow = sanitizeEntityRowForPersistence(table, row, verifiedOwnerId);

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
  const verifiedOwnerId = requireOwnerId(ownerId);
  const config = getPersistenceConfig();
  if (!config.restBaseUrl || !config.serviceRoleKey) {
    return [];
  }

  const query = `select=*&owner_id=eq.${encodeURIComponent(verifiedOwnerId)}&${extraQuery}`;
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
  state: AffiliateCoreState,
  ownerId: string
): Promise<void> {
  const verifiedOwnerId = requireOwnerId(ownerId);
  const stampOwner = (values: unknown[] | undefined) =>
    (Array.isArray(values) ? values : []).map((value) =>
      value && typeof value === "object" && !Array.isArray(value)
        ? { ...(value as Record<string, unknown>), owner_id: verifiedOwnerId, created_by_id: verifiedOwnerId }
        : value
    );
  const stampDeletedOwner = (values: Array<[string, unknown]> | undefined) =>
    (Array.isArray(values) ? values : []).map(([id, value]) => [
      id,
      value && typeof value === "object" && !Array.isArray(value)
        ? { ...(value as Record<string, unknown>), owner_id: verifiedOwnerId, created_by_id: verifiedOwnerId }
        : value,
    ] as [string, unknown]);
  const snapshot = JSON.parse(JSON.stringify({
    ...state,
    owner_id: verifiedOwnerId,
    videoProjects: stampOwner(state.videoProjects),
    scheduledPosts: stampOwner(state.scheduledPosts),
    users: stampOwner(state.users),
    deletedVideoProjects: stampDeletedOwner(state.deletedVideoProjects),
    deletedScheduledPosts: stampDeletedOwner(state.deletedScheduledPosts),
  })) as AffiliateCoreState;

  const write = writeQueue.then(async () => {
    const config = getPersistenceConfig();
    if (!config.endpoint || !config.serviceRoleKey) {
      return;
    }

    const existingRows = await readSnapshotRows({ throwOnRemoteFailure: true });
    if (!isAffiliatePersistenceConfigured()) return;
    if (existingRows.length > 0 && existingRows[0]?.payload?.owner_id !== verifiedOwnerId) {
      throw new Error("Refusing to overwrite an unscoped or differently owned Affiliate snapshot");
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
      if (response.status === 401 || response.status === 403) {
        unauthorizedConfigSignature = config.signature;
        return;
      }
      throw new Error(
        "Supabase state write failed (HTTP " + response.status + ")"
      );
    }
  });

  writeQueue = write.catch(() => undefined);
  await write;
}
