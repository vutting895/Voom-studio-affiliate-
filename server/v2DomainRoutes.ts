import type { Express, Request, Response } from "express";
import crypto from "crypto";
import {
  AFFILIATE_ENTITY_TABLES,
  SUPABASE_MEDIA_BUCKET,
  checkAffiliatePersistence,
  isAffiliateCoreSnapshotWriteBlocked,
  insertAffiliateEntityRowIfAbsent,
  isAffiliatePersistenceConfigured,
  queryAffiliateEntityTable,
  sanitizeEntityRowForPersistence,
  upsertAffiliateEntityRow,
  verifyAffiliateEntityTables,
} from "./affiliatePersistence.ts";
import { resolveAuthenticatedOwnerId } from "./authenticatedOwner.ts";
import { socialConnectionDisabled } from "../functions/socialPublishingGuard.ts";

export interface AiJobRecord {
  id: string;
  owner_id: string;
  idempotency_key: string;
  job_type:
    | "analyze_product"
    | "render_video"
    | "generate_series"
    | "generate_image"
    | "generate_audio"
    | "ideate_batch";
  status: "queued" | "running" | "succeeded" | "failed" | "retrying";
  attempts: number;
  max_attempts: number;
  next_retry_at?: string;
  locked_at?: string;
  input_payload: Record<string, unknown>;
  output_payload?: Record<string, unknown>;
  error?: string;
  created_date: string;
  updated_date: string;
}

export interface MediaAssetRecord {
  id: string;
  owner_id: string;
  idempotency_key?: string;
  project_id?: string;
  asset_type: "video" | "image" | "audio" | "workflow_json";
  file_name: string;
  mime_type: string;
  size_bytes: number;
  storage_bucket: string;
  storage_path: string;
  public_url: string;
  checksum_sha256: string | null;
  status: "uploading" | "ready" | "failed" | "archived";
  created_date: string;
  updated_date: string;
}

export interface AutomationRuleRecord {
  id: string;
  owner_id: string;
  rule_name: string;
  enabled: boolean;
  interval_seconds: number;
  daily_run_times: string[];
  batch_size_per_run: number;
  sources_enabled: string[];
  target_channels: string[];
  auto_publish_immediately: boolean;
  idempotency_window_seconds: number;
  last_run_at?: string;
  created_date: string;
  updated_date: string;
}

export interface AuditLogRecord {
  id: string;
  owner_id: string;
  actor_id: string;
  action: string;
  resource_type: string;
  resource_id?: string;
  status: "allowed" | "blocked" | "succeeded" | "failed";
  idempotency_key?: string;
  metadata: Record<string, unknown>;
  created_date: string;
}

export interface SecretConnectionMetadata {
  id: string;
  owner_id: string;
  provider: string;
  secret_key_name: string;
  configured: boolean;
  storage_location: "server_env_only";
  fingerprint_masked: string | null;
  status: "ready" | "unconfigured" | "degraded" | "enforced";
  last_verified_at: string;
  created_date: string;
  updated_date: string;
}

function maskEnvFingerprint(val: string | undefined, placeholders: string[] = []): {
  configured: boolean;
  fingerprint: string | null;
} {
  const trimmed = (val || "").trim();
  if (!trimmed || placeholders.includes(trimmed)) {
    return { configured: false, fingerprint: null };
  }
  const hash = crypto
    .createHash("sha256")
    .update(trimmed)
    .digest("hex")
    .slice(0, 8);
  return {
    configured: true,
    fingerprint: `sha256:${hash}`,
  };
}

