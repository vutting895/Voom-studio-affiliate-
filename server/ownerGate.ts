import type { Request, Response, NextFunction } from "express";
import { resolveAuthenticatedOwnerId } from "./authenticatedOwner.ts";

export interface OwnerGateConfig {
  enforced: boolean;
  ownerEmail: string;
  tokenConfigured: boolean;
}

/**
 * The legacy owner-token gate has been retired. Owner authorization is
 * exclusively based on the tenantId attached by verified Supabase Auth
 * middleware. Keep this status shape for existing readiness consumers.
 */
export function getOwnerGateConfig(): OwnerGateConfig {
  return {
    enforced: true,
    ownerEmail: "",
    tokenConfigured: false,
  };
}

export function verifyOwnerRequest(req: Request): {
  authorized: boolean;
  ownerId: string;
  ownerEmail: string;
  reason?: string;
} {
  try {
    // resolveAuthenticatedOwnerId validates the UUID and reads only req.tenantId,
    // which is assigned by requireSupabaseAuth after Supabase /auth/v1/user
    // verification. Client-supplied owner/tenant headers and legacy tokens
    // are deliberately ignored.
    const ownerId = resolveAuthenticatedOwnerId(
      req as Request & { tenantId?: string }
    );
    const authUser = (
      req as Request & { authUser?: { email?: string } }
    ).authUser;

    return {
      authorized: true,
      ownerId,
      ownerEmail: typeof authUser?.email === "string" ? authUser.email : "",
    };
  } catch {
    return {
      authorized: false,
      ownerId: "",
      ownerEmail: "",
      reason:
        "Owner Gate rejected request: verified Supabase tenant UUID is required.",
    };
  }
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
