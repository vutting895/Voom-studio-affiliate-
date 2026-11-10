import type { Express, Request, Response } from "express";
import crypto from "crypto";
import {
  AFFILIATE_ENTITY_TABLES,
  SUPABASE_MEDIA_BUCKET,
  checkAffiliatePersistence,
  getSupabaseStorageObjectUrl,
  isAffiliatePersistenceConfigured,
  queryAffiliateEntityTable,
  sanitizeEntityRowForPersistence,
  upsertAffiliateEntityRow,
} from "./affiliatePersistence.ts";
import { getOwnerGateConfig, verifyOwnerRequest } from "./ownerGate.ts";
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
  checksum_sha256: string;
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

export async function persistAuditLogOr503(
  res: Response,
  record: AuditLogRecord
): Promise<boolean> {
  if (!isAffiliatePersistenceConfigured()) {
    res.status(503).json({
      ok: false,
      code: "AFFILIATE_AUDIT_PERSISTENCE_UNAVAILABLE",
      error: "The request was not completed because its audit record could not be saved.",
    });
    return false;
  }

  try {
    const persisted = await upsertAffiliateEntityRow(
      "audit_logs",
      record as unknown as Record<string, unknown>,
      record.owner_id
    );
    if (!persisted) throw new Error("Audit persistence rejected the write");
    return true;
  } catch {
    res.status(503).json({
      ok: false,
      code: "AFFILIATE_AUDIT_PERSISTENCE_UNAVAILABLE",
      error: "The request was not completed because its audit record could not be saved.",
    });
    return false;
  }
}

export interface SecretConnectionMetadata {
  id: string;
  owner_id: string;
  provider: string;
  secret_key_name: string;
  configured: boolean;
  storage_location: "server_env_only";
  fingerprint_masked: string | null;
  status: "configured_unverified" | "unconfigured";
  verification_status: "not_verified";
  last_verified_at: null;
  checked_at: string;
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
  if (!ownerId?.trim()) {
    throw new Error("A verified owner ID is required for secret connection metadata.");
  }
  const checkedAt = new Date().toISOString();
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
  const metadataStatus = (configured: boolean): SecretConnectionMetadata["status"] =>
    configured ? "configured_unverified" : "unconfigured";
  const verificationMetadata = {
    verification_status: "not_verified" as const,
    last_verified_at: null,
    checked_at: checkedAt,
  };

