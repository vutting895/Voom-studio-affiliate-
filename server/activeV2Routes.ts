import type { Express } from "express";
import {
  registerV2DomainRoutes,
  type V2DomainRouteContext,
} from "./v2DomainRoutes.ts";

// Keep this list as the explicit production exposure boundary. Routes not
// reviewed for durable persistence and owner scoping remain unregistered.
const ACTIVE_V2_PERSISTENCE_ROUTES = new Set([
  "GET /api/healthz",
  "GET /api/health/readiness",
  "GET /api/ai/jobs",
  "GET /api/ai/jobs/:jobId",
  "POST /api/ai/jobs",
  "POST /api/ai/jobs/:jobId/retry",
  "GET /api/media",
  "POST /api/media",
  "GET /api/audit",
]);

export function registerActiveV2DomainRoutes(
  app: Express,
  context: V2DomainRouteContext,
): void {
  registerV2DomainRoutes(app, context, {
    routeFilter: (method, paths) => {
      const candidates = Array.isArray(paths) ? paths : [paths];
      return candidates.every((path) =>
        ACTIVE_V2_PERSISTENCE_ROUTES.has(method + " " + path),
      );
    },
  });
}
