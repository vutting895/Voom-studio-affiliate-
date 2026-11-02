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

function configured() { return Boolean(baseUrl && publicKey); }
function save(session: SupabaseSession) {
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
  if (!response.ok) throw new Error(data.msg || data.message || data.error_description || data.error || "Supabase Auth ไม่สำเร็จ");
  return data as T;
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
    try {
      const refreshed = await authRequest<SupabaseSession>("token?grant_type=refresh_token", { refresh_token: session.refresh_token });
      if (!refreshed.access_token || !refreshed.refresh_token) throw new Error("Refresh response is incomplete");
      save(refreshed); return refreshed.access_token;
    } catch (error) {
      clear(); throw error;
    }
  },
  async signOut() {
    const session = read();
    try {
      if (session?.access_token && configured()) {
        await fetch(baseUrl + "/auth/v1/logout", {
          method: "POST",
          headers: { apikey: publicKey, Authorization: "Bearer " + session.access_token },
          cache: "no-store",
        });
      }
    } finally { clear(); }
  },
  getSession: read,
  clear,
};