  return [
    {
      id: "sec_gemini_api",
      owner_id: ownerId,
      provider: "google_gemini",
      secret_key_name: "GEMINI_API_KEY",
      configured: gemini.configured,
      storage_location: "server_env_only",
      fingerprint_masked: gemini.fingerprint,
      status: metadataStatus(gemini.configured),
      ...verificationMetadata,
      created_date: checkedAt,
      updated_date: checkedAt,
    },
    {
      id: "sec_supabase_service_role",
      owner_id: ownerId,
      provider: "supabase_postgres",
      secret_key_name: "SUPABASE_SERVICE_ROLE_KEY",
      configured: supabase.configured && isAffiliatePersistenceConfigured(),
      storage_location: "server_env_only",
      fingerprint_masked: supabase.fingerprint,
      status: metadataStatus(supabase.configured && isAffiliatePersistenceConfigured()),
      ...verificationMetadata,
      created_date: checkedAt,
      updated_date: checkedAt,
    },
    {
      id: "sec_owner_gate_token",
      owner_id: ownerId,
      provider: "voom_owner_gate",
      secret_key_name: "VOOM_OWNER_API_TOKEN",
      configured: ownerToken.configured,
      storage_location: "server_env_only",
      fingerprint_masked: ownerToken.fingerprint,
      status: metadataStatus(ownerToken.configured),
      ...verificationMetadata,
      created_date: checkedAt,
      updated_date: checkedAt,
    },
    {
      id: "sec_fly_runtime_token",
      owner_id: ownerId,
      provider: "fly_io",
      secret_key_name: "FLY_API_TOKEN",
      configured: flyToken.configured,
      storage_location: "server_env_only",
      fingerprint_masked: flyToken.fingerprint,
      status: metadataStatus(flyToken.configured),
      ...verificationMetadata,
      created_date: checkedAt,
      updated_date: checkedAt,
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
  ctx: V2DomainRouteContext
): void {
  const aiJobsById = new Map<string, AiJobRecord>();
  const aiJobsByIdempotencyKey = new Map<string, AiJobRecord>();
  const mediaAssetsById = new Map<string, MediaAssetRecord>();
  const mediaAssetsByIdempotencyKey = new Map<string, MediaAssetRecord>();
  const idempotentProjectKeys = new Map<string, string>();
  const idempotentScheduleKeys = new Map<string, string>();

  const automationRules: AutomationRuleRecord[] = [];

  async function appendAuditLog(
    res: Response,
    entry: Omit<AuditLogRecord, "id" | "created_date">
  ): Promise<boolean> {
    const record: AuditLogRecord = {
      ...entry,
      id: `aud_${Date.now().toString(36)}_${crypto.randomUUID()}`,
      created_date: new Date().toISOString(),
    };
    return persistAuditLogOr503(res, record);
  }

  // --------------------------------------------------------------------------
  // 1. GET /api/healthz & /api/health/readiness — ตรวจสุขภาพระบบ
  // --------------------------------------------------------------------------
  const handleHealthz = async (_req: Request, res: Response) => {
    const persistence = await checkAffiliatePersistence();
    const ownerGate = getOwnerGateConfig();
    // Keep the diagnostic endpoint HTTP-200 for observability consumers, but
    // expose a real readiness failure to orchestrators and deployment gates.
    res.status(_req.path === "/api/health/readiness" ? 503 : 200).json({
      ok: _req.path !== "/api/health/readiness",
      status: _req.path === "/api/health/readiness" ? "not_ready" : "alive",
      production_ready: false,
      release_gate_status: "blocked",
      checked_at: new Date().toISOString(),
      architecture: {
        owner_id_enforced: "not_verified",
        rls_enabled: "not_verified",
        server_only_tokens: "not_verified",
        local_json_fallback_removed: "not_verified",
        storage_bucket: SUPABASE_MEDIA_BUCKET,
        queue_retry_idempotency: "not_available",
        entity_tables_declared_unverified: AFFILIATE_ENTITY_TABLES,
      },
      readiness_matrix: {
        api_authentication: {
          status: "not_verified",
          owner_gate_token_configured: ownerGate.tokenConfigured,
          mechanism: "Route-level owner checks exist; complete middleware coverage and tenant isolation are not verified.",
        },
        video_project_api: {
          status: "implemented_unverified",
          endpoints: ["/api/projects", "/api/entities/VideoProject"],
        },
        persistent_storage: {
          status: persistence.configured
            ? persistence.reachable
              ? "snapshot_store_reachable"
              : "unreachable"
            : "unconfigured",
          configured: persistence.configured,
          reachable: persistence.reachable,
          has_snapshot: persistence.hasSnapshot,
          local_json_fallback: "not_verified",
          entity_tables_verified: false,
          entity_tables_declared_unverified: AFFILIATE_ENTITY_TABLES,
        },
        multi_tenant: {
          status: "not_verified",
          note: "Tenant isolation and RLS require deployed schema, grants, policies, and cross-owner denial tests.",
        },
        oauth_marketplace: {
          status: "pending_provider_verification",
          note: "เก็บเฉพาะ Metadata ใน marketplace_accounts; Token จริงเก็บฝั่ง Server เท่านั้น",
        },
        video_rendering: {
          status: "disabled_until_durable_queue",
          note: "AI job creation and retry return HTTP 503 until durable queue and verified worker execution are implemented.",
        },
        auto_publishing: {
          status: "disabled_for_safety",
          auto_post: false,
          queue_only: true,
        },
        fly_runtime: {
          status: "configured_unverified",
          start_command: "node --import tsx server.ts",
          release_command: "node --import tsx scripts/verifyReleaseRuntime.ts",
        },
      },
    });
  };

  app.get("/api/healthz", handleHealthz);
  app.get("/api/health/readiness", handleHealthz);

  // --------------------------------------------------------------------------
  // 2. GET & POST /api/auth/session — ตรวจสอบ Session & Owner Gate
  // --------------------------------------------------------------------------
  app.get("/api/auth/session", (req, res) => {
    const ownerGate = getOwnerGateConfig();
    const verification = verifyOwnerRequest(req);
    const ownerId = resolveRequestOwnerId(req);

    res.json({
      ok: true,
      authenticated: verification.authorized,
      session: {
        owner_id: ownerId,
        owner_email: verification.ownerEmail,
        role: "unverified",
        owner_gate_enforced: "not_verified",
        owner_api_token_configured: ownerGate.tokenConfigured,
        supabase_auth_context_verified: verification.authorized,
        multi_tenant_isolation: "not_verified",
        server_token_isolation: "not_verified",
      },
    });
  });

  app.post("/api/auth/session", async (req, res) => {
    const verification = verifyOwnerRequest(req);
    const ownerId = resolveRequestOwnerId(req);
    if (!verification.authorized) {
      if (!(await appendAuditLog(res, {
        owner_id: ownerId,
        actor_id: ownerId,
        action: "auth.session.verify",
        resource_type: "session",
        status: "blocked",
        metadata: { reason: verification.reason },
      }))) return;
      return res.status(401).json({
        ok: false,
        authenticated: false,
        code: "OWNER_GATE_UNAUTHORIZED",
        error: verification.reason,
      });
    }

    if (!(await appendAuditLog(res, {
      owner_id: ownerId,
      actor_id: ownerId,
      action: "auth.session.verify",
      resource_type: "session",
      status: "allowed",
      metadata: { owner_email: verification.ownerEmail },
    }))) return;

    return res.json({
      ok: true,
      authenticated: true,
      session: {
        owner_id: ownerId,
        owner_email: verification.ownerEmail,
        role: "unverified",
      },
    });
  });

  // --------------------------------------------------------------------------
  // 3. /api/marketplace — จัดการบัญชี Affiliate (marketplace_accounts)
  // --------------------------------------------------------------------------
  app.get("/api/marketplace", (req, res) => {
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
      products: [],
      products_source: "not_configured",
      live_products_verified: false,
    });
  });

