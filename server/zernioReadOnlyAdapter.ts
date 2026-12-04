import type { SocialPlatform } from "../functions/socialPublishingGuard.ts";

const ZERNIO_API_BASE = "https://zernio.com/api/v1";
const DEFAULT_TIMEOUT_MS = 8_000;
const DEFAULT_PAGE_LIMIT = 500;
const MAX_ACCOUNT_PAGES = 10;
const MAX_ACCOUNT_RECORDS = 5_000;
const SOCIAL_PLATFORMS = new Set<SocialPlatform>(["tiktok", "youtube", "instagram", "facebook"]);

export type ZernioPagination = {
  limit?: number;
  nextCursor?: string | null;
  page?: number;
  total?: number;
  pages?: number;
};

export type ZernioAccount = {
  id: string;
  platform: SocialPlatform | string;
  username?: string;
  displayName?: string;
  profileUrl?: string;
  status?: string;
};

export type ZernioListOptions = {
  cursor?: string;
  limit?: number;
  platform?: SocialPlatform;
};

export type ZernioPostListOptions = ZernioListOptions & {
  accountId?: string;
  platform?: SocialPlatform;
  view?: "summary";
};

export type ZernioReadResult<T> =
  | { ok: true; data: T; checkedAt: string; pagination?: ZernioPagination }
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
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function validLimit(value: number | undefined): boolean {
  return value === undefined || (Number.isInteger(value) && value >= 1 && value <= DEFAULT_PAGE_LIMIT);
}

