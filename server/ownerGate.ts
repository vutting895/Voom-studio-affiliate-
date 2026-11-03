import type { Request, Response, NextFunction } from "express";

export interface OwnerGateConfig {
  enforced: boolean;
  ownerEmail: string;
  tokenConfigured: boolean;
}

export function getOwnerGateConfig(): OwnerGateConfig {
  const rawToken = (process.env.VOOM_OWNER_API_TOKEN || "").trim();
  const isPlaceholder =
    !rawToken ||
    rawToken === "MY_VOOM_OWNER_API_TOKEN" ||
    rawToken === "YOUR_VOOM_OWNER_API_TOKEN";
  const ownerEmail =
    (process.env.VOOM_OWNER_EMAIL || "suwapat787@gmail.com").trim();

  return {
    enforced: !isPlaceholder,
    ownerEmail,
    tokenConfigured: !isPlaceholder,
  };
}

export function verifyOwnerRequest(req: Request): {
  authorized: boolean;
  ownerId: string;
  ownerEmail: string;
  reason?: string;
} {
  const config = getOwnerGateConfig();
  const rawToken = (process.env.VOOM_OWNER_API_TOKEN || "").trim();

  if (!config.enforced) {
    return {
      authorized: true,
      ownerId: "usr_01",
      ownerEmail: config.ownerEmail,
    };
  }

  const authHeader = String(req.headers.authorization || "");
  const bearerToken = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const headerToken = String(req.headers["x-owner-token"] || "").trim();
  const suppliedToken = bearerToken || headerToken;

  if (!suppliedToken || suppliedToken !== rawToken) {
    return {
      authorized: false,
      ownerId: "usr_01",
      ownerEmail: config.ownerEmail,
      reason:
        "Owner Gate rejected request: valid x-owner-token or Authorization Bearer token is required.",
    };
  }

  return {
    authorized: true,
    ownerId: "usr_01",
    ownerEmail: config.ownerEmail,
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