  // --------------------------------------------------------------------------
  // 4. /api/ai/jobs — สร้างและติดตามงาน AI (Queue + Retry + Idempotency)
  // --------------------------------------------------------------------------
  app.get("/api/ai/jobs", (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    const jobs = Array.from(aiJobsById.values())
      .filter((j) => j.owner_id === ownerId)
      .sort((a, b) => b.created_date.localeCompare(a.created_date));
    res.json({
      ok: true,
      owner_id: ownerId,
      table: "ai_jobs",
      queue_available: false,
      persistence: "not_configured_for_durable_jobs",
      jobs,
    });
  });

  app.get("/api/ai/jobs/:jobId", (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    const job = aiJobsById.get(req.params.jobId);
    if (!job || job.owner_id !== ownerId) {
      return res.status(404).json({ ok: false, error: "AI job not found" });
    }
    res.json({ ok: true, job });
  });

  app.post("/api/ai/jobs", (_req, res) => {
    return res.status(503).json({
      ok: false,
      code: "AI_QUEUE_UNAVAILABLE",
      error: "AI job creation is disabled until a durable queue, worker, persisted job state, and verified completion callback are implemented.",
      retryable: false,
    });
  });

  app.post("/api/ai/jobs/:jobId/retry", (_req, res) => {
    return res.status(503).json({
      ok: false,
      code: "AI_QUEUE_UNAVAILABLE",
      error: "AI job retry is disabled until durable queue and worker execution are available.",
      retryable: false,
    });
  });

  // --------------------------------------------------------------------------
  // 5. /api/media — จัดการไฟล์ผ่าน Supabase Storage (media_assets)
  // --------------------------------------------------------------------------
  app.get("/api/media", (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    const assets = Array.from(mediaAssetsById.values())
      .filter((m) => m.owner_id === ownerId)
      .sort((a, b) => b.created_date.localeCompare(a.created_date));
    res.json({
      ok: true,
      owner_id: ownerId,
      table: "media_assets",
      storage_available: false,
      storage_bucket: SUPABASE_MEDIA_BUCKET,
      assets,
    });
  });

  app.post("/api/media", (_req, res) => {
    return res.status(503).json({
      ok: false,
      code: "MEDIA_STORAGE_UNAVAILABLE",
      error: "Media registration is disabled until a real upload to the configured storage bucket is completed and verified.",
      retryable: false,
    });
  });

