export interface SupabaseSession {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  expires_at?: number;
  user: { id: string; email?: string };
}
const STORAGE_KEY = "voom.supabase.session.v1";
const runtimeEnv = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env || {};
const baseUrl = (runtimeEnv.VITE_SUPABASE_URL || "").replace(/\/+$/, "");
const publicKey = runtimeEnv.VITE_SUPABASE_PUBLISHABLE_KEY || runtimeEnv.VITE_SUPABASE_ANON_KEY || "";

let authEpoch = 0;
let refreshInFlight: Promise<string | null> | null = null;

class AuthRequestError extends Error {
  constructor(message: string, readonly status: number, readonly code: string) {
    super(message);
    this.name = "AuthRequestError";
  }
}

function configured() { return Boolean(baseUrl && publicKey); }
function save(session: SupabaseSession) {
  authEpoch += 1;
  const expiresAt = session.expires_at || Math.floor(Date.now() / 1000) + session.expires_in;
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...session, expires_at: expiresAt }));
  window.dispatchEvent(new Event("voom-auth-change"));
}
function read(): SupabaseSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as SupabaseSession;
    if (!session.access_token || !session.refresh_token || !session.user?.id) return null;
    return session;
  } catch { return null; }
}
function clear() {
  authEpoch += 1;
  localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new Event("voom-auth-change"));
}
async function authRequest<T>(path: string, body?: unknown): Promise<T> {
  if (!configured()) throw new Error("ยังไม่ได้ตั้งค่า VITE_SUPABASE_URL และ VITE_SUPABASE_PUBLISHABLE_KEY");
  const response = await fetch(baseUrl + "/auth/v1/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: publicKey },
    body: JSON.stringify(body || {}),
    cache: "no-store",
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = data.msg || data.message || data.error_description || data.error || "Supabase Auth ไม่สำเร็จ";
    throw new AuthRequestError(detail, response.status, data.code || data.error || "");
  }
  return data as T;
}
function isInvalidRefreshSession(error: unknown) {
  if (!(error instanceof AuthRequestError)) return false;
  if (![400, 401, 403].includes(error.status)) return false;
  return /invalid_grant|refresh_token_not_found|refresh_token_already_used|session_not_found|invalid refresh token/i.test(
    error.code + " " + error.message
  );
}

export const supabaseAuth = {
  isConfigured: configured,
  async signIn(email: string, password: string) {
    const session = await authRequest<SupabaseSession>("token?grant_type=password", { email, password });
    if (!session.access_token || !session.refresh_token || !session.user?.id) throw new Error("Supabase ไม่ส่ง session ที่สมบูรณ์กลับมา");
    save(session); return session;
  },
  async signUp(email: string, password: string) {
    const result = await authRequest<SupabaseSession>("signup", { email, password });
    if (result.access_token && result.refresh_token && result.user?.id) save(result);
    else throw new Error("บัญชียังไม่พร้อมใช้งาน อาจต้องยืนยันอีเมลก่อนเข้าสู่ระบบ");
    return result;
  },
  async getAccessToken(): Promise<string | null> {
    const session = read();
    if (!session) return null;
    if ((session.expires_at || 0) > Math.floor(Date.now() / 1000) + 60) return session.access_token;
    if (refreshInFlight) return refreshInFlight;

    const epochAtStart = authEpoch;
    const pending = (async (): Promise<string | null> => {
      try {
        const refreshed = await authRequest<SupabaseSession>("token?grant_type=refresh_token", { refresh_token: session.refresh_token });
        if (!refreshed.access_token || !refreshed.refresh_token || !refreshed.user?.id) {
          throw new Error("Refresh response is incomplete");
        }
        // Logout or a newer login may have happened while the request was in flight.
        const current = read();
        if (authEpoch !== epochAtStart || !current || current.refresh_token !== session.refresh_token) return null;
        save(refreshed);
        return refreshed.access_token;
      } catch (error) {
        // Clear only when Supabase explicitly confirms the refresh session is invalid.
        // Network/5xx errors preserve the still-usable session for a later retry.
        const current = read();
        if (authEpoch === epochAtStart && current?.refresh_token === session.refresh_token && isInvalidRefreshSession(error)) clear();
        throw error;
      } finally {
        if (refreshInFlight === pending) refreshInFlight = null;
      }
    })();
    refreshInFlight = pending;
    return pending;
  },
  async signOut() {
    const session = read();
    // Invalidate in-flight refreshes and clear local auth synchronously before network I/O.
    clear();
    if (session?.access_token && configured()) {
      await fetch(baseUrl + "/auth/v1/logout", {
        method: "POST",
        headers: { apikey: publicKey, Authorization: "Bearer " + session.access_token },
        cache: "no-store",
      }).catch(() => undefined);
    }
  },
  getSession: read,
  clear,
};
