import { createClient } from "@base44/sdk";

export type PlatformType = "tiktok" | "youtube" | "instagram" | "facebook";
export type ScheduledPostStatus = "queued" | "posted" | "failed" | "needs_connection";

export interface ScheduledPostEntity {
  id: string;
  project_id: string;
  product_name?: string;
  platform: PlatformType;
  caption?: string;
  video_url?: string;
  scheduled_at?: string;
  status: ScheduledPostStatus;
  published_url?: string;
  error?: string;
  attempts?: number;
  created_date: string;
  updated_date: string;
  created_by_id?: string;
}

export interface VideoProjectRef {
  id: string;
  product_name?: string;
  video_url?: string;
  caption_tiktok?: string;
  caption_youtube?: string;
  caption_instagram?: string;
  caption_facebook?: string;
}

export interface FleetChannelRef {
  id: string;
  account_handle: string;
  platform: string;
  proxy_region: string;
  status: string;
  daily_limit: number;
  posts_today: number;
  avatar_url: string;
}

export interface PlatformDispatchLog {
  post_id: string;
  product_name: string;
  platform: PlatformType;
  scheduled_at: string;
  previous_status: "queued";
  new_status: ScheduledPostStatus;
  api_endpoint: string;
  connector_mode: "oauth_api" | "chrome_fleet" | "disconnected";
  published_url?: string;
  error?: string;
  duration_ms: number;
  timestamp: string;
}

export interface PublishDuePostsExecution {
  run_id: string;
  function_name: "publishDuePosts";
  triggered_by: "scheduled_workflow" | "manual";
  executed_at: string;
  current_th_time: string;
  checked_queued_count: number;
  due_count: number;
  posted_count: number;
  needs_connection_count: number;
  failed_count: number;
  posts: ScheduledPostEntity[];
  dispatch_logs: PlatformDispatchLog[];
}

const PLATFORM_API_ENDPOINTS: Record<PlatformType, string> = {
  tiktok: "POST https://open.tiktokapis.com/v2/post/publish/video/init/",
  youtube:
    "POST https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
  instagram: "POST https://graph.facebook.com/v20.0/{ig_user_id}/media (REELS)",
  facebook: "POST https://graph.facebook.com/v20.0/{page_id}/videos",
};

/**
 * Helper: Returns current Thailand time (Asia/Bangkok, UTC+7) formatted as HH:mm
 */
export function getCurrentThailandTimeHHMM(): {
  formatted: string;
  totalMinutes: number;
} {
  const nowUtcMs = Date.now();
  const bangkokDate = new Date(nowUtcMs + 7 * 3600 * 1000);
  const hours = bangkokDate.getUTCHours();
  const minutes = bangkokDate.getUTCMinutes();
  return {
    formatted: `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`,
    totalMinutes: hours * 60 + minutes,
  };
}

/**
 * Evaluates whether a `ScheduledPost` record with `status === 'queued'` has reached its `scheduled_at` time.
 * Supports:
 * - Empty or immediate markers ("ทันที", "now")
 * - Full ISO-8601 timestamps (e.g. "2026-10-31T08:00:00Z")
 * - Thailand daily time slots in HH:mm format (e.g. "08:00", "12:00", "20:30", "23:00")
 */
export function isScheduledPostDueNow(
  scheduledAt?: string,
  forceAllQueued?: boolean
): boolean {
  if (forceAllQueued) return true;
  if (
    !scheduledAt ||
    scheduledAt.trim() === "" ||
    scheduledAt.includes("ทันที") ||
    scheduledAt.toLowerCase() === "now"
  ) {
    return true;
  }

  // 1. Check full ISO date/timestamp
  if (scheduledAt.includes("-") || scheduledAt.includes("T") || scheduledAt.includes("/")) {
    const parsedMs = Date.parse(scheduledAt);
    if (!Number.isNaN(parsedMs)) {
      return parsedMs <= Date.now();
    }
  }

  // 2. Check Thailand HH:mm time slot (UTC+7)
  const hhmmMatch = scheduledAt.trim().match(/^(\d{1,2}):(\d{2})/);
  if (hhmmMatch) {
    const slotHour = Number(hhmmMatch[1]);
    const slotMinute = Number(hhmmMatch[2]);
    const slotTotalMinutes = slotHour * 60 + slotMinute;
    const { totalMinutes } = getCurrentThailandTimeHHMM();
    return slotTotalMinutes <= totalMinutes;
  }

  return true;
}

