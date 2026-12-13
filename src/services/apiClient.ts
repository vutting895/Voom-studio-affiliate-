import { supabaseAuth } from "./supabaseAuth";
import {
  VideoProject,
  ScheduledPost,
  UserRecord,
  ChannelConnection,
  MarketplaceType,
  PlatformType,
  AutoPilotStatus,
  PublishDuePostsResult,
  ScheduledWorkflowStatus,
  IdeationSourceType,
  ContentIdeaRecord,
  ContentIdeationSchedule,
  ProductItem,
  CampaignRecord,
  ApprovalQueueItem,
  AuditLogRecord,
} from "../types";

export async function authenticatedFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const token = await supabaseAuth.getAccessToken().catch(() => null);
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", "Bearer " + token);
  return fetch(path, { ...options, headers, cache: "no-store" });
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await authenticatedFetch(path, {
    headers: {
      "Content-Type": "application/json",
    },
    ...options,
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `Request failed with status ${res.status}`);
  }
  return res.json();
}

export const apiClient = {
  entities: {
    VideoProject: {
      list: (params?: { q?: Record<string, any>; limit?: number; skip?: number; sort_by?: string }) => {
        const search = new URLSearchParams();
        if (params?.q) search.set("q", JSON.stringify(params.q));
        if (params?.limit) search.set("limit", String(params.limit));
        if (params?.skip) search.set("skip", String(params.skip));
        if (params?.sort_by) search.set("sort_by", params.sort_by);
        const qs = search.toString();
        return request<VideoProject[]>(`/api/entities/VideoProject${qs ? `?${qs}` : ""}`);
      },
      get: (id: string) => request<VideoProject>(`/api/entities/VideoProject/${id}`),
      create: (data: Partial<VideoProject>) =>
        request<VideoProject>("/api/entities/VideoProject", {
          method: "POST",
          body: JSON.stringify(data),
        }),
      bulkCreate: (records: Partial<VideoProject>[]) =>
        request<VideoProject[]>("/api/entities/VideoProject/bulk", {
          method: "POST",
          body: JSON.stringify(records),
        }),
      bulkUpdate: (records: Array<Partial<VideoProject> & { id: string }>) =>
        request<VideoProject[]>("/api/entities/VideoProject/bulk", {
          method: "PUT",
          body: JSON.stringify(records),
        }),
      updateMany: (filter: Record<string, any>, data: Partial<VideoProject>) =>
        request<{ updated_count: number; records: VideoProject[] }>(
          "/api/entities/VideoProject/update-many",
          {
            method: "PATCH",
            body: JSON.stringify({ q: filter, data }),
          }
        ),
      update: (id: string, data: Partial<VideoProject>) =>
        request<VideoProject>(`/api/entities/VideoProject/${id}`, {
          method: "PUT",
          body: JSON.stringify(data),
        }),
      delete: (id: string) =>
        request<{ deleted: boolean; id: string }>(`/api/entities/VideoProject/${id}`, {
          method: "DELETE",
        }),
      deleteMany: (filter: Record<string, any>) =>
        request<{ deleted: boolean; deleted_count?: number }>("/api/entities/VideoProject", {
          method: "DELETE",
          body: JSON.stringify(filter),
        }),
      restore: (id: string) =>
        request<VideoProject>(`/api/entities/VideoProject/${id}/restore`, {
          method: "PUT",
        }),
    },

    ScheduledPost: {
      list: (params?: { q?: Record<string, any>; limit?: number; skip?: number; sort_by?: string }) => {
        const search = new URLSearchParams();
        if (params?.q) search.set("q", JSON.stringify(params.q));
        if (params?.limit) search.set("limit", String(params.limit));
        if (params?.skip) search.set("skip", String(params.skip));
        if (params?.sort_by) search.set("sort_by", params.sort_by);
        const qs = search.toString();
        return request<ScheduledPost[]>(`/api/entities/ScheduledPost${qs ? `?${qs}` : ""}`);
      },
      get: (id: string) => request<ScheduledPost>(`/api/entities/ScheduledPost/${id}`),
      create: (data: Partial<ScheduledPost>) =>
        request<ScheduledPost>("/api/entities/ScheduledPost", {
          method: "POST",
          body: JSON.stringify(data),
        }),
      bulkCreate: (records: Partial<ScheduledPost>[]) =>
        request<ScheduledPost[]>("/api/entities/ScheduledPost/bulk", {
          method: "POST",
          body: JSON.stringify(records),
        }),
      bulkUpdate: (records: Array<Partial<ScheduledPost> & { id: string }>) =>
        request<ScheduledPost[]>("/api/entities/ScheduledPost/bulk", {
          method: "PUT",
          body: JSON.stringify(records),
        }),
      updateMany: (filter: Record<string, any>, data: Partial<ScheduledPost>) =>
        request<{ updated_count: number; records: ScheduledPost[] }>(
          "/api/entities/ScheduledPost/update-many",
          {
            method: "PATCH",
            body: JSON.stringify({ q: filter, data }),
          }
        ),
      update: (id: string, data: Partial<ScheduledPost>) =>
        request<ScheduledPost>(`/api/entities/ScheduledPost/${id}`, {
          method: "PUT",
          body: JSON.stringify(data),
        }),
      delete: (id: string) =>
        request<{ deleted: boolean; id: string }>(`/api/entities/ScheduledPost/${id}`, {
          method: "DELETE",
        }),
      deleteMany: (filter: Record<string, any>) =>
        request<{ deleted: boolean; deleted_count?: number }>("/api/entities/ScheduledPost", {
          method: "DELETE",
          body: JSON.stringify(filter),
        }),
      restore: (id: string) =>
        request<ScheduledPost>(`/api/entities/ScheduledPost/${id}/restore`, {
          method: "PUT",
        }),
    },

    User: {
      list: (params?: { q?: Record<string, any>; limit?: number; skip?: number; sort_by?: string }) => {
        const search = new URLSearchParams();
        if (params?.q) search.set("q", JSON.stringify(params.q));
        if (params?.limit) search.set("limit", String(params.limit));
        if (params?.skip) search.set("skip", String(params.skip));
        if (params?.sort_by) search.set("sort_by", params.sort_by);
        const qs = search.toString();
        return request<UserRecord[]>(`/api/entities/User${qs ? `?${qs}` : ""}`);
      },
      get: (id: string) => request<UserRecord>(`/api/entities/User/${id}`),
      create: (data: Partial<UserRecord>) =>
        request<UserRecord>("/api/entities/User", {
          method: "POST",
          body: JSON.stringify(data),
        }),
      update: (id: string, data: Partial<UserRecord>) =>
        request<UserRecord>(`/api/entities/User/${id}`, {
          method: "PUT",
          body: JSON.stringify(data),
        }),
      delete: (id: string) =>
        request<{ deleted: boolean; id: string }>(`/api/entities/User/${id}`, {
          method: "DELETE",
        }),
    },
  },

  functions: {
    analyzeProduct: (payload: {
      project_id?: string;
      product_link: string;
      marketplace?: MarketplaceType;
      product_name_hint?: string;
      tone?: string;
      angle?: string;
      target_audience?: string;
      channels?: PlatformType[];
      auto_post?: boolean;
    }) =>
      request<VideoProject>("/api/functions/analyzeProduct", {
        method: "POST",
        body: JSON.stringify(payload),
      }),

    renderProjectVideo: (payload: { project_id: string }) =>
      request<{
        project: VideoProject;
        auto_published_posts?: ScheduledPost[];
        pipeline_stages: {
          composite_model: string;
          video_engine: string;
          voice_sync: string;
          render_duration_ms: number;
        };
      }>("/api/functions/renderProjectVideo", {
        method: "POST",
        body: JSON.stringify(payload),
      }),

    publishPost: (payload: {
      post_id?: string;
      project_id?: string;
      platform?: PlatformType;
      platforms?: PlatformType[];
      scheduled_at?: string;
      due_only?: boolean;
      run_due?: boolean;
      publish_immediately?: boolean;
    }) =>
      request<ScheduledPost | { published_count: number; posts: ScheduledPost[] }>(
        "/api/functions/publishPost",
        {
          method: "POST",
          body: JSON.stringify(payload),
        }
      ),

    publishDuePosts: (payload?: {
      force_all_queued?: boolean;
      platform?: PlatformType;
      limit?: number;
    }) =>
      request<PublishDuePostsResult>("/api/functions/publishDuePosts", {
        method: "POST",
        body: JSON.stringify(payload || {}),
      }),

    channelStatus: (payload?: {
      action?:
        | "toggle_connection"
        | "add_account"
        | "set_oauth_token"
        | "connect_all"
        | "login_account"
        | "logout_account";
      channel_id?: string;
      account_handle?: string;
      platform?: PlatformType;
      proxy_region?: string;
      oauth_token?: string;
      connector_mode?: "chrome_fleet" | "oauth_api";
      logged_in_email?: string;
      auth_method?: "oauth_popup" | "google_sso" | "credentials" | "chrome_session";
    }) =>
      request<{
        channels: ChannelConnection[];
        auto_pilot_interval_minutes: number;
        chrome_server_nodes: number;
        active_residential_proxies: number;
      }>("/api/functions/channelStatus", {
        method: "POST",
        body: JSON.stringify(payload || {}),
      }),

    oauthLoginUrl: (platform: PlatformType) =>
      request<{ url: string; platform: PlatformType }>(
        `/api/social/oauth-url?platform=${encodeURIComponent(platform)}`
      ),

    autoPilotStatus: () =>
      request<AutoPilotStatus>("/api/functions/autoPilotStatus"),

    autoPilotToggle: (payload: { enabled?: boolean; interval_seconds?: number }) =>
      request<AutoPilotStatus>("/api/functions/autoPilotToggle", {
        method: "POST",
        body: JSON.stringify(payload),
      }),

    runAutoPilotCycle: (payload?: {
      product_link?: string;
      marketplace?: MarketplaceType;
      product_name_hint?: string;
      channels?: PlatformType[];
      publish_immediately?: boolean;
    }) =>
      request<{
        project: VideoProject;
        posts: ScheduledPost[];
        auto_pilot: AutoPilotStatus;
      }>("/api/functions/runAutoPilotCycle", {
        method: "POST",
        body: JSON.stringify(payload || {}),
      }),

    ideateContentBatch: (payload?: {
      batch_size?: number;
      sources?: IdeationSourceType[];
      custom_niche_keyword?: string;
      target_channels?: PlatformType[];
      auto_publish_immediately?: boolean;
    }) =>
      request<{
        generated_ideas: ContentIdeaRecord[];
        created_projects: VideoProject[];
        created_posts: ScheduledPost[];
        schedule: ContentIdeationSchedule;
        auto_pilot: AutoPilotStatus;
      }>("/api/functions/ideateContentBatch", {
        method: "POST",
        body: JSON.stringify(payload || {}),
      }),

    ideationScheduler: (payload?: {
      enabled?: boolean;
      daily_run_times?: string[];
      batch_size_per_run?: number;
      sources_enabled?: IdeationSourceType[];
      target_channels?: PlatformType[];
      auto_publish_immediately?: boolean;
      custom_niche_keyword?: string;
      run_now?: boolean;
    }) =>
      payload
        ? request<ContentIdeationSchedule>("/api/functions/ideationScheduler", {
            method: "POST",
            body: JSON.stringify(payload),
          })
        : request<ContentIdeationSchedule>("/api/functions/ideationScheduler"),
  },

  oauth: {
    getAuthUrl: (platform: PlatformType, origin?: string) => {
      const qs = origin ? `?origin=${encodeURIComponent(origin)}` : "";
      return request<{
        platform: PlatformType;
        url: string;
        provider_url?: string;
        login_popup_url?: string;
        redirect_uri: string;
        has_client_credentials: boolean;
      }>(`/api/oauth/${platform}/url${qs}`);
    },
  },

  workflows: {
    getPublishDuePostsStatus: () =>
      request<ScheduledWorkflowStatus>("/api/workflows/publishDuePosts"),

    configurePublishDuePosts: (payload: {
      enabled?: boolean;
      interval_seconds?: number;
      cron_expression?: string;
      run_now?: boolean;
      force_all_queued?: boolean;
    }) =>
      request<{
        workflow: ScheduledWorkflowStatus;
        last_execution?: PublishDuePostsResult;
      }>("/api/workflows/publishDuePosts", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
  },

  system: {
    databaseBoundary: () =>
      request<{
        ok: boolean;
        status: string;
        namespace: string;
        tenant_isolation: string;
        nova_separation: {
          isolated: boolean;
          reason: string;
          root_table_collision: boolean;
          auth_boundary: string;
        };
        tables_verified: string[];
        storage_bucket: string;
        firestore_db_id: string;
        checked_at: string;
      }>("/api/system/database-boundary"),
  },

  kaggle: {
    listJobs: () =>
      request<{
        ok: boolean;
        owner_id: string;
        runtime: string;
        ephemeral_mode: boolean;
        total_jobs: number;
        jobs: any[];
        active_artifacts_count: number;
      }>("/api/ai/kaggle/jobs"),

    dispatchJob: (payload: {
      job_type: string;
      title?: string;
      notebook_title?: string;
      runtime_accelerator?: string;
      dataset_ref?: string;
      batch_size?: number;
    }) =>
      request<{
        ok: boolean;
        message: string;
        job: any;
      }>("/api/ai/kaggle/jobs", {
        method: "POST",
        body: JSON.stringify(payload),
      }),

    listArtifacts: () =>
      request<{
        ok: boolean;
        total: number;
        artifacts: any[];
      }>("/api/ai/kaggle/artifacts"),
  },

  analytics: {
    getPerformance: (range: "7d" | "30d" = "7d") =>
      request<{
        ok: boolean;
        owner_id: string;
        time_range: string;
        data_status: "available" | "unavailable";
        data_quality?: {
          code: string;
          message: string;
          demo_data_included: boolean;
        };
        live_counts?: {
          video_projects: number;
          scheduled_posts: number;
          active_campaigns: number;
          catalog_products: number;
        };
        totals: {
          total_views: number;
          total_clicks: number;
          total_revenue_gmv?: number;
          average_ctr: number;
          total_conversions: number;
          total_estimated_commission: number;
          overall_conversion_rate: number;
        } | null;
        daily_trends: Array<{
          date: string;
          views: number;
          clicks: number;
          conversions: number;
          revenue?: number;
          ctr: number;
          commission: number;
        }>;
        hourly_distribution?: Array<{
          hour: string;
          clicks: number;
          conversions: number;
        }>;
        platform_breakdown: Array<{
          platform: string;
          label: string;
          views: number;
          clicks: number;
          ctr: number;
          conversions: number;
          share?: string;
          growth_rate: string;
        }>;
        campaigns?: CampaignRecord[];
        top_products: any[];
        top_performing_hooks: any[];
        generated_at: string;
      }>(`/api/analytics/performance?range=${range}`),
  },

  ai: {
    contentStudio: (payload: {
      product_name: string;
      marketplace: MarketplaceType;
      selling_points: string;
      angle: string;
      angle_label: string;
      hook_seed: string;
      duration_sec: 15 | 30 | 60;
    }) =>
      request<{
        ok: boolean;
        model: string;
        compliance_passed: boolean;
        hook: string;
        scenes: Array<{
          scene: number;
          time: string;
          visual: string;
          audio: string;
          text: string;
        }>;
        captions: {
          tiktok: string;
          reels: string;
          shorts: string;
          facebook: string;
        };
        seo_hashtags: string[];
      }>("/api/ai/content-studio", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
  },

  v2: {
    products: {
      list: () => request<{ ok: boolean; products: ProductItem[] }>("/api/v2/products"),
      create: (payload: Partial<ProductItem>) =>
        request<{ ok: boolean; product: ProductItem }>("/api/v2/products", {
          method: "POST",
          body: JSON.stringify(payload),
        }),
      update: (id: string, payload: Partial<ProductItem>) =>
        request<{ ok: boolean; product: ProductItem }>(`/api/v2/products/${id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        }),
      delete: (id: string) =>
        request<{ ok: boolean; deleted: boolean; id: string }>(`/api/v2/products/${id}`, {
          method: "DELETE",
        }),
    },

    affiliateLinks: {
      list: () => request<{ ok: boolean; links: any[] }>("/api/v2/affiliate-links"),
      create: (payload: {
        product_id?: string;
        product_link: string;
        marketplace: MarketplaceType;
        sub_id: string;
      }) =>
        request<{
          ok: boolean;
          link: {
            id: string;
            short_url: string;
            full_url: string;
            qr_data_url: string;
            sub_id: string;
          };
        }>("/api/v2/affiliate-links", {
          method: "POST",
          body: JSON.stringify(payload),
        }),
    },

    missions: {
      list: () => request<{ ok: boolean; missions: any[] }>("/api/v2/missions"),
      get: (id: string) => request<{ ok: boolean; mission: any; evidence: any[] }>(`/api/v2/missions/${encodeURIComponent(id)}`),
      create: (payload: { campaign_key: string; title: string; platform: string; idempotency_key: string }) =>
        request<{ ok: boolean; mission: any; idempotent_replay?: boolean }>("/api/v2/missions", {
          method: "POST", body: JSON.stringify(payload),
        }),
      addEvidence: (id: string, payload: { kind: string; label: string; source_url?: string | null; notes?: string | null; idempotency_key: string }) =>
        request<{ ok: boolean; evidence: any; idempotent_replay?: boolean }>(`/api/v2/missions/${encodeURIComponent(id)}/evidence`, {
          method: "POST", body: JSON.stringify(payload),
        }),
      transition: (id: string, payload: { status: string; eligibility_status?: string }) =>
        request<{ ok: boolean; mission: any }>(`/api/v2/missions/${encodeURIComponent(id)}/transition`, {
          method: "POST", body: JSON.stringify(payload),
        }),
    },

    campaigns: {
      list: () => request<{ ok: boolean; campaigns: CampaignRecord[] }>("/api/v2/campaigns"),
      create: (payload: Partial<CampaignRecord>) =>
        request<{ ok: boolean; campaign: CampaignRecord }>("/api/v2/campaigns", {
          method: "POST",
          body: JSON.stringify(payload),
        }),
      update: (id: string, payload: Partial<CampaignRecord>) =>
        request<{ ok: boolean; campaign: CampaignRecord }>(`/api/v2/campaigns/${id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        }),
      delete: (id: string) =>
        request<{ ok: boolean; deleted: boolean; id: string }>(`/api/v2/campaigns/${id}`, {
          method: "DELETE",
        }),
    },

    approvalQueue: {
      list: () =>
        request<{ ok: boolean; items: ApprovalQueueItem[]; logs: AuditLogRecord[] }>(
          "/api/v2/approval-queue"
        ),
      create: (payload: Partial<ApprovalQueueItem>) =>
        request<{ ok: boolean; item: ApprovalQueueItem }>("/api/v2/approval-queue", {
          method: "POST",
          body: JSON.stringify(payload),
        }),
      approve: (id: string) =>
        request<{ ok: boolean; item: ApprovalQueueItem; queued_posts: ScheduledPost[] }>(
          `/api/v2/approval-queue/${id}/approve`,
          { method: "POST" }
        ),
      bulkApprove: (ids: string[]) =>
        request<{
          ok: boolean;
          updated_count: number;
          items: ApprovalQueueItem[];
          queued_posts: ScheduledPost[];
        }>("/api/v2/approval-queue/bulk-approve", {
          method: "POST",
          body: JSON.stringify({ ids }),
        }),
      reject: (id: string, reason: string) =>
        request<{ ok: boolean; item: ApprovalQueueItem }>(
          `/api/v2/approval-queue/${id}/reject`,
          {
            method: "POST",
            body: JSON.stringify({ reason }),
          }
        ),
      patch: (id: string, payload: Partial<ApprovalQueueItem>) =>
        request<{ ok: boolean; item: ApprovalQueueItem }>(`/api/v2/approval-queue/${id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        }),
    },

    audit: {
      list: () =>
        request<{ ok: boolean; logs: AuditLogRecord[]; total: number }>("/api/audit"),
    },

    opsStatus: () =>
      request<{
        ok: boolean;
        status: string;
        uptime_seconds: number;
        node_version: string;
        memory_mb: { rss: number; heap_used: number; heap_total: number };
        git: {
          initialized: boolean;
          branch: string;
          commit_hash: string;
          commit_subject: string;
          committed_at: string;
          tracked_files_count: number;
          working_tree_clean: boolean;
        } | null;
        persistence: { configured: boolean; reachable: boolean; hasSnapshot: boolean };
        owner_gate: { enforced: boolean };
        safety_mode: {
          queue_only: boolean;
          auto_publishing_enabled: boolean;
          base44_removed: boolean;
        };
        counts: Record<string, number>;
        recent_logs: AuditLogRecord[];
        checked_at: string;
      }>("/api/ops/status"),
  },
};