  // --------------------------------------------------------------------------
  // 6. /api/scheduler — ตั้งเวลาทำงาน (scheduled_posts & automation_rules)
  // --------------------------------------------------------------------------
  app.get("/api/scheduler", (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    const posts = ctx.getScheduledPosts().map((p: any) => ({
      ...p,
      owner_id: p.owner_id || p.created_by_id || ownerId,
      attempts: p.attempts ?? 0,
      max_attempts: p.max_attempts ?? 3,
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
  app.get("/api/social/accounts", (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    res.json({
      ok: true,
      owner_id: ownerId,
      table: "social_accounts",
      server_token_isolation: "not_verified",
      publishing_enabled: false,
      channels: [],
      auto_pilot_interval_minutes: 0,
      chrome_server_nodes: 0,
      active_residential_proxies: 0,
    });
  });

  app.post("/api/social/accounts/connect", async (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    if (!(await appendAuditLog(res, {
      owner_id: ownerId,
      actor_id: ownerId,
      action: "social.connect.blocked",
      resource_type: "social_accounts",
      status: "blocked",
      metadata: { reason: "SOCIAL_CONNECTION_NOT_IMPLEMENTED" },
    }))) return;
    return res.status(409).json({
      ...socialConnectionDisabled(),
      channels: [],
      publishing_enabled: false,
    });
  });

  // --------------------------------------------------------------------------
  // 8. /api/automation — ควบคุม Auto-Pilot (automation_rules, fail-closed)
  // --------------------------------------------------------------------------
  app.get(["/api/automation", "/api/automation/status"], (req, res) => {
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

  app.post("/api/automation/toggle", async (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    const apState = ctx.getAutoPilotState();
    apState.enabled = false;
    if (!(await appendAuditLog(res, {
      owner_id: ownerId,
      actor_id: ownerId,
      action: "automation.toggle.blocked",
      resource_type: "automation_rules",
      status: "blocked",
      metadata: { reason: "Auto-Publishing disabled for safety" },
    }))) return;
    return res.status(409).json({
      ...apState,
      enabled: false,
      error:
        "Auto-Pilot publishing is disabled until provider OAuth and tenant-scoped token storage pass review.",
    });
  });

  app.post("/api/automation/cycle", async (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    const apState = ctx.getAutoPilotState();
    apState.enabled = false;
    if (!(await appendAuditLog(res, {
      owner_id: ownerId,
      actor_id: ownerId,
      action: "automation.cycle.blocked",
      resource_type: "automation_rules",
      status: "blocked",
      metadata: { reason: "Auto-Pilot cycle disabled for safety" },
    }))) return;
    return res.status(409).json({
      ...apState,
      enabled: false,
      publishing_enabled: false,
      error:
        "Auto-Pilot cycle is disabled until verified provider OAuth, tenant ownership, and persistent token storage are implemented.",
    });
  });

  app.post("/api/automation/ideate", (_req, res) => {
    return res.status(503).json({
      ok: false,
      code: "IDEATION_QUEUE_UNAVAILABLE",
      retryable: false,
      error:
        "Content ideation is unavailable until a durable owner-scoped queue, persisted job lifecycle, and verified worker are implemented.",
    });
  });

  // --------------------------------------------------------------------------
  // 9. /api/secrets/connections — จัดการการเชื่อมต่อ Secret (Metadata Only)
  // --------------------------------------------------------------------------
  app.get("/api/secrets/connections", (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    const connections = buildSecretConnectionsMetadata(ownerId);
    res.json({
      ok: true,
      owner_id: ownerId,
      table: "secret_connections",
      raw_secrets_exposed: false,
      server_only_token_storage: "not_verified",
      connections,
    });
  });

  app.post("/api/secrets/connections", async (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    // Reject any attempt to store raw secrets via client API; secrets must stay in Server Env
    if (
      req.body?.secret_value ||
      req.body?.raw_secret ||
      req.body?.access_token ||
      req.body?.api_key
    ) {
      if (!(await appendAuditLog(res, {
        owner_id: ownerId,
        actor_id: ownerId,
        action: "secrets.client_upload.rejected",
        resource_type: "secret_connections",
        status: "blocked",
        metadata: {
          reason:
            "Raw secrets and tokens must be provisioned server-side only.",
        },
      }))) return;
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
  app.get("/api/audit", async (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    if (!isAffiliatePersistenceConfigured()) {
      return res.status(503).json({
        ok: false,
        code: "AFFILIATE_AUDIT_PERSISTENCE_UNAVAILABLE",
        error: "Audit history is unavailable because durable storage is not configured.",
      });
    }
    try {
      const logs = await queryAffiliateEntityTable<AuditLogRecord>(
        "audit_logs",
        ownerId,
        "order=created_date.desc&limit=100"
      );
      if (!isAffiliatePersistenceConfigured()) {
        return res.status(503).json({
          ok: false,
          code: "AFFILIATE_AUDIT_PERSISTENCE_UNAVAILABLE",
          error: "Audit history is unavailable because durable storage rejected the request.",
        });
      }
      return res.json({
        ok: true,
        owner_id: ownerId,
        table: "audit_logs",
        total: logs.length,
        logs,
        data_source: "supabase_owner_scoped",
        durable_persistence_verified: true,
      });
    } catch {
      return res.status(503).json({
        ok: false,
        code: "AFFILIATE_AUDIT_PERSISTENCE_UNAVAILABLE",
        error: "Audit history could not be loaded from durable storage.",
      });
    }
  });

  // --------------------------------------------------------------------------
  // 11. /api/system/database-boundary — ตรวจสอบขอบเขตฐานข้อมูลให้แยกจาก NOVA
  // --------------------------------------------------------------------------
  app.get("/api/system/database-boundary", (_req, res) => {
    res.json({
      ok: true,
      status: "NOT_VERIFIED",
      namespace: "voom_affiliate_engine",
      tenant_isolation: "not_verified",
      nova_separation: {
        isolated: "not_verified",
        reason:
          "The Affiliate repository is separate, but database, storage, and authentication isolation have not been independently verified.",
        root_table_collision: "not_verified",
        auth_boundary: "not_verified",
      },
      tables_verified: [],
      tables_declared_unverified: AFFILIATE_ENTITY_TABLES,
      storage_bucket: SUPABASE_MEDIA_BUCKET,
      storage_bucket_status: "not_verified",
      checked_at: new Date().toISOString(),
    });
  });

  // --------------------------------------------------------------------------
  // 12. /api/ai/kaggle/* — AI Compute Runtime: Kaggle Batch Processing
  // --------------------------------------------------------------------------
  const kaggleJobsById = new Map<string, any>();
  const kaggleArtifacts: any[] = [];

  app.get("/api/ai/kaggle/jobs", (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    const jobs = Array.from(kaggleJobsById.values()).filter(
      (j) => j.owner_id === ownerId
    );
    res.json({
      ok: true,
      owner_id: ownerId,
      runtime: "not_configured",
      dispatch_available: false,
      ephemeral_mode: false,
      data_source: "no_verified_provider_jobs",
      total_jobs: jobs.length,
      jobs,
      active_artifacts_count: 0,
    });
  });

  app.post("/api/ai/kaggle/jobs", (_req, res) => {
    return res.status(503).json({
      ok: false,
      code: "KAGGLE_DISPATCH_UNAVAILABLE",
      error: "Kaggle dispatch is disabled until authenticated dispatch, durable job tracking, and a verified worker callback are configured.",
      retryable: false,
    });
  });

  app.post("/api/ai/kaggle/callback", (_req, res) => {
    return res.status(503).json({
      ok: false,
      code: "KAGGLE_CALLBACK_UNAVAILABLE",
      error: "Kaggle callbacks are disabled until signed callback authentication and durable job ownership checks are implemented.",
      retryable: false,
    });
  });

  app.get("/api/ai/kaggle/artifacts", (_req, res) => {
    res.json({
      ok: true,
      source: "not_configured",
      total: 0,
      artifacts: [],
    });
  });

  // --------------------------------------------------------------------------
  // 13. /api/analytics/performance — วิเคราะห์ยอดคลิกและประสิทธิภาพ
  // --------------------------------------------------------------------------
  app.get("/api/analytics/performance", (req, res) => {
    const ownerId = resolveRequestOwnerId(req);

    return res.status(503).json({
      ok: false,
      code: "ANALYTICS_SOURCE_UNAVAILABLE",
      owner_id: ownerId,
      available: false,
      data_source: "not_configured",
      live_marketplace_metrics_verified: false,
      time_range: req.query.range || "7d",
      totals: null,
      daily_trends: [],
      platform_breakdown: [],
      top_products: [],
      top_performing_hooks: [],
      error: "Performance analytics are unavailable until verified marketplace and publishing metrics are connected.",
    });
  });
}

