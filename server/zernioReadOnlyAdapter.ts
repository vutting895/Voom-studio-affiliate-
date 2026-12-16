import type { SocialPlatform } from "../functions/socialPublishingGuard.ts";

const ZERNIO_API_BASE = "https://zernio.com/api/v1";
const DEFAULT_TIMEOUT_MS = 8_000;

export type ZernioAccount = {
  id: string;
  platform: SocialPlatform | string;
  username?: string;
  displayName?: string;
  profileUrl?: string;
  status?: string;
};

export type ZernioReadResult<T> =
  | { ok: true; data: T; checkedAt: string }
  | { ok: false; code: "NOT_CONFIGURED" | "FORBIDDEN" | "UPSTREAM_ERROR" | "INVALID_RESPONSE"; message: string };

export type ZernioReadOnlyConfig = {
  apiKey?: string;
  profileId?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
};

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function safeFailure(status?: number): ZernioReadResult<never> {
  if (status === 401 || status === 403) {
    return { ok: false, code: "FORBIDDEN", message: "Zernio rejected the read-only credentials or profile scope." };
  }
  return { ok: false, code: "UPSTREAM_ERROR", message: "Zernio read request failed. Provider response details were withheld." };
}

/**
 * Minimal read-only Zernio client.
 *
 * Security invariants:
 * - Only fixed GET endpoints are exposed; there are no write methods.
 * - A Zernio profile ID is required and always applied to list operations.
 * - Account-scoped reads first verify that the account belongs to that profile.
 * - API keys are read from server configuration and never returned or logged.
 * - Configure the key in Zernio with permission=read and scope limited to this profile.
 */
export function createZernioReadOnlyAdapter(config: ZernioReadOnlyConfig = {}) {
  const apiKey = config.apiKey ?? process.env.ZERNIO_API_KEY;
  const profileId = config.profileId ?? process.env.ZERNIO_PROFILE_ID;
  const fetchImpl = config.fetchImpl ?? fetch;
  const timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  async function get(path: string, query: Record<string, string> = {}): Promise<ZernioReadResult<unknown>> {
    if (!apiKey || !profileId) {
      return { ok: false, code: "NOT_CONFIGURED", message: "ZERNIO_API_KEY and ZERNIO_PROFILE_ID must be configured server-side." };
    }

    const url = new URL(path.replace(/^\/+/, ""), `${ZERNIO_API_BASE}/`);
    url.searchParams.set("profileId", profileId);
    for (const [key, value] of Object.entries(query)) {
      if (value) url.searchParams.set(key, value);
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(url.toString(), {
        method: "GET",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          Accept: "application/json",
        },
        signal: controller.signal,
      });
      if (!response.ok) return safeFailure(response.status);

      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        return { ok: false, code: "INVALID_RESPONSE", message: "Zernio returned invalid JSON." };
      }
      return { ok: true, data: payload, checkedAt: new Date().toISOString() };
    } catch {
      return { ok: false, code: "UPSTREAM_ERROR", message: "Zernio is unavailable or the read request timed out." };
    } finally {
      clearTimeout(timeout);
    }
  }

  async function listAccounts(): Promise<ZernioReadResult<ZernioAccount[]>> {
    const result = await get("/accounts");
    if (result.ok === false) return { ok: false, code: result.code, message: result.message };
    const payload = result.data;
    const rows = Array.isArray(payload)
      ? payload
      : isRecord(payload) && Array.isArray(payload.accounts)
        ? payload.accounts
        : null;
    if (!rows) return { ok: false, code: "INVALID_RESPONSE", message: "Zernio account response did not match the expected schema." };
    if (!rows.every((row) => isRecord(row) && typeof row._id === "string" && row._id.length > 0 && typeof row.platform === "string" && row.platform.length > 0)) {
      return { ok: false, code: "INVALID_RESPONSE", message: "Zernio account response contained an invalid account record." };
    }
    const accounts = rows.map((row) => {
      const account = row as JsonRecord;
      return {
        id: account._id as string,
        platform: account.platform as string,
        ...(typeof account.username === "string" ? { username: account.username } : {}),
        ...(typeof account.displayName === "string" ? { displayName: account.displayName } : {}),
        ...(typeof account.profileUrl === "string" ? { profileUrl: account.profileUrl } : {}),
        ...(typeof account.status === "string" ? { status: account.status } : {}),
      };
    });
    return { ok: true, data: accounts, checkedAt: result.checkedAt };
  }

  async function listPosts(): Promise<ZernioReadResult<unknown[]>> {
    const result = await get("/posts");
    if (result.ok === false) return { ok: false, code: result.code, message: result.message };
    const payload = result.data;
    const rows = Array.isArray(payload)
      ? payload
      : isRecord(payload) && Array.isArray(payload.posts)
        ? payload.posts
        : null;
    if (!rows || !rows.every(isRecord)) {
      return { ok: false, code: "INVALID_RESPONSE", message: "Zernio post response did not match the expected schema." };
    }
    return { ok: true, data: rows, checkedAt: result.checkedAt };
  }

  async function getAccountHealth(accountId: string): Promise<ZernioReadResult<unknown>> {
    if (!accountId || accountId.trim() !== accountId) {
      return { ok: false, code: "INVALID_RESPONSE", message: "A valid account ID is required." };
    }
    const accounts = await listAccounts();
    if (!accounts.ok) return accounts;
    if (!accounts.data.some((account) => account.id === accountId)) {
      return { ok: false, code: "FORBIDDEN", message: "Account is outside the configured Zernio profile." };
    }
    return get(`/accounts/${encodeURIComponent(accountId)}/health`);
  }

  async function getAnalytics(range: { fromDate: string; toDate: string }, accountId?: string, platform?: string) {
    if (!isValidIsoDate(range.fromDate) || !isValidIsoDate(range.toDate) || range.fromDate > range.toDate) {
      return { ok: false as const, code: "INVALID_RESPONSE" as const, message: "A valid YYYY-MM-DD date range is required." };
    }
    if (accountId) {
      const accounts = await listAccounts();
      if (!accounts.ok) return accounts;
      if (!accounts.data.some((account) => account.id === accountId)) {
        return { ok: false as const, code: "FORBIDDEN" as const, message: "Account is outside the configured Zernio profile." };
      }
    }
    return get("/analytics", {
      fromDate: range.fromDate,
      toDate: range.toDate,
      ...(accountId ? { accountId } : {}),
      ...(platform ? { platform } : {}),
    });
  }

  return Object.freeze({ listAccounts, listPosts, getAccountHealth, getAnalytics });
}