export function buildSecretConnectionsMetadata(
  ownerId: string
): SecretConnectionMetadata[] {
  const authenticatedOwnerId = String(ownerId || "").trim();
  if (!authenticatedOwnerId) {
    throw new Error("Authenticated owner ID is required for secret metadata.");
  }
  const now = new Date().toISOString();
  const gemini = maskEnvFingerprint(process.env.GEMINI_API_KEY, [
    "MY_GEMINI_API_KEY",
    "YOUR_GEMINI_API_KEY",
  ]);
  const supabase = maskEnvFingerprint(process.env.SUPABASE_SERVICE_ROLE_KEY, [
    "MY_SUPABASE_SERVICE_ROLE_KEY",
    "YOUR_SUPABASE_SERVICE_ROLE_KEY",
  ]);
  const ownerToken = maskEnvFingerprint(process.env.VOOM_OWNER_API_TOKEN, [
    "MY_VOOM_OWNER_API_TOKEN",
    "YOUR_VOOM_OWNER_API_TOKEN",
  ]);
  const flyToken = maskEnvFingerprint(process.env.FLY_API_TOKEN, [
    "MY_FLY_API_TOKEN",
  ]);

  return [
    {
      id: "sec_gemini_api",
      owner_id: authenticatedOwnerId,
      provider: "google_gemini",
      secret_key_name: "GEMINI_API_KEY",
      configured: gemini.configured,
      storage_location: "server_env_only",
      fingerprint_masked: gemini.fingerprint,
      status: gemini.configured ? "ready" : "unconfigured",
      last_verified_at: now,
      created_date: now,
      updated_date: now,
    },
    {
      id: "sec_supabase_service_role",
      owner_id: authenticatedOwnerId,
      provider: "supabase_postgres",
      secret_key_name: "SUPABASE_SERVICE_ROLE_KEY",
      configured: supabase.configured && isAffiliatePersistenceConfigured(),
      storage_location: "server_env_only",
      fingerprint_masked: supabase.fingerprint,
      status:
        supabase.configured && isAffiliatePersistenceConfigured()
          ? "ready"
          : "unconfigured",
      last_verified_at: now,
      created_date: now,
      updated_date: now,
    },
    {
      id: "sec_owner_gate_token",
      owner_id: authenticatedOwnerId,
      provider: "voom_owner_gate",
      secret_key_name: "VOOM_OWNER_API_TOKEN",
      configured: ownerToken.configured,
      storage_location: "server_env_only",
      fingerprint_masked: ownerToken.fingerprint,
      status: ownerToken.configured ? "enforced" : "unconfigured",
      last_verified_at: now,
      created_date: now,
      updated_date: now,
    },
    {
      id: "sec_fly_runtime_token",
      owner_id: authenticatedOwnerId,
      provider: "fly_io",
      secret_key_name: "FLY_API_TOKEN",
      configured: flyToken.configured,
      storage_location: "server_env_only",
      fingerprint_masked: flyToken.fingerprint,
      status: flyToken.configured ? "ready" : "unconfigured",
      last_verified_at: now,
      created_date: now,
      updated_date: now,
    },
  ];
}

export function resolveRequestOwnerId(req: Request): string {
  return resolveAuthenticatedOwnerId(req as Request & { tenantId?: string });
}

