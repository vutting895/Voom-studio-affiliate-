import type { Request, Response, NextFunction } from "express";
import { resolveAuthenticatedOwnerId } from "./authenticatedOwner.ts";

export interface OwnerGateConfig {
  enforced: boolean;
  ownerEmail: string;
  tokenConfigured: boolean;
}

/**
 * Legacy compatibility surface. Owner identity is accepted only from the
 * Supabase Auth middleware's verified tenant context. This module never
 * accepts a client-supplied owner token or invents a demo owner.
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
    const ownerId = resolveAuthenticatedOwnerId(req);
    return { authorized: true, ownerId, ownerEmail: "" };
  } catch {
    return {
      authorized: false,
      ownerId: "",
      ownerEmail: "",
      reason: "A verified Supabase Auth identity is required.",
    };
  }
}

export function createOwnerGateMiddleware() {
  return (req: Request, res: Response, next: NextFunction) => {
    const isProtectedPath =
      req.path.startsWith("/api/entities/") ||
      req.path.startsWith("/entities/") ||
      req.path.startsWith("/api/functions/") ||
      req.path.startsWith("/functions/") ||
      req.path.startsWith("/api/system/") ||
      req.path.startsWith("/api/series/");

    if (!isProtectedPath) return next();

    const check = verifyOwnerRequest(req);
    if (!check.authorized) {
      return res.status(401).json({
        ok: false,
        code: "AUTH_REQUIRED",
        error: check.reason,
      });
    }

    return next();
  };
}
