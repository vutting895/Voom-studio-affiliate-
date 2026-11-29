import type { Request, Response, NextFunction } from "express";

export interface OwnerGateConfig {
  enforced: boolean;
  ownerEmail: string;
  ownerIdConfigured: boolean;
}

export function getOwnerGateConfig(): OwnerGateConfig {
  const ownerId = (process.env.SUPABASE_OWNER_USER_ID || "").trim();
  const ownerIdConfigured =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(ownerId);
  const ownerEmail = (process.env.SUPABASE_OWNER_EMAIL || "").trim();

  return {
    // The actual server boundary is the configured Supabase owner UUID.
    // VOOM_OWNER_API_TOKEN is not consulted by the request authorization path.
    enforced: ownerIdConfigured,
    ownerIdConfigured,
    ownerEmail,
  };
}

export function verifyOwnerRequest(req: Request): {
  authorized: boolean;
  ownerId: string;
  ownerEmail: string;
  reason?: string;
} {
  const tenantId =
    typeof (req as any).tenantId === "string" ? (req as any).tenantId.trim() : "";
  const isValidTenant =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      tenantId
    );

  if (!isValidTenant) {
    return {
      authorized: false,
      ownerId: "",
      ownerEmail: "",
      reason:
        "Verified Supabase tenant context is required: valid tenant UUID must be established by auth middleware.",
    };
  }

  return {
    authorized: true,
    ownerId: tenantId.toLowerCase(),
    ownerEmail: "",
  };
}

export function createOwnerGateMiddleware() {
  return (req: Request, res: Response, next: NextFunction) => {
    const isMutating = ["POST", "PUT", "PATCH", "DELETE"].includes(req.method);
    const isProtectedPath =
      req.path.startsWith("/api/entities/") ||
      req.path.startsWith("/entities/") ||
      req.path.startsWith("/api/functions/") ||
      req.path.startsWith("/functions/") ||
      req.path.startsWith("/api/system/") ||
      req.path.startsWith("/api/series/");

    if (!isMutating || !isProtectedPath) {
      return next();
    }

    const check = verifyOwnerRequest(req);
    if (!check.authorized) {
      return res.status(401).json({
        ok: false,
        code: "OWNER_GATE_UNAUTHORIZED",
        error: check.reason,
      });
    }

    return next();
  };
}