function readPagination(payload: JsonRecord): ZernioPagination | null | undefined {
  if (!("pagination" in payload) || payload.pagination === null) return payload.pagination === null ? null : undefined;
  if (!isRecord(payload.pagination)) return null;
  const raw = payload.pagination;
  const result: ZernioPagination = {};
  for (const key of ["limit", "page", "total", "pages"] as const) {
    const value = raw[key];
    if (value !== undefined) {
      if (typeof value !== "number" || !Number.isInteger(value) || value < 0) return null;
      result[key] = value;
    }
  }
  const cursor = raw.nextCursor;
  if (cursor !== undefined && cursor !== null && (typeof cursor !== "string" || cursor.length === 0)) return null;
  if (cursor !== undefined) result.nextCursor = cursor as string | null;
  return result;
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
 * - A Zernio profile ID is required and always applied to every request.
 * - Account-scoped reads verify account membership across bounded account pages.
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

    const url = new URL(path.replace(/^\\/+/, ""), `${ZERNIO_API_BASE}/`);
    url.searchParams.set("profileId", profileId);
    for (const [key, value] of Object.entries(query)) {
      if (key === "profileId") continue;
      url.searchParams.set(key, value);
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

  async function listAccounts(options: ZernioListOptions = {}): Promise<ZernioReadResult<ZernioAccount[]>> {
    if (!validLimit(options.limit) || (options.cursor !== undefined && options.cursor.length === 0) ||
        (options.platform !== undefined && !SOCIAL_PLATFORMS.has(options.platform))) {
      return { ok: false, code: "INVALID_RESPONSE", message: "Account pagination options are invalid." };
    }
    const result = await get("/accounts", {
      ...(options.cursor ? { cursor: options.cursor } : {}),
      ...(options.limit !== undefined ? { limit: String(options.limit) } : {}),
      ...(options.platform ? { platform: options.platform } : {}),
    });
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
    const pagination = isRecord(payload) ? readPagination(payload) : undefined;
    if (isRecord(payload) && "pagination" in payload && pagination === null) {
      return { ok: false, code: "INVALID_RESPONSE", message: "Zernio account pagination metadata was malformed." };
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
    return { ok: true, data: accounts, checkedAt: result.checkedAt, ...(pagination ? { pagination } : {}) };
  }

  async function listAllAccounts(budget: { maxPages?: number; maxRecords?: number } = {}): Promise<ZernioReadResult<ZernioAccount[]>> {
    const maxPages = budget.maxPages ?? MAX_ACCOUNT_PAGES;
    const maxRecords = budget.maxRecords ?? MAX_ACCOUNT_RECORDS;
    if (!Number.isInteger(maxPages) || maxPages < 1 || maxPages > MAX_ACCOUNT_PAGES ||
        !Number.isInteger(maxRecords) || maxRecords < 1 || maxRecords > MAX_ACCOUNT_RECORDS) {
      return { ok: false, code: "INVALID_RESPONSE", message: "Account pagination budget is invalid." };
    }

    const all: ZernioAccount[] = [];
    const seenIds = new Set<string>();
    const seenCursors = new Set<string>();
    let cursor: string | undefined;
    let checkedAt = new Date().toISOString();

    for (let page = 0; page < maxPages; page += 1) {
      const result = await listAccounts({ cursor, limit: DEFAULT_PAGE_LIMIT });
      if (!result.ok) return result;
      checkedAt = result.checkedAt;
      for (const account of result.data) {
        if (seenIds.has(account.id)) {
          return { ok: false, code: "INVALID_RESPONSE", message: "Zernio account pagination contained a duplicate account ID." };
        }
        seenIds.add(account.id);
        all.push(account);
        if (all.length > maxRecords) {
          return { ok: false, code: "INVALID_RESPONSE", message: "Zernio account pagination exceeded the configured record budget." };
        }
      }

      const nextCursor = result.pagination?.nextCursor;
      if (typeof nextCursor !== "string" || nextCursor.length === 0) {
        return { ok: true, data: all, checkedAt };
      }
      if (seenCursors.has(nextCursor)) {
        return { ok: false, code: "INVALID_RESPONSE", message: "Zernio account pagination repeated a cursor." };
      }
      seenCursors.add(nextCursor);
      cursor = nextCursor;
    }

    return { ok: false, code: "INVALID_RESPONSE", message: "Zernio account pagination exceeded the configured page budget." };
  }

  async function listPosts(options: ZernioPostListOptions = {}): Promise<ZernioReadResult<unknown[]>> {
    if (!validLimit(options.limit) || (options.cursor !== undefined && options.cursor.length === 0) ||
        (options.accountId !== undefined && options.accountId.trim() !== options.accountId) ||
        (options.platform !== undefined && !SOCIAL_PLATFORMS.has(options.platform)) ||
        (options.view !== undefined && options.view !== "summary")) {
      return { ok: false, code: "INVALID_RESPONSE", message: "Post query options are invalid." };
    }

    if (options.accountId) {
      const accounts = await listAllAccounts();
      if (!accounts.ok) return accounts;
      if (!accounts.data.some((account) => account.id === options.accountId)) {
        return { ok: false, code: "FORBIDDEN", message: "Account is outside the configured Zernio profile." };
      }
    }

    const result = await get("/posts", {
      ...(options.accountId ? { accountId: options.accountId } : {}),
      ...(options.platform ? { platform: options.platform } : {}),
      ...(options.cursor ? { cursor: options.cursor } : {}),
      ...(options.limit !== undefined ? { limit: String(options.limit) } : {}),
      ...(options.view ? { view: options.view } : {}),
    });
    if (result.ok === false) return { ok: false, code: result.code, message: result.message };
    const payload = result.data;
    const rows = Array.isArray(payload)
      ? payload
      : isRecord(payload) && Array.isArray(payload.posts)
        ? payload.posts
        : null;
    if (!rows || !rows.every((row) => isRecord(row) && typeof row._id === "string" && row._id.length > 0)) {
      return { ok: false, code: "INVALID_RESPONSE", message: "Zernio post response did not match the expected schema." };
    }
    const pagination = isRecord(payload) ? readPagination(payload) : undefined;
    if (isRecord(payload) && "pagination" in payload && pagination === null) {
      return { ok: false, code: "INVALID_RESPONSE", message: "Zernio post pagination metadata was malformed." };
    }
    return { ok: true, data: rows, checkedAt: result.checkedAt, ...(pagination ? { pagination } : {}) };
  }

  async function getAccountHealth(accountId: string): Promise<ZernioReadResult<unknown>> {
    if (!accountId || accountId.trim() !== accountId) {
      return { ok: false, code: "INVALID_RESPONSE", message: "A valid account ID is required." };
    }
    const accounts = await listAllAccounts();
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
      const accounts = await listAllAccounts();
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

  return Object.freeze({ listAccounts, listAllAccounts, listPosts, getAccountHealth, getAnalytics });
}