export function resolveIdempotencyKey(
  req: Request,
  fallbackPrefix: string
): string {
  const headerKey = String(req.headers["idempotency-key"] || "").trim();
  if (headerKey) return headerKey;
  const bodyKey = String(req.body?.idempotency_key || "").trim();
  if (bodyKey) return bodyKey;
  return `${fallbackPrefix}_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

export interface V2DomainRouteContext {
  getVideoProjects: () => any[];
  getScheduledPosts: () => any[];
  getUsers: () => any[];
  getMarketplaceAccounts: () => Record<string, any>;
  getPulledAffiliateProducts: () => any[];
  getAutoPilotState: () => any;
  getIdeationScheduleState: () => any;
  executeContentIdeationBatch: (opts: any) => Promise<any>;
}

export function registerV2DomainRoutes(
  app: Express,
  ctx: V2DomainRouteContext,
  options: {
    routeFilter?: (method: "GET" | "POST", path: string | string[]) => boolean;
  } = {}
): void {
  const routeRegistrar = {
    get: (...args: any[]) => {
      const [path, ...handlers] = args;
      if (options.routeFilter && !options.routeFilter("GET", path)) return app;
      return (app.get as any)(path, ...handlers);
    },
    post: (...args: any[]) => {
      const [path, ...handlers] = args;
      if (options.routeFilter && !options.routeFilter("POST", path)) return app;
      return (app.post as any)(path, ...handlers);
    },
  } as Pick<Express, "get" | "post">;
  const aiJobsById = new Map<string, AiJobRecord>();
  const aiJobsByIdempotencyKey = new Map<string, AiJobRecord>();
  const mediaAssetsById = new Map<string, MediaAssetRecord>();
  const mediaAssetsByIdempotencyKey = new Map<string, MediaAssetRecord>();
  const idempotentProjectKeys = new Map<string, string>();
  const idempotentScheduleKeys = new Map<string, string>();

  // No global/default owner is synthesized. Rules are empty until a verified owner creates one.
  const automationRules: AutomationRuleRecord[] = [];

  // In-memory audit retention is development-only; production requires Supabase.
  const auditLogs: AuditLogRecord[] = [];

  function auditPersistenceUnavailable(res: Response) {
    return res.status(503).json({
      ok: false,
      code: "AUDIT_PERSISTENCE_UNAVAILABLE",
      error: "Audit logging is unavailable; the request cannot be acknowledged safely.",
    });
  }

  async function appendAuditLog(
    entry: Omit<AuditLogRecord, "id" | "created_date">
  ): Promise<AuditLogRecord | null> {
    const record: AuditLogRecord = {
      ...entry,
      id: `aud_${Date.now().toString(36)}_${Math.random()
        .toString(36)
        .slice(2, 6)}`,
      created_date: new Date().toISOString(),
    };

    try {
      if (isAffiliatePersistenceConfigured()) {
        const persisted = await upsertAffiliateEntityRow(
          "audit_logs",
          record as unknown as Record<string, unknown>,
          record.owner_id
        );
        if (!persisted || !isAffiliatePersistenceConfigured()) return null;
        return record;
      }

      if (process.env.NODE_ENV === "production") return null;

      auditLogs.unshift(record);
      if (auditLogs.length > 100) auditLogs.pop();
      return record;
    } catch {
      return null;
    }
  }

  function persistenceUnavailable(res: Response) {
    return res.status(503).json({
      ok: false,
      code: "PERSISTENCE_UNAVAILABLE",
      error: "Durable storage is unavailable; the request was not acknowledged.",
    });
  }

  function persistenceFailed(res: Response, action: string, error: unknown) {
    console.error(
      `Affiliate ${action} persistence failed:`,
      error instanceof Error ? error.message : "unknown error"
    );
    return persistenceUnavailable(res);
  }

  async function findPersistentEntity<T>(
    table: "ai_jobs" | "media_assets",
    ownerId: string,
    filter: string
  ): Promise<T | undefined> {
    const rows = await queryAffiliateEntityTable<T>(
      table,
      ownerId,
      `${filter}&limit=1`
    );
    return rows[0];
  }

  // --------------------------------------------------------------------------
  // 1. GET /api/healthz & /api/health/readiness — ตรวจสุขภาพระบบ
  // --------------------------------------------------------------------------
  const handleHealthz = async (req: Request, res: Response) => {
    const persistence = await checkAffiliatePersistence();
    const snapshotWriteBlocked = isAffiliateCoreSnapshotWriteBlocked();
    const deepReadinessCheck = req.path === "/api/health/readiness";
    let entityTablesVerified = false;
    let entityTableVerificationError: string | undefined;

    if (deepReadinessCheck) {
      if (!persistence.configured || !persistence.reachable) {
        entityTableVerificationError = "Core Supabase persistence is not reachable.";
      } else {
        try {
          await verifyAffiliateEntityTables();
          entityTablesVerified = true;
        } catch (error) {
          entityTableVerificationError =
            error instanceof Error
              ? error.message
              : "Affiliate entity table verification failed.";
        }
      }
    }

    const readinessBlocked =
      deepReadinessCheck &&
      (!persistence.configured || !persistence.reachable || !entityTablesVerified);
    res.json({
      ok: true,
      status:
        snapshotWriteBlocked ||
        readinessBlocked ||
        (process.env.NODE_ENV === "production" && !persistence.reachable)
          ? "degraded"
          : "healthy",
      checked_at: new Date().toISOString(),
      architecture: {
        owner_id_enforced: true,
        rls_enabled: null,
        rls_status: "unverified",
        server_only_tokens: true,
        local_json_fallback_removed: true,
        storage_bucket: SUPABASE_MEDIA_BUCKET,
        queue_retry_idempotency: true,
        entity_tables: AFFILIATE_ENTITY_TABLES,
      },
      readiness_matrix: {
        entity_table_verification: {
          status: !deepReadinessCheck
            ? "not_checked"
            : entityTablesVerified
              ? "verified"
              : "unavailable",
          verified: deepReadinessCheck && entityTablesVerified,
          table_count: AFFILIATE_ENTITY_TABLES.length,
          error: entityTableVerificationError,
          note: deepReadinessCheck
            ? "All Affiliate entity tables must respond before readiness can be healthy. This checks table availability only; it does not prove RLS policies or tenant isolation."
            : "Run the authenticated /api/health/readiness endpoint for a non-customer-data table availability check.",
        },
        api_authentication: {
          status: "verification_required",
          owner_id_env_present: Boolean(process.env.SUPABASE_OWNER_USER_ID),
          mechanism: "Supabase Auth bearer verification + SUPABASE_OWNER_USER_ID workspace gate",
          note: "Environment-variable presence is not a successful login. Verify 401/403/503/200 behavior with real owner and non-owner sessions on staging.",
        },
        video_project_api: {
          status: "implementation_present_runtime_unverified",
          endpoints: ["/api/projects", "/api/entities/VideoProject"],
          note: "Route code exists; owner authorization, tenant scoping, and durable writes require live staging verification.",
        },
        persistent_storage: {
          status: snapshotWriteBlocked
            ? "write_conflict_reload_required"
            : persistence.configured
              ? persistence.reachable
                ? "core_snapshot_reachable"
                : "unreachable"
              : "unconfigured_dev",
          write_blocked: snapshotWriteBlocked,
          configured: persistence.configured,
          reachable: persistence.reachable,
          has_snapshot: persistence.hasSnapshot,
          local_json_fallback: false,
          entity_tables: AFFILIATE_ENTITY_TABLES,
        },
        multi_tenant: {
          status: "not_ready",
          note: "Runtime remains restricted to one configured owner. Per-table RLS policy coverage and two-user isolation have not been verified in staging; do not onboard additional tenants.",
        },
        oauth_marketplace: {
          status: "pending_provider_verification",
          note: "เก็บเฉพาะ Metadata ใน marketplace_accounts; Token จริงเก็บฝั่ง Server เท่านั้น",
        },
        video_rendering: {
          status: "metadata_only_worker_unimplemented",
          note: "AI job metadata can be persisted, but no worker execution or GPU provider has been verified.",
        },
        auto_publishing: {
          status: "disabled_for_safety",
          auto_post: false,
          queue_only: true,
        },
        fly_runtime: {
          status: "configuration_defined_not_runtime_verified",
          start_command: "node --import tsx server.ts",
          release_command: "node --import tsx scripts/verifyReleaseRuntime.ts",
          note: "Branch configuration is defined; live Fly staging health and release verification remain unverified.",
        },
      },
    });
  };

  routeRegistrar.get(["/api/healthz", "/api/health/readiness"], handleHealthz);

  // --------------------------------------------------------------------------
  // 2. GET & POST /api/auth/session — ตรวจสอบ Session & Owner Gate
  // --------------------------------------------------------------------------
  routeRegistrar.get("/api/auth/session", (req, res) => {
    let ownerId: string;
    try {
      ownerId = resolveRequestOwnerId(req);
    } catch {
      return res.status(401).json({
        ok: false,
        authenticated: false,
        code: "AUTH_REQUIRED",
      });
    }

    return res.json({
      ok: true,
      authenticated: true,
      session: {
        owner_id: ownerId,
        role: "workspace_owner",
        identity_source: "supabase_auth",
        owner_gate_enforced: true,
        rls_claim_sub: ownerId,
        multi_tenant_isolation: "not_verified",
        server_token_isolation: true,
      },
    });
  });

  routeRegistrar.post("/api/auth/session", async (req, res) => {
    let ownerId: string;
    try {
      ownerId = resolveRequestOwnerId(req);
    } catch {
      return res.status(401).json({ ok: false, authenticated: false, code: "AUTH_REQUIRED" });
    }
    if (!(await appendAuditLog({
      owner_id: ownerId,
      actor_id: ownerId,
      action: "auth.session.verify",
      resource_type: "session",
      status: "allowed",
      metadata: { identity_source: "supabase_auth" },
    }))) return auditPersistenceUnavailable(res);
    return res.json({
      ok: true,
      authenticated: true,
      session: {
        owner_id: ownerId,
        role: "workspace_owner",
        identity_source: "supabase_auth",
        multi_tenant_isolation: "not_verified",
      },
    });
  });

  // --------------------------------------------------------------------------
  // 3. /api/marketplace — จัดการบัญชี Affiliate (marketplace_accounts)
  // --------------------------------------------------------------------------
  routeRegistrar.get("/api/marketplace", (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    const accountsObj = ctx.getMarketplaceAccounts();
    const accounts = Object.values(accountsObj).map((acc: any) =>
      sanitizeEntityRowForPersistence(
        "marketplace_accounts",
        {
          id: `mkt_${ownerId}_${acc.marketplace}`,
          ...acc,
        },
        ownerId
      )
    );
    res.json({
      ok: true,
      owner_id: ownerId,
      table: "marketplace_accounts",
      accounts,
      products: ctx.getPulledAffiliateProducts(),
    });
  });

  // --------------------------------------------------------------------------
  // 4. /api/ai/jobs — durable tenant-scoped jobs (Supabase is source of truth)
  // --------------------------------------------------------------------------
  routeRegistrar.get("/api/ai/jobs", async (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    const configured = isAffiliatePersistenceConfigured();
    if (!configured && process.env.NODE_ENV === "production") {
      return persistenceUnavailable(res);
    }

    try {
      const jobs = configured
        ? await queryAffiliateEntityTable<AiJobRecord>(
            "ai_jobs",
            ownerId,
            "order=created_date.desc"
          )
        : Array.from(aiJobsById.values())
            .filter((job) => job.owner_id === ownerId)
            .sort((a, b) => b.created_date.localeCompare(a.created_date));

      return res.json({
        ok: true,
        owner_id: ownerId,
        table: "ai_jobs",
        persistence: configured ? "supabase" : "development_memory",
        execution_implemented: false,
        jobs,
      });
    } catch (error) {
      return persistenceFailed(res, "AI jobs read", error);
    }
  });

  routeRegistrar.get("/api/ai/jobs/:jobId", async (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    const configured = isAffiliatePersistenceConfigured();
    if (!configured && process.env.NODE_ENV === "production") {
      return persistenceUnavailable(res);
    }

    try {
      const job = configured
        ? await findPersistentEntity<AiJobRecord>(
            "ai_jobs",
            ownerId,
            `id=eq.${encodeURIComponent(req.params.jobId)}`
          )
        : aiJobsById.get(req.params.jobId);

      if (!job || job.owner_id !== ownerId) {
        return res.status(404).json({ ok: false, error: "AI job not found" });
      }
      return res.json({ ok: true, execution_implemented: false, job });
    } catch (error) {
      return persistenceFailed(res, "AI job lookup", error);
    }
  });

  routeRegistrar.post("/api/ai/jobs", async (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    const idempotencyKey = resolveIdempotencyKey(req, "aijob");
    const configured = isAffiliatePersistenceConfigured();
    if (!configured && process.env.NODE_ENV === "production") {
      return persistenceUnavailable(res);
    }

    let existing: AiJobRecord | undefined;
    try {
      existing = configured
        ? await findPersistentEntity<AiJobRecord>(
            "ai_jobs",
            ownerId,
            `idempotency_key=eq.${encodeURIComponent(idempotencyKey)}`
          )
        : aiJobsByIdempotencyKey.get(`${ownerId}:${idempotencyKey}`);
    } catch (error) {
      return persistenceFailed(res, "AI job idempotency lookup", error);
    }

    if (existing) {
      if (!(await appendAuditLog({
        owner_id: ownerId,
        actor_id: ownerId,
        action: `ai_job.${existing.job_type}.idempotent_replay`,
        resource_type: "ai_jobs",
        resource_id: existing.id,
        status: "succeeded",
        idempotency_key: existing.idempotency_key,
        metadata: {
          idempotent_replay: true,
          status: existing.status,
          attempts: existing.attempts,
        },
      }))) return auditPersistenceUnavailable(res);
      return res.status(200).json({
        ok: true,
        execution_implemented: false,
        idempotent_replay: true,
        job: existing,
      });
    }

    const now = new Date().toISOString();
    const jobType = (req.body?.job_type || "analyze_product") as AiJobRecord["job_type"];
    const supportedJobTypes: AiJobRecord["job_type"][] = [
      "analyze_product",
      "render_video",
      "generate_series",
      "generate_image",
      "generate_audio",
      "ideate_batch",
    ];
    if (!supportedJobTypes.includes(jobType)) {
      return res.status(400).json({
        ok: false,
        code: "INVALID_JOB_TYPE",
        error: "Unsupported AI job type.",
      });
    }

    const maxAttempts = Math.min(Math.max(Number(req.body?.max_attempts) || 3, 1), 5);
    const simulateFailureOnce = Boolean(req.body?.simulate_transient_error);
    const job: AiJobRecord = {
      id: `job_${Date.now().toString(36)}_${Math.random()
        .toString(36)
        .slice(2, 6)}`,
      owner_id: ownerId,
      idempotency_key: idempotencyKey,
      job_type: jobType,
      status: simulateFailureOnce ? "retrying" : "queued",
      attempts: 1,
      max_attempts: maxAttempts,
      next_retry_at: simulateFailureOnce
        ? new Date(Date.now() + 2000).toISOString()
        : undefined,
      locked_at: now,
      input_payload: sanitizeEntityRowForPersistence(
        "ai_jobs",
        req.body?.input_payload || req.body || {},
        ownerId
      ),
      output_payload: undefined,
      error: simulateFailureOnce
        ? "Retryable test state only; no AI worker has executed this job."
        : undefined,
      created_date: now,
      updated_date: now,
    };

    if (configured) {
      try {
        const saved = await insertAffiliateEntityRowIfAbsent(
          "ai_jobs",
          job as unknown as Record<string, unknown>,
          ownerId
        );
        if (!saved) return persistenceUnavailable(res);
        const canonical = await findPersistentEntity<AiJobRecord>(
          "ai_jobs",
          ownerId,
          `idempotency_key=eq.${encodeURIComponent(idempotencyKey)}`
        );
        if (!canonical) return persistenceUnavailable(res);
        if (canonical.id !== job.id) {
          if (!(await appendAuditLog({
            owner_id: ownerId,
            actor_id: ownerId,
            action: `ai_job.${canonical.job_type}.idempotent_replay`,
            resource_type: "ai_jobs",
            resource_id: canonical.id,
            status: "succeeded",
            idempotency_key: canonical.idempotency_key,
            metadata: {
              idempotent_replay: true,
              status: canonical.status,
              attempts: canonical.attempts,
            },
          }))) return auditPersistenceUnavailable(res);
          return res.status(200).json({
            ok: true,
            execution_implemented: false,
            idempotent_replay: true,
            job: canonical,
          });
        }
      } catch (error) {
        return persistenceFailed(res, "AI job write", error);
      }
    } else {
      aiJobsById.set(job.id, job);
      aiJobsByIdempotencyKey.set(`${ownerId}:${idempotencyKey}`, job);
    }

    if (!(await appendAuditLog({
      owner_id: ownerId,
      actor_id: ownerId,
      action: `ai_job.${jobType}.enqueued`,
      resource_type: "ai_jobs",
      resource_id: job.id,
      status: "succeeded",
      idempotency_key: idempotencyKey,
      metadata: { status: job.status, attempts: job.attempts },
    }))) return auditPersistenceUnavailable(res);

    return res.status(201).json({
      ok: true,
      execution_implemented: false,
      idempotent_replay: false,
      job,
    });
  });

  routeRegistrar.post("/api/ai/jobs/:jobId/retry", async (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    const configured = isAffiliatePersistenceConfigured();
    if (!configured && process.env.NODE_ENV === "production") {
      return persistenceUnavailable(res);
    }

    let job: AiJobRecord | undefined;
    try {
      job = configured
        ? await findPersistentEntity<AiJobRecord>(
            "ai_jobs",
            ownerId,
            `id=eq.${encodeURIComponent(req.params.jobId)}`
          )
        : aiJobsById.get(req.params.jobId);
    } catch (error) {
      return persistenceFailed(res, "AI job retry lookup", error);
    }

    if (!job || job.owner_id !== ownerId) {
      return res.status(404).json({ ok: false, error: "AI job not found" });
    }

    if (job.attempts >= job.max_attempts) {
      job.status = "failed";
      job.error = `Max retry attempts (${job.max_attempts}) reached.`;
      job.updated_date = new Date().toISOString();
      if (configured) {
        try {
          const saved = await upsertAffiliateEntityRow(
            "ai_jobs",
            job as unknown as Record<string, unknown>,
            ownerId
          );
          if (!saved) return persistenceUnavailable(res);
        } catch (error) {
          return persistenceFailed(res, "AI job terminal retry update", error);
        }
      } else {
        aiJobsById.set(job.id, job);
      }
      return res.status(409).json({
        ok: false,
        error: job.error,
        job,
      });
    }

    const now = new Date().toISOString();
    job.attempts += 1;
    job.status = "queued";
    job.next_retry_at = undefined;
    job.error = undefined;
    job.output_payload = undefined;
    job.updated_date = now;

    if (configured) {
      try {
        const saved = await upsertAffiliateEntityRow(
          "ai_jobs",
          job as unknown as Record<string, unknown>,
          ownerId
        );
        if (!saved) return persistenceUnavailable(res);
      } catch (error) {
        return persistenceFailed(res, "AI job retry update", error);
      }
    } else {
      aiJobsById.set(job.id, job);
    }

    if (!(await appendAuditLog({
      owner_id: ownerId,
      actor_id: ownerId,
      action: "ai_job.retry.queued",
      resource_type: "ai_jobs",
      resource_id: job.id,
      status: "succeeded",
      idempotency_key: job.idempotency_key,
      metadata: { attempts: job.attempts },
    }))) return auditPersistenceUnavailable(res);

    return res.json({ ok: true, execution_implemented: false, job });
  });

  // --------------------------------------------------------------------------
  // 5. /api/media — durable metadata registry; binary upload remains unimplemented
  // --------------------------------------------------------------------------
  routeRegistrar.get("/api/media", async (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    const configured = isAffiliatePersistenceConfigured();
    if (!configured && process.env.NODE_ENV === "production") {
      return persistenceUnavailable(res);
    }

    try {
      const assets = configured
        ? await queryAffiliateEntityTable<MediaAssetRecord>(
            "media_assets",
            ownerId,
            "order=created_date.desc"
          )
        : Array.from(mediaAssetsById.values())
            .filter((asset) => asset.owner_id === ownerId)
            .sort((a, b) => b.created_date.localeCompare(a.created_date));

      return res.json({
        ok: true,
        owner_id: ownerId,
        table: "media_assets",
        storage_bucket: SUPABASE_MEDIA_BUCKET,
        persistence: configured ? "supabase" : "development_memory",
        upload_implemented: false,
        assets,
      });
    } catch (error) {
      return persistenceFailed(res, "media registry read", error);
    }
  });

  routeRegistrar.post("/api/media", async (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    const idempotencyKey = resolveIdempotencyKey(req, "media");
    const configured = isAffiliatePersistenceConfigured();
    if (!configured && process.env.NODE_ENV === "production") {
      return persistenceUnavailable(res);
    }

    let existing: MediaAssetRecord | undefined;
    try {
      existing = configured
        ? await findPersistentEntity<MediaAssetRecord>(
            "media_assets",
            ownerId,
            `idempotency_key=eq.${encodeURIComponent(idempotencyKey)}`
          )
        : mediaAssetsByIdempotencyKey.get(`${ownerId}:${idempotencyKey}`);
    } catch (error) {
      return persistenceFailed(res, "media idempotency lookup", error);
    }

    if (existing) {
      if (!(await appendAuditLog({
        owner_id: ownerId,
        actor_id: ownerId,
        action: "media.storage.idempotent_replay",
        resource_type: "media_assets",
        resource_id: existing.id,
        status: "succeeded",
        idempotency_key: existing.idempotency_key,
        metadata: {
          bucket: existing.storage_bucket,
          storage_path: existing.storage_path,
          upload_implemented: false,
          idempotent_replay: true,
        },
      }))) return auditPersistenceUnavailable(res);
      return res.status(200).json({
        ok: true,
        idempotent_replay: true,
        upload_required: true,
        upload_implemented: false,
        asset: existing,
      });
    }

    const now = new Date().toISOString();
    const fileName = String(req.body?.file_name || "asset")
      .replace(/[^a-zA-Z0-9._-]/g, "_");
    const assetId = `med_${Date.now().toString(36)}_${Math.random()
      .toString(36)
      .slice(2, 6)}`;
    const projectId = req.body?.project_id
      ? String(req.body.project_id)
      : undefined;
    const relativePath = `${projectId || "general"}/${assetId}_${fileName}`;
    const scopedStoragePath = `${ownerId}/${relativePath}`;

    const asset: MediaAssetRecord = {
      id: assetId,
      owner_id: ownerId,
      idempotency_key: idempotencyKey,
      project_id: projectId,
      asset_type: (req.body?.asset_type || "video") as MediaAssetRecord["asset_type"],
      file_name: fileName,
      mime_type: String(req.body?.mime_type || "application/octet-stream"),
      size_bytes: Number(req.body?.size_bytes) || 0,
      storage_bucket: SUPABASE_MEDIA_BUCKET,
      storage_path: scopedStoragePath,
      public_url: "",
      checksum_sha256: null,
      status: "uploading",
      created_date: now,
      updated_date: now,
    };

    if (configured) {
      try {
        const saved = await insertAffiliateEntityRowIfAbsent(
          "media_assets",
          asset as unknown as Record<string, unknown>,
          ownerId
        );
        if (!saved) return persistenceUnavailable(res);
        const canonical = await findPersistentEntity<MediaAssetRecord>(
          "media_assets",
          ownerId,
          `idempotency_key=eq.${encodeURIComponent(idempotencyKey)}`
        );
        if (!canonical) return persistenceUnavailable(res);
        if (canonical.id !== asset.id) {
          if (!(await appendAuditLog({
            owner_id: ownerId,
            actor_id: ownerId,
            action: "media.storage.idempotent_replay",
            resource_type: "media_assets",
            resource_id: canonical.id,
            status: "succeeded",
            idempotency_key: canonical.idempotency_key,
            metadata: {
              bucket: canonical.storage_bucket,
              storage_path: canonical.storage_path,
              upload_implemented: false,
              idempotent_replay: true,
            },
          }))) return auditPersistenceUnavailable(res);
          return res.status(200).json({
            ok: true,
            idempotent_replay: true,
            upload_required: true,
            upload_implemented: false,
            asset: canonical,
          });
        }
      } catch (error) {
        return persistenceFailed(res, "media registry write", error);
      }
    } else {
      mediaAssetsById.set(asset.id, asset);
      mediaAssetsByIdempotencyKey.set(`${ownerId}:${idempotencyKey}`, asset);
    }

    if (!(await appendAuditLog({
      owner_id: ownerId,
      actor_id: ownerId,
      action: "media.storage.registered",
      resource_type: "media_assets",
      resource_id: asset.id,
      status: "succeeded",
      idempotency_key: idempotencyKey,
      metadata: {
        bucket: SUPABASE_MEDIA_BUCKET,
        storage_path: asset.storage_path,
        upload_implemented: false,
      },
    }))) return auditPersistenceUnavailable(res);

    return res.status(201).json({
      ok: true,
      idempotent_replay: false,
      upload_required: true,
      upload_implemented: false,
      asset,
    });
  });

  // --------------------------------------------------------------------------
  // 6. /api/scheduler — ตั้งเวลาทำงาน (scheduled_posts & automation_rules)
  // --------------------------------------------------------------------------
  routeRegistrar.get("/api/scheduler", (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    const posts = ctx.getScheduledPosts()
      .filter((post: any) => post.owner_id === ownerId || post.created_by_id === ownerId)
      .map((post: any) => ({
        ...post,
        owner_id: ownerId,
        attempts: post.attempts ?? 0,
        max_attempts: post.max_attempts ?? 3,
      }));
    res.json({
      ok: true,
      owner_id: ownerId,
      tables: ["scheduled_posts", "automation_rules"],
      queue_only_enforced: true,
      posts,
      rules: automationRules.filter((r) => r.owner_id === ownerId),
      ideation_schedule: ctx.getIdeationScheduleState(),
    });
  });

  // --------------------------------------------------------------------------
  // 7. /api/social/accounts — เชื่อมต่อ Social (social_accounts Metadata Only)
  // --------------------------------------------------------------------------
  routeRegistrar.get("/api/social/accounts", (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    res.json({
      ok: true,
      owner_id: ownerId,
      table: "social_accounts",
      server_token_isolation: true,
      publishing_enabled: false,
      channels: [],
      auto_pilot_interval_minutes: 0,
      chrome_server_nodes: 0,
      active_residential_proxies: 0,
    });
  });

  routeRegistrar.post("/api/social/accounts/connect", async (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    if (!(await appendAuditLog({
      owner_id: ownerId,
      actor_id: ownerId,
      action: "social.connect.blocked",
      resource_type: "social_accounts",
      status: "blocked",
      metadata: { reason: "SOCIAL_CONNECTION_NOT_IMPLEMENTED" },
    }))) return auditPersistenceUnavailable(res);
    return res.status(409).json({
      ...socialConnectionDisabled(),
      channels: [],
      publishing_enabled: false,
    });
  });

  // --------------------------------------------------------------------------
  // 8. /api/automation — ควบคุม Auto-Pilot (automation_rules, fail-closed)
  // --------------------------------------------------------------------------
  routeRegistrar.get(["/api/automation", "/api/automation/status"], (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    const apState = ctx.getAutoPilotState();
    res.json({
      ...apState,
      enabled: false,
      owner_id: ownerId,
      table: "automation_rules",
      rules: automationRules.filter((r) => r.owner_id === ownerId),
    });
  });

  routeRegistrar.post("/api/automation/toggle", async (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    const apState = ctx.getAutoPilotState();
    apState.enabled = false;
    if (!(await appendAuditLog({
      owner_id: ownerId,
      actor_id: ownerId,
      action: "automation.toggle.blocked",
      resource_type: "automation_rules",
      status: "blocked",
      metadata: { reason: "Auto-Publishing disabled for safety" },
    }))) return auditPersistenceUnavailable(res);
    return res.status(409).json({
      ...apState,
      enabled: false,
      error:
        "Auto-Pilot publishing is disabled until provider OAuth and tenant-scoped token storage pass review.",
    });
  });

  routeRegistrar.post("/api/automation/cycle", async (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    const apState = ctx.getAutoPilotState();
    apState.enabled = false;
    if (!(await appendAuditLog({
      owner_id: ownerId,
      actor_id: ownerId,
      action: "automation.cycle.blocked",
      resource_type: "automation_rules",
      status: "blocked",
      metadata: { reason: "Auto-Pilot cycle disabled for safety" },
    }))) return auditPersistenceUnavailable(res);
    return res.status(409).json({
      ...apState,
      enabled: false,
      publishing_enabled: false,
      error:
        "Auto-Pilot cycle is disabled until verified provider OAuth, tenant ownership, and persistent token storage are implemented.",
    });
  });

  routeRegistrar.post("/api/automation/ideate", (_req, res) => {
    // The current ideation implementation still contains a hard-coded trend pool
    // and sample media URLs. Do not let that legacy callback create records that
    // look like verified products or rendered videos.
    return res.status(503).json({
      ok: false,
      error: "Content ideation is unavailable until verified product sourcing and factual inputs are connected.",
      code: "IDEATION_VERIFIED_SOURCE_UNAVAILABLE",
      execution_implemented: false,
      auto_publishing_enabled: false,
    });
  });

  // --------------------------------------------------------------------------
  // 9. /api/secrets/connections — จัดการการเชื่อมต่อ Secret (Metadata Only)
  // --------------------------------------------------------------------------
  routeRegistrar.get("/api/secrets/connections", (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    const connections = buildSecretConnectionsMetadata(ownerId);
    res.json({
      ok: true,
      owner_id: ownerId,
      table: "secret_connections",
      raw_secrets_exposed: false,
      server_only_token_storage: true,
      connections,
    });
  });

  routeRegistrar.post("/api/secrets/connections", async (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    // Reject any attempt to store raw secrets via client API; secrets must stay in Server Env
    if (
      req.body?.secret_value ||
      req.body?.raw_secret ||
      req.body?.access_token ||
      req.body?.api_key
    ) {
      if (!(await appendAuditLog({
        owner_id: ownerId,
        actor_id: ownerId,
        action: "secrets.client_upload.rejected",
        resource_type: "secret_connections",
        status: "blocked",
        metadata: {
          reason:
            "Raw secrets and tokens must be provisioned server-side only.",
        },
      }))) return auditPersistenceUnavailable(res);
      return res.status(400).json({
        ok: false,
        code: "RAW_SECRET_REJECTED",
        error:
          "secret_connections stores connection metadata only. Raw secrets and tokens must be configured in server environment variables.",
      });
    }

    const connections = buildSecretConnectionsMetadata(ownerId);
    res.json({
      ok: true,
      owner_id: ownerId,
      table: "secret_connections",
      raw_secrets_exposed: false,
      connections,
    });
  });

  // --------------------------------------------------------------------------
  // 10. /api/audit — ตรวจสอบประวัติการทำงาน (audit_logs)
  // --------------------------------------------------------------------------
  routeRegistrar.get("/api/audit", async (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    let logs: AuditLogRecord[];
    if (isAffiliatePersistenceConfigured()) {
      try {
        logs = await queryAffiliateEntityTable<AuditLogRecord>(
          "audit_logs",
          ownerId,
          "order=created_date.desc&limit=100"
        );
        if (!isAffiliatePersistenceConfigured()) return auditPersistenceUnavailable(res);
      } catch {
        return auditPersistenceUnavailable(res);
      }
    } else if (process.env.NODE_ENV === "production") {
      return auditPersistenceUnavailable(res);
    } else {
      logs = auditLogs.filter((l) => l.owner_id === ownerId);
    }
    res.json({
      ok: true,
      owner_id: ownerId,
      table: "audit_logs",
      total: logs.length,
      logs,
      idempotency_stats: {
        ai_jobs_tracked: aiJobsByIdempotencyKey.size,
        media_assets_tracked: mediaAssetsByIdempotencyKey.size,
        project_keys_tracked: idempotentProjectKeys.size,
        schedule_keys_tracked: idempotentScheduleKeys.size,
      },
    });
  });
}
