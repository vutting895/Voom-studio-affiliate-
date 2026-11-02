export interface TenantAffiliateCoreState {
  videoProjects: unknown[];
  scheduledPosts: unknown[];
  users: unknown[];
  deletedVideoProjects?: Array<[string, unknown]>;
  deletedScheduledPosts?: Array<[string, unknown]>;
}

export interface TenantAffiliateSnapshot {
  payload: TenantAffiliateCoreState;
  revision: number;
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function getConfig() {
  const supabaseUrl = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  return {
    restUrl: supabaseUrl ? supabaseUrl + "/rest/v1" : "",
    serviceRoleKey,
  };
}

function assertTenantId(tenantId: string): void {
  if (!isUuid(tenantId)) {
    throw new Error("A verified Supabase Auth tenant UUID is required");
  }
}

function getHeaders(serviceRoleKey: string): HeadersInit {
  return {
    apikey: serviceRoleKey,
    Authorization: "Bearer " + serviceRoleKey,
    "Content-Type": "application/json",
  };
}

function requireConfig() {
  const config = getConfig();
  if (!config.restUrl || !config.serviceRoleKey) {
    throw new Error("Tenant persistence is not configured");
  }
  return config;
}

/**
 * Reads only the supplied tenant's snapshot. Callers must derive tenantId from
 * a server-verified Supabase Auth identity, never from request JSON or headers.
 */
export async function loadTenantAffiliateState(
  tenantId: string
): Promise<TenantAffiliateSnapshot | null> {
  assertTenantId(tenantId);
  const config = requireConfig();
  const query = new URLSearchParams({
    tenant_id: "eq." + tenantId,
    state_key: "eq.core_entities",
    select: "payload,revision",
    limit: "1",
  });
  const response = await fetch(
    config.restUrl + "/affiliate_tenant_snapshots?" + query.toString(),
    { method: "GET", headers: getHeaders(config.serviceRoleKey), cache: "no-store" }
  );

  if (!response.ok) {
    throw new Error("Tenant snapshot read failed (HTTP " + response.status + ")");
  }

  const rows = (await response.json()) as TenantAffiliateSnapshot[];
  const row = rows[0];
  if (!row) return null;
  if (!Number.isSafeInteger(row.revision) || row.revision < 1) {
    throw new Error("Tenant snapshot returned an invalid revision");
  }
  return { payload: row.payload, revision: row.revision };
}

/**
 * Atomically creates or updates a tenant snapshot using the revision returned
 * by loadTenantAffiliateState. A stale concurrent writer fails with a conflict.
 */
export async function saveTenantAffiliateState(
  tenantId: string,
  state: TenantAffiliateCoreState,
  expectedRevision: number
): Promise<number> {
  assertTenantId(tenantId);
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0) {
    throw new Error("A non-negative expected snapshot revision is required");
  }
  const config = requireConfig();
  const snapshot = JSON.parse(JSON.stringify(state)) as TenantAffiliateCoreState;
  const response = await fetch(
    config.restUrl + "/rpc/save_affiliate_tenant_snapshot",
    {
      method: "POST",
      headers: getHeaders(config.serviceRoleKey),
      body: JSON.stringify({
        p_tenant_id: tenantId,
        p_payload: snapshot,
        p_expected_revision: expectedRevision,
      }),
      cache: "no-store",
    }
  );

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    if (response.status === 409 || detail.includes("40001") || detail.includes("revision conflict")) {
      throw new Error("Tenant snapshot revision conflict; reload before retrying");
    }
    throw new Error("Tenant snapshot write failed (HTTP " + response.status + ")");
  }

  const revision = await response.json();
  if (!Number.isSafeInteger(revision) || revision < 1) {
    throw new Error("Tenant snapshot write returned an invalid revision");
  }
  return revision as number;
}
