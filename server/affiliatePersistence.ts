export interface V2DomainSnapshot {
  products?: unknown[];
  affiliateLinks?: unknown[];
  campaigns?: unknown[];
  approvalQueue?: unknown[];
  auditLogs?: unknown[];
}

export interface AffiliateCoreState {
  videoProjects: unknown[];
  scheduledPosts: unknown[];
  users: unknown[];
  deletedVideoProjects?: Array<[string, unknown]>;
  deletedScheduledPosts?: Array<[string, unknown]>;
  v2DomainState?: V2DomainSnapshot;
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

const VERIFIED_OWNER_UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function requireVerifiedOwnerId(ownerId: string, purpose: string): string {
  const normalized = typeof ownerId === "string" ? ownerId.trim() : "";
  if (!VERIFIED_OWNER_UUID_PATTERN.test(normalized)) {
    throw new Error(`Verified Supabase owner UUID is required for ${purpose}`);
  }
  return normalized.toLowerCase();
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
  const verifiedOwnerId = requireVerifiedOwnerId(ownerId, "storage paths");
  const cleanOwner = verifiedOwnerId.replace(/[^a-zA-Z0-9_-]/g, "_");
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
  const verifiedOwnerId = requireVerifiedOwnerId(ownerId, "persistence");

  const suppliedOwnerId =
    typeof row.owner_id === "string" ? row.owner_id.trim() : "";
  if (
    suppliedOwnerId &&
    suppliedOwnerId.toLowerCase() !== verifiedOwnerId.toLowerCase()
  ) {
    throw new Error("Persistence owner mismatch");
  }

  const base: Record<string, unknown> = {
    ...row,
    owner_id: verifiedOwnerId,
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

export async function loadAffiliateCoreState(): Promise<AffiliateCoreState | null> {
  try {
    const rows = await readSnapshotRows();
    return rows[0]?.payload ?? null;
  } catch {
    return null;
  }
}

export async function upsertAffiliateEntityRow(
  table: AffiliateEntityTableName,
  row: Record<string, unknown>,
  ownerId: string
): Promise<boolean> {
  ownerId = requireVerifiedOwnerId(ownerId, "persistence");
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
  ownerId: string,
  extraQuery = "order=created_date.desc"
): Promise<T[]> {
  ownerId = requireVerifiedOwnerId(ownerId, "persistence queries");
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
