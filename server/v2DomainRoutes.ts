import type { Express, Request, Response } from "express";
import crypto from "crypto";
import {
  AFFILIATE_ENTITY_TABLES,
  SUPABASE_MEDIA_BUCKET,
  checkAffiliatePersistence,
  getSupabaseStorageObjectUrl,
  isAffiliatePersistenceConfigured,
  sanitizeEntityRowForPersistence,
  queryAffiliateEntityTable,
  upsertAffiliateEntityRow,
} from "./affiliatePersistence.ts";
import { getOwnerGateConfig, verifyOwnerRequest } from "./ownerGate.ts";
import { resolveAuthenticatedOwnerId } from "./authenticatedOwner.ts";
import { socialConnectionDisabled } from "../functions/socialPublishingGuard.ts";
import { normalizeRenderVideoJobInput, type RenderVideoJobInput } from "./affiliateVideo/renderJobContract.ts";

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
  locked_by?: string;
  lease_expires_at?: string;
  worker_heartbeat_at?: string;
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
      owner_id: ownerId,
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
      owner_id: ownerId,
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
      owner_id: ownerId,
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
      owner_id: ownerId,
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
  ctx: V2DomainRouteContext
): void {
  const aiJobsById = new Map<string, AiJobRecord>();
  const aiJobsByIdempotencyKey = new Map<string, AiJobRecord>();
  const mediaAssetsById = new Map<string, MediaAssetRecord>();
  const mediaAssetsByIdempotencyKey = new Map<string, MediaAssetRecord>();
  const idempotentProjectKeys = new Map<string, string>();
  const idempotentScheduleKeys = new Map<string, string>();

  const automationRules: AutomationRuleRecord[] = [];
  const auditLogs: AuditLogRecord[] = [];

  function appendAuditLog(entry: Omit<AuditLogRecord, "id" | "created_date">) {
    const record: AuditLogRecord = {
      ...entry,
      id: `aud_${Date.now().toString(36)}_${Math.random()
        .toString(36)
        .slice(2, 6)}`,
      created_date: new Date().toISOString(),
    };
    auditLogs.unshift(record);
    if (auditLogs.length > 100) {
      auditLogs.pop();
    }
    if (isAffiliatePersistenceConfigured()) {
      void upsertAffiliateEntityRow(
        "audit_logs",
        record as unknown as Record<string, unknown>,
        record.owner_id
      ).catch(() => {});
    }
    return record;
  }

  // --------------------------------------------------------------------------
  // 1. GET /api/healthz & /api/health/readiness — ตรวจสุขภาพระบบ
  // --------------------------------------------------------------------------
  const handleHealthz = async (_req: Request, res: Response) => {
    const persistence = await checkAffiliatePersistence();
    const ownerGate = getOwnerGateConfig();
    res.json({
      ok: true,
      status: "degraded",
      readiness: false,
      checked_at: new Date().toISOString(),
      architecture: {
        owner_id_enforced: "source_gate_present_database_isolation_not_verified",
        rls_enabled: "not_verified_for_domain_tables",
        server_only_tokens: true,
        process_global_memory_store: true,
        queue_retry_idempotency: false,
        entity_tables: "not_verified",
      },
      readiness_matrix: {
        api_authentication: {
          status: ownerGate.enforced ? "configured_not_runtime_verified" : "not_enforced",
          mechanism: "Supabase Auth request verification and configured single-owner gate",
        },
        video_project_api: {
          status: "not_ready",
          reason: "Legacy process-memory entity handlers are not a durable owner-scoped store.",
        },
        persistent_storage: {
          status: persistence.configured && persistence.reachable
            ? "legacy_snapshot_only"
            : "unavailable",
          configured: persistence.configured,
          reachable: persistence.reachable,
          has_snapshot: persistence.hasSnapshot,
          domain_entity_tables: "not_verified",
        },
        multi_tenant: {
          status: "not_verified",
          note: "Domain tables, RLS policies, and cross-owner isolation have not been verified.",
        },
        oauth_marketplace: {
          status: "pending_provider_verification",
        },
        video_rendering: {
          status: "unavailable",
          note: "No verified durable worker or completed provider job is configured.",
        },
        auto_publishing: {
          status: "disabled_for_safety",
          auto_post: false,
          queue_only: true,
        },
        fly_runtime: {
          status: "not_verified",
        },
      },
    });
  };
  app.get(["/api/healthz", "/api/health/readiness"], handleHealthz);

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
        role: "admin",
        owner_gate_enforced: ownerGate.enforced,
        rls_claim_sub: ownerId,
        multi_tenant_isolation: "owner_id_rls",
        server_token_isolation: true,
      },
    });
  });

  app.post("/api/auth/session", (req, res) => {
    const verification = verifyOwnerRequest(req);
    const ownerId = resolveRequestOwnerId(req);
    if (!verification.authorized) {
      appendAuditLog({
        owner_id: ownerId,
        actor_id: ownerId,
        action: "auth.session.verify",
        resource_type: "session",
        status: "blocked",
        metadata: { reason: verification.reason },
      });
      return res.status(401).json({
        ok: false,
        authenticated: false,
        code: "OWNER_GATE_UNAUTHORIZED",
        error: verification.reason,
      });
    }

    appendAuditLog({
      owner_id: ownerId,
      actor_id: ownerId,
      action: "auth.session.verify",
      resource_type: "session",
      status: "allowed",
      metadata: { owner_email: verification.ownerEmail },
    });

    return res.json({
      ok: true,
      authenticated: true,
      session: {
        owner_id: ownerId,
        owner_email: verification.ownerEmail,
        role: "admin",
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
      products: ctx.getPulledAffiliateProducts(),
    });
  });

  // --------------------------------------------------------------------------
  // 4. /api/ai/jobs — Durable render queue (fail-closed; non-render jobs disabled)
  // --------------------------------------------------------------------------
  const aiJobStoreUnavailable = (res: Response) => res.status(503).json({
    ok: false,
    code: "AI_JOB_STORE_UNAVAILABLE",
    error: "Persistent Affiliate AI job storage is required and currently unavailable.",
  });

  app.get("/api/ai/jobs", async (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    if (!isAffiliatePersistenceConfigured()) return aiJobStoreUnavailable(res);
    try {
      const jobs = await queryAffiliateEntityTable<AiJobRecord>(
        "ai_jobs", ownerId, "order=created_date.desc&limit=100"
      );
      return res.json({ ok: true, owner_id: ownerId, table: "ai_jobs", jobs });
    } catch {
      return aiJobStoreUnavailable(res);
    }
  });

  app.get("/api/ai/jobs/:jobId", async (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    if (!isAffiliatePersistenceConfigured()) return aiJobStoreUnavailable(res);
    try {
      const rows = await queryAffiliateEntityTable<AiJobRecord>(
        "ai_jobs", ownerId, `id=eq.${encodeURIComponent(req.params.jobId)}&limit=1`
      );
      const job = rows[0];
      if (!job) return res.status(404).json({ ok: false, error: "AI job not found" });
      return res.json({ ok: true, job });
    } catch {
      return aiJobStoreUnavailable(res);
    }
  });

  app.post("/api/ai/jobs", async (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    const jobType = req.body?.job_type || "analyze_product";
    if (jobType !== "render_video") {
      return res.status(503).json({
        ok: false, code: "AI_WORKER_UNAVAILABLE",
        error: "Only the durable video-render worker is enabled. Other AI job types remain disabled.",
      });
    }
    if (!isAffiliatePersistenceConfigured()) return aiJobStoreUnavailable(res);

    const rawKey = req.header("idempotency-key") || req.body?.idempotency_key;
    if (typeof rawKey !== "string" || !rawKey.trim() || rawKey.length > 160 || /[\r\n]/.test(rawKey)) {
      return res.status(400).json({
        ok: false, code: "IDEMPOTENCY_KEY_REQUIRED",
        error: "A valid Idempotency-Key header or idempotency_key is required for render jobs.",
      });
    }
    const idempotencyKey = `${ownerId}:render_video:${rawKey.trim()}`;

    let inputPayload: RenderVideoJobInput;
    try {
      inputPayload = normalizeRenderVideoJobInput(req.body?.input_payload);
    } catch (error) {
      return res.status(400).json({
        ok: false, code: "INVALID_RENDER_VIDEO_INPUT",
        error: error instanceof Error ? error.message : "Invalid render input",
      });
    }

    try {
      const existing = await queryAffiliateEntityTable<AiJobRecord>(
        "ai_jobs", ownerId,
        `idempotency_key=eq.${encodeURIComponent(idempotencyKey)}&limit=1`
      );
      if (existing[0]) {
        return res.status(200).json({ ok: true, idempotent_replay: true, job: existing[0] });
      }
    } catch {
      return aiJobStoreUnavailable(res);
    }

    const now = new Date().toISOString();
    const maxAttempts = Math.min(Math.max(Number(req.body?.max_attempts) || 3, 1), 5);
    const job: AiJobRecord = {
      id: `job_${crypto.randomUUID()}`,
      owner_id: ownerId,
      idempotency_key: idempotencyKey,
      job_type: "render_video",
      status: "queued",
      attempts: 0,
      max_attempts: maxAttempts,
      input_payload: inputPayload as unknown as Record<string, unknown>,
      created_date: now,
      updated_date: now,
    };
    try {
      const saved = await upsertAffiliateEntityRow("ai_jobs", job as unknown as Record<string, unknown>, ownerId);
      if (!saved) return aiJobStoreUnavailable(res);
    } catch {
      // Concurrent requests can race on the unique idempotency constraint.
      try {
        const replay = await queryAffiliateEntityTable<AiJobRecord>(
          "ai_jobs", ownerId,
          `idempotency_key=eq.${encodeURIComponent(idempotencyKey)}&limit=1`
        );
        if (replay[0]) return res.status(200).json({ ok: true, idempotent_replay: true, job: replay[0] });
      } catch {
        // Fail closed below.
      }
      return aiJobStoreUnavailable(res);
    }

    return res.status(202).json({
      ok: true, queued: true, worker_started: false, idempotent_replay: false, job,
    });
  });

  app.post("/api/ai/jobs/:jobId/retry", async (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    if (!isAffiliatePersistenceConfigured()) return aiJobStoreUnavailable(res);
    let job: AiJobRecord | undefined;
    try {
      const rows = await queryAffiliateEntityTable<AiJobRecord>(
        "ai_jobs", ownerId, `id=eq.${encodeURIComponent(req.params.jobId)}&limit=1`
      );
      job = rows[0];
    } catch {
      return aiJobStoreUnavailable(res);
    }
    if (!job) return res.status(404).json({ ok: false, error: "AI job not found" });
    if (job.job_type !== "render_video") {
      return res.status(409).json({ ok: false, code: "JOB_TYPE_NOT_RETRYABLE", error: "This job type is not enabled." });
    }
    if (job.status !== "failed" && job.status !== "retrying") {
      return res.status(409).json({ ok: false, code: "VIDEO_JOB_NOT_RETRYABLE", error: "Only failed or retrying video jobs can be re-queued." });
    }
    if (job.attempts >= job.max_attempts) {
      return res.status(409).json({ ok: false, code: "VIDEO_JOB_RETRY_LIMIT", error: "Maximum retry attempts reached.", job });
    }
    const queued: AiJobRecord = {
      ...job, status: "queued", next_retry_at: undefined, locked_at: undefined,
      locked_by: undefined, lease_expires_at: undefined, worker_heartbeat_at: undefined,
      error: undefined, output_payload: undefined, updated_date: new Date().toISOString(),
    };
    try {
      const saved = await upsertAffiliateEntityRow("ai_jobs", queued as unknown as Record<string, unknown>, ownerId);
      if (!saved) return aiJobStoreUnavailable(res);
    } catch {
      return aiJobStoreUnavailable(res);
    }
    return res.status(202).json({ ok: true, queued: true, worker_started: false, job: queued });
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
      storage_bucket: SUPABASE_MEDIA_BUCKET,
      assets,
    });
  });

  app.post("/api/media", (_req, res) => res.status(503).json({
    ok: false,
    code: "MEDIA_STORAGE_UNAVAILABLE",
    error: "Media registration is disabled until a real Supabase Storage upload and checksum verification are implemented.",
  }));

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
      server_token_isolation: true,
      publishing_enabled: false,
      channels: [],
      auto_pilot_interval_minutes: 0,
      chrome_server_nodes: 0,
      active_residential_proxies: 0,
    });
  });

  app.post("/api/social/accounts/connect", (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    appendAuditLog({
      owner_id: ownerId,
      actor_id: ownerId,
      action: "social.connect.blocked",
      resource_type: "social_accounts",
      status: "blocked",
      metadata: { reason: "SOCIAL_CONNECTION_NOT_IMPLEMENTED" },
    });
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

  app.post("/api/automation/toggle", (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    const apState = ctx.getAutoPilotState();
    apState.enabled = false;
    appendAuditLog({
      owner_id: ownerId,
      actor_id: ownerId,
      action: "automation.toggle.blocked",
      resource_type: "automation_rules",
      status: "blocked",
      metadata: { reason: "Auto-Publishing disabled for safety" },
    });
    return res.status(409).json({
      ...apState,
      enabled: false,
      error:
        "Auto-Pilot publishing is disabled until provider OAuth and tenant-scoped token storage pass review.",
    });
  });

  app.post("/api/automation/cycle", (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    const apState = ctx.getAutoPilotState();
    apState.enabled = false;
    appendAuditLog({
      owner_id: ownerId,
      actor_id: ownerId,
      action: "automation.cycle.blocked",
      resource_type: "automation_rules",
      status: "blocked",
      metadata: { reason: "Auto-Pilot cycle disabled for safety" },
    });
    return res.status(409).json({
      ...apState,
      enabled: false,
      publishing_enabled: false,
      error:
        "Auto-Pilot cycle is disabled until verified provider OAuth, tenant ownership, and persistent token storage are implemented.",
    });
  });

  app.post("/api/automation/ideate", (_req, res) => res.status(503).json({
    ok: false,
    code: "IDEATION_WORKER_UNAVAILABLE",
    error: "Content ideation is disabled until product data sources and durable job persistence are verified.",
  }));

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
      server_only_token_storage: true,
      connections,
    });
  });

  app.post("/api/secrets/connections", (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    // Reject any attempt to store raw secrets via client API; secrets must stay in Server Env
    if (
      req.body?.secret_value ||
      req.body?.raw_secret ||
      req.body?.access_token ||
      req.body?.api_key
    ) {
      appendAuditLog({
        owner_id: ownerId,
        actor_id: ownerId,
        action: "secrets.client_upload.rejected",
        resource_type: "secret_connections",
        status: "blocked",
        metadata: {
          reason:
            "Raw secrets and tokens must be provisioned server-side only.",
        },
      });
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
  app.get("/api/audit", (req, res) => {
    const ownerId = resolveRequestOwnerId(req);
    const logs = auditLogs.filter((l) => l.owner_id === ownerId);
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

  // --------------------------------------------------------------------------
  // 11. /api/system/database-boundary — ตรวจสอบขอบเขตฐานข้อมูลให้แยกจาก NOVA
  // --------------------------------------------------------------------------
  app.get("/api/system/database-boundary", (_req, res) => {
    res.json({
      ok: true,
      status: "NOT_VERIFIED",
      namespace: "affiliate_pending_isolation",
      tenant_isolation: "NOT_VERIFIED",
      nova_separation: {
        isolated: false,
        reason: "The configured Supabase project is shared with other project workloads; a separate Affiliate database boundary and deployed domain tables have not been verified.",
        root_table_collision: "NOT_VERIFIED",
        auth_boundary: "single_owner_api_gate_only",
      },
      tables_expected: AFFILIATE_ENTITY_TABLES,
      tables_verified: [],
      storage_bucket: SUPABASE_MEDIA_BUCKET,
      storage_bucket_status: "NOT_VERIFIED",
      checked_at: new Date().toISOString(),
    });
  });


  // --------------------------------------------------------------------------
  // 12. /api/ai/kaggle/* — disabled until a real worker and artifact store exist
  // --------------------------------------------------------------------------
  app.get("/api/ai/kaggle/jobs", (_req, res) => res.json({
    ok: true,
    runtime: "unconfigured",
    total_jobs: 0,
    jobs: [],
    active_artifacts_count: 0,
  }));
  app.post("/api/ai/kaggle/jobs", (_req, res) => res.status(503).json({
    ok: false,
    code: "KAGGLE_WORKER_UNAVAILABLE",
    error: "Kaggle jobs cannot be dispatched until a verified worker integration is configured.",
  }));
  app.post("/api/ai/kaggle/callback", (_req, res) => res.status(503).json({
    ok: false,
    code: "KAGGLE_CALLBACK_UNAVAILABLE",
    error: "Kaggle callbacks are disabled until signed callback authentication and durable job storage are implemented.",
  }));
  app.get("/api/ai/kaggle/artifacts", (_req, res) => res.json({
    ok: true,
    total: 0,
    artifacts: [],
  }));

  // --------------------------------------------------------------------------
  // 13. /api/analytics/performance — วิเคราะห์ยอดคลิกและประสิทธิภาพ
  // --------------------------------------------------------------------------
  app.get("/api/analytics/performance", (_req, res) => res.status(503).json({
    ok: false,
    code: "ANALYTICS_DATA_UNAVAILABLE",
    error: "Performance analytics are unavailable until verified marketplace and social-provider metrics are connected.",
    data_source: "none",
  }));
}

