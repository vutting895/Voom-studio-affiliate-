import type { Request } from "express";

export interface SupabaseTenantRequest extends Request {
  tenantId?: string;
}

/**
 * Resolve the data owner exclusively from the Supabase Auth middleware.
 * Client-controlled headers, query parameters and request bodies are never
 * valid sources of tenant identity.
 */
export function resolveAuthenticatedOwnerId(req: SupabaseTenantRequest): string {
  const tenantId = typeof req.tenantId === "string" ? req.tenantId.trim() : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(tenantId)) {
    throw new Error("Verified Supabase tenant context is required");
  }
  return tenantId.toLowerCase();
}
