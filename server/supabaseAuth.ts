import type { NextFunction, Request, Response as ExpressResponse } from "express";

export interface VerifiedSupabaseUser {
  id: string;
  email?: string;
  is_anonymous?: boolean;
}

export interface AuthenticatedAffiliateRequest extends Request {
  authUser?: VerifiedSupabaseUser;
  tenantId?: string;
}

export interface SupabaseAuthOptions {
  supabaseUrl?: string;
  publicApiKey?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Verify a bearer access token with Supabase Auth's /user endpoint.
 * Never decode a JWT locally or trust client-supplied user/tenant metadata.
 */
export async function verifySupabaseAccessToken(
  accessToken: string,
  options: SupabaseAuthOptions = {}
): Promise<VerifiedSupabaseUser | null> {
  if (!accessToken || accessToken.length > 16_384 || /\s/.test(accessToken)) {
    return null;
  }

  const configuredUrl = (options.supabaseUrl ?? process.env.SUPABASE_URL ?? "").trim();
  const publicApiKey = (
    options.publicApiKey ??
    process.env.SUPABASE_PUBLISHABLE_KEY ??
    process.env.SUPABASE_ANON_KEY ??
    ""
  ).trim();
  if (!configuredUrl || !publicApiKey) {
    throw new Error("Supabase Auth verification is not configured");
  }

  let authUrl: URL;
  try {
    authUrl = new URL("/auth/v1/user", configuredUrl);
    if (authUrl.protocol !== "https:" || authUrl.username || authUrl.password) {
      throw new Error("invalid Supabase Auth origin");
    }
  } catch {
    throw new Error("Supabase Auth verification is not configured");
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 5_000);
  let user: VerifiedSupabaseUser;
  try {
    const response = await fetchImpl(authUrl, {
      method: "GET",
      headers: {
        apikey: publicApiKey,
        Authorization: "Bearer " + accessToken,
        Accept: "application/json",
      },
      cache: "no-store",
      redirect: "manual",
      signal: controller.signal,
    });

    if (response.status >= 300 && response.status < 400) {
      throw new Error("Supabase Auth verification redirect rejected");
    }
    if (response.status === 401 || response.status === 403) return null;
    if (!response.ok) {
      throw new Error("Supabase Auth verification failed (HTTP " + response.status + ")");
    }

    // Keep the timeout active through body consumption; headers may arrive before a stalled body.
    user = (await response.json()) as VerifiedSupabaseUser;
  } finally {
    clearTimeout(timeout);
  }
  if (
    !user ||
    typeof user.id !== "string" ||
    !UUID_PATTERN.test(user.id) ||
    user.is_anonymous === true
  ) {
    return null;
  }

  return {
    id: user.id,
    ...(typeof user.email === "string" ? { email: user.email } : {}),
    is_anonymous: false,
  };
}

/**
 * Express middleware. The tenant identifier is assigned only from the user
 * returned by Supabase Auth, never from request params, body, or metadata.
 */
export function requireSupabaseAuth(options: SupabaseAuthOptions = {}) {
  return async (req: AuthenticatedAffiliateRequest, res: ExpressResponse, next: NextFunction) => {
    const authorization = req.header("authorization") || "";
    const match = /^Bearer ([^\s]+)$/i.exec(authorization);
    if (!match) {
      return res.status(401).json({ error: "Authentication required", code: "AUTH_REQUIRED" });
    }

    try {
      const user = await verifySupabaseAccessToken(match[1], options);
      if (!user) {
        return res.status(401).json({ error: "Invalid or expired access token", code: "AUTH_INVALID" });
      }
      req.authUser = user;
      req.tenantId = user.id;
      return next();
    } catch (error) {
      const message = error instanceof Error ? error.message : "unknown error";
      if (message === "Supabase Auth verification is not configured") {
        return res.status(503).json({ error: "Authentication service is not configured", code: "AUTH_UNAVAILABLE" });
      }
      console.error("Supabase Auth verification error:", message);
      return res.status(503).json({ error: "Authentication service unavailable", code: "AUTH_UNAVAILABLE" });
    }
  };
}
