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
} from "../types";

export async function authenticatedFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const token = await supabaseAuth.getAccessToken();
  if (!token) throw new Error("กรุณาเข้าสู่ระบบก่อนใช้งาน");
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) headers.set("Content-Type", "application/json");
  headers.set("Authorization", "Bearer " + token);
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
      brand_hint?: string;
      price_hint?: string;
      verified_product_facts?: string[];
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
};

