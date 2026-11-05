export interface NovaSupabaseSession {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  expires_at: number;
  user: { id: string; email?: string };
}

export interface NovaVideoAuthConfig {
  supabaseUrl: string;
  publishableKey: string;
}

class NovaVideoAuthError extends Error {
  constructor(message: string, readonly status: number, readonly code: string) {
    super(message);
    this.name = "NovaVideoAuthError";
  }
}

/** Separate NOVA Supabase Auth session; tokens exist in module memory only. */
export function createNovaVideoAuth(
  config: NovaVideoAuthConfig,
  fetchImpl: typeof fetch = fetch,
  now: () => number = () => Date.now(),
) {
  let baseUrl = "";
  try {
    const parsed = new URL(String(config.supabaseUrl || ""));
    if (
      parsed.protocol === "https:" &&
      !parsed.username &&
      !parsed.password &&
      parsed.pathname === "/" &&
      !parsed.search &&
      !parsed.hash
    ) {
      baseUrl = parsed.origin;
    }
  } catch {
    baseUrl = "";
  }
  const publishableKey = String(config.publishableKey || "").trim();
  let session: NovaSupabaseSession | null = null;
  let sessionEpoch = 0;
  let refreshInFlight: Promise<string | null> | null = null;
  const isConfigured = () => Boolean(baseUrl && publishableKey);

  async function authRequest<T>(path: string, body: Record<string, unknown>): Promise<T> {
    if (!isConfigured()) throw new Error("NOVA Supabase Auth ยังไม่ได้ตั้งค่า");
    const response = await fetchImpl(baseUrl + "/auth/v1/" + path, {
      method: "POST",
      headers: { apikey: publishableKey, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      redirect: "manual",
    });
    const data = await response.json().catch(() => ({})) as Record<string, any>;
    if (!response.ok) {
      const detail = data.msg || data.message || data.error_description || data.error || "NOVA Supabase Auth ไม่สำเร็จ";
      throw new NovaVideoAuthError(String(detail), response.status, String(data.code || data.error || ""));
    }
    return data as T;
  }

  function normalizeSession(data: any): NovaSupabaseSession {
    const expiresIn = Number(data?.expires_in);
    if (
      !data ||
      typeof data.access_token !== "string" ||
      typeof data.refresh_token !== "string" ||
      typeof data.user?.id !== "string" ||
      !Number.isFinite(expiresIn) ||
      expiresIn <= 0
    ) throw new Error("NOVA Supabase Auth ไม่ได้ส่ง session ที่สมบูรณ์");
    return {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      token_type: typeof data.token_type === "string" ? data.token_type : "bearer",
      expires_in: expiresIn,
      expires_at: Number(data.expires_at) || Math.floor(now() / 1000) + expiresIn,
      user: { id: data.user.id, ...(typeof data.user.email === "string" ? { email: data.user.email } : {}) },
    };
  }

  function clearSession() {
    sessionEpoch += 1;
    session = null;
    refreshInFlight = null;
  }

  return {
    isConfigured,
    isConnected() {
      return Boolean(session && session.expires_at > Math.floor(now() / 1000));
    },
    getSessionInfo() {
      return session ? { userId: session.user.id, email: session.user.email || "" } : null;
    },
    async signIn(email: string, password: string) {
      const result = await authRequest<any>("token?grant_type=password", {
        email: String(email || "").trim(),
        password: String(password || ""),
      });
      const next = normalizeSession(result);
      sessionEpoch += 1;
      session = next;
      refreshInFlight = null;
      return { userId: next.user.id, email: next.user.email || "" };
    },
    async getAccessToken(): Promise<string | null> {
      const current = session;
      if (!current) return null;
      if (current.expires_at > Math.floor(now() / 1000) + 60) return current.access_token;
      if (refreshInFlight) return refreshInFlight;

      const epochAtStart = sessionEpoch;
      const pending = (async (): Promise<string | null> => {
        try {
          const refreshed = await authRequest<any>("token?grant_type=refresh_token", {
            refresh_token: current.refresh_token,
          });
          const next = normalizeSession(refreshed);
          if (sessionEpoch !== epochAtStart || session !== current) return null;
          session = next;
          sessionEpoch += 1;
          return next.access_token;
        } catch (error) {
          if (sessionEpoch === epochAtStart && session === current &&
            error instanceof NovaVideoAuthError && [400, 401, 403].includes(error.status)) {
            clearSession();
          }
          throw error;
        } finally {
          if (refreshInFlight === pending) refreshInFlight = null;
        }
      })();
      refreshInFlight = pending;
      return pending;
    },
    async signOut() {
      const current = session;
      clearSession();
      if (current && isConfigured()) {
        await fetchImpl(baseUrl + "/auth/v1/logout", {
          method: "POST",
          headers: { apikey: publishableKey, Authorization: "Bearer " + current.access_token },
          cache: "no-store",
          redirect: "manual",
        }).catch(() => undefined);
      }
    },
  };
}

const runtimeEnv = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env || {};
export const novaVideoAuth = createNovaVideoAuth({
  supabaseUrl: runtimeEnv.VITE_NOVA_SUPABASE_URL || "",
  publishableKey: runtimeEnv.VITE_NOVA_SUPABASE_PUBLISHABLE_KEY || "",
});