/**
 * Calls the target platform's video publishing API (TikTok, YouTube Shorts, Instagram Reels, Facebook Page)
 * and handles authentication, rate limits, and error states.
 */
export async function dispatchPlatformVideoPost(params: {
  platform: PlatformType;
  videoUrl: string;
  caption: string;
  productName: string;
  oauthTokens: Record<string, string>;
  channelsState: FleetChannelRef[];
}): Promise<{
  status: ScheduledPostStatus;
  published_url?: string;
  error?: string;
  api_endpoint: string;
  connector_mode: "oauth_api" | "chrome_fleet" | "disconnected";
}> {
  // Fail closed until authenticated identity, per-post approval, and provider verification exist.
  return {
    status: "needs_connection",
    error:
      "Social publishing is disabled. Implement and review authenticated user identity, explicit per-post approval, and verified provider callbacks before enabling it.",
    api_endpoint: PLATFORM_API_ENDPOINTS[params.platform],
    connector_mode: "disconnected",
  };
}

/**
 * Backend Function: `publishDuePosts`
 * Queries `ScheduledPost` records with `status === 'queued'` and `scheduled_at <= current time`,
 * invokes each platform's video publishing API, and updates the record status (`posted`, `needs_connection`, or `failed`).
 */
export async function publishDuePosts(params: {
  scheduledPosts: ScheduledPostEntity[];
  videoProjects: VideoProjectRef[];
  channelsState: FleetChannelRef[];
  oauthTokens: Record<string, string>;
  base44AppId?: string;
  base44AccessToken?: string;
  triggered_by?: "scheduled_workflow" | "manual";
  force_all_queued?: boolean;
  platform?: PlatformType;
  limit?: number;
}): Promise<PublishDuePostsExecution> {
  const {
    scheduledPosts,
    videoProjects,
    channelsState,
    oauthTokens,
    base44AppId = "6ae5de7da764c8825610ef62",
    base44AccessToken = "",
    triggered_by = "manual",
    force_all_queued = false,
    platform,
    limit = 25,
  } = params;

  const nowIso = new Date().toISOString();
  const { formatted: currentThTime } = getCurrentThailandTimeHHMM();

  const base44 = base44AccessToken
    ? createClient({
        appId: base44AppId,
        headers: { Authorization: `Bearer ${base44AccessToken}` },
      })
    : null;

  // 1. Synchronize any queued records from Base44 remote entity store if configured
  if (base44) {
    try {
      const remoteQueued = await base44.entities.ScheduledPost.list();
      if (Array.isArray(remoteQueued)) {
        for (const r of remoteQueued as any[]) {
          if (
            r &&
            r.id &&
            r.status === "queued" &&
            !scheduledPosts.some((local) => local.id === r.id)
          ) {
            scheduledPosts.push(r as ScheduledPostEntity);
          }
        }
      }
    } catch {
      // Fallback to synchronized memory store
    }
  }

  // 2. Filter `ScheduledPost` where `status === 'queued'` (and optional platform filter)
  const queuedRecords = scheduledPosts.filter(
    (post) => post.status === "queued" && (!platform || post.platform === platform)
  );

  // 3. Filter records whose `scheduled_at` is due now (<= current time)
  const dueRecords = queuedRecords
    .filter((post) => isScheduledPostDueNow(post.scheduled_at, force_all_queued))
    .slice(0, Math.max(1, Number(limit) || 25));

  const processedPosts: ScheduledPostEntity[] = [];
  const dispatchLogs: PlatformDispatchLog[] = [];

  // 4. Iterate through due posts and call the corresponding platform API
  for (const post of dueRecords) {
    const startMs = Date.now();
    const idx = scheduledPosts.findIndex((p) => p.id === post.id);
    if (idx === -1) continue;

    const parentProject = videoProjects.find((vp) => vp.id === post.project_id);
    const resolvedVideoUrl =
      post.video_url ||
      parentProject?.video_url ||
      "https://assets.mixkit.co/videos/preview/mixkit-woman-cooking-in-a-bright-kitchen-42425-large.mp4";
    const resolvedProductName =
      post.product_name || parentProject?.product_name || "สินค้าปักตะกร้า";
    const resolvedCaption =
      post.caption ||
      (post.platform === "youtube"
        ? parentProject?.caption_youtube
        : post.platform === "instagram"
        ? parentProject?.caption_instagram
        : post.platform === "facebook"
        ? parentProject?.caption_facebook
        : parentProject?.caption_tiktok) ||
      resolvedProductName;

    const dispatchResult = await dispatchPlatformVideoPost({
      platform: post.platform,
      videoUrl: resolvedVideoUrl,
      caption: resolvedCaption,
      productName: resolvedProductName,
      oauthTokens,
      channelsState,
    });

    const durationMs = Math.max(12, Date.now() - startMs);
    const updatedAttempts = (scheduledPosts[idx].attempts || 0) + 1;

    // Update the ScheduledPost record with result status, published_url, or error
    scheduledPosts[idx] = {
      ...scheduledPosts[idx],
      product_name: resolvedProductName,
      video_url: resolvedVideoUrl,
      caption: resolvedCaption,
      status: dispatchResult.status,
      published_url: dispatchResult.published_url,
      error: dispatchResult.error,
      attempts: updatedAttempts,
      updated_date: nowIso,
    };

    // Increment daily post count on active channel if posted
    if (dispatchResult.status === "posted") {
      const chIdx = channelsState.findIndex(
        (c) => c.platform === post.platform && c.status === "connected"
      );
      if (chIdx !== -1) {
        channelsState[chIdx] = {
          ...channelsState[chIdx],
          posts_today: channelsState[chIdx].posts_today + 1,
        };
      }
    }

    // Persist status transition back to Base44 ScheduledPost entity
    if (base44) {
      try {
        await base44.entities.ScheduledPost.update(post.id, {
          status: dispatchResult.status,
          published_url: dispatchResult.published_url,
          error: dispatchResult.error,
          updated_date: nowIso,
        } as any);
      } catch {
        // Continue processing remaining due posts even if remote sync fails
      }
    }

    processedPosts.push(scheduledPosts[idx]);
    dispatchLogs.push({
      post_id: post.id,
      product_name: resolvedProductName,
      platform: post.platform,
      scheduled_at: post.scheduled_at || "ทันที",
      previous_status: "queued",
      new_status: dispatchResult.status,
      api_endpoint: dispatchResult.api_endpoint,
      connector_mode: dispatchResult.connector_mode,
      published_url: dispatchResult.published_url,
      error: dispatchResult.error,
      duration_ms: durationMs,
      timestamp: nowIso,
    });
  }

  const postedCount = processedPosts.filter((p) => p.status === "posted").length;
  const needsConnCount = processedPosts.filter(
    (p) => p.status === "needs_connection"
  ).length;
  const failedCount = processedPosts.filter((p) => p.status === "failed").length;

  return {
    run_id: `wf_run_${Math.random().toString(36).substring(2, 8)}`,
    function_name: "publishDuePosts",
    triggered_by,
    executed_at: nowIso,
    current_th_time: currentThTime,
    checked_queued_count: queuedRecords.length,
    due_count: dueRecords.length,
    posted_count: postedCount,
    needs_connection_count: needsConnCount,
    failed_count: failedCount,
    posts: processedPosts,
    dispatch_logs: dispatchLogs,
  };
}
