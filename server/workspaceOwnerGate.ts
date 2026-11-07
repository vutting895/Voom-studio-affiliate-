import type { Request, RequestHandler } from "express";
import { requireSupabaseAuth } from "./supabaseAuth.ts";
import { isConfiguredWorkspaceOwner, isPublicApiRoute } from "./apiAccessPolicy.ts";

/**
 * Protect the process-global affiliate workspace with a verified Supabase
 * identity and a temporary single-owner allowlist. Public API exceptions are
 * intentionally limited to the minimal persistence health endpoint.
 */
export function createWorkspaceOwnerGate(
  verifySupabaseUser: RequestHandler = requireSupabaseAuth(),
): RequestHandler {
  return (req, res, next) => {
    if (req.baseUrl === "/api" && isPublicApiRoute(req.method, req.path)) {
      return next();
    }

    const ownerId = process.env.SUPABASE_OWNER_USER_ID;
    if (!ownerId) {
      return res.status(503).json({
        error: "SUPABASE_OWNER_USER_ID must be configured before API access is enabled.",
        code: "AUTH_OWNER_NOT_CONFIGURED",
      });
    }

    return verifySupabaseUser(req, res, () => {
      const tenantId = (req as Request & { tenantId?: string }).tenantId;
      if (!isConfiguredWorkspaceOwner(tenantId, ownerId)) {
        return res.status(403).json({
          error: "This workspace is restricted to its configured owner.",
          code: "WORKSPACE_OWNER_REQUIRED",
        });
      }
      return next();
    });
  };
}
