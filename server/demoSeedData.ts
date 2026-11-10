export interface DemoScriptScene {
  scene_number: number;
  duration_seconds: number;
  visual_description: string;
  voiceover_line: string;
  on_screen_text: string;
}

export interface DemoVideoProjectRecord {
  id: string;
  product_link: string;
  marketplace?: "shopee" | "lazada";
  product_name?: string;
  brand?: string;
  price?: string;
  key_benefits?: string[];
  target_audience?: string;
  tone?: string;
  hook?: string;
  voiceover_text?: string;
  video_prompt?: string;
  script_scenes?: DemoScriptScene[];
  caption_tiktok?: string;
  caption_youtube?: string;
  caption_instagram?: string;
  caption_facebook?: string;
  hashtags?: string[];
  video_url?: string;
  channels?: ("tiktok" | "youtube" | "instagram" | "facebook")[];
  auto_post?: boolean;
  status: "analyzing" | "script_ready" | "rendering" | "ready" | "failed";
  error?: string;
  created_date: string;
  updated_date: string;
  created_by_id?: string;
}

export interface DemoScheduledPostRecord {
  id: string;
  project_id: string;
  product_name?: string;
  platform: "tiktok" | "youtube" | "instagram" | "facebook";
  caption?: string;
  video_url?: string;
  scheduled_at?: string;
  status: "queued" | "posted" | "failed" | "needs_connection";
  published_url?: string;
  error?: string;
  attempts?: number;
  created_date: string;
  updated_date: string;
  created_by_id?: string;
}

export interface DemoUserRecord {
  id: string;
  email: string;
  full_name: string;
  role: "admin" | "user";
  created_date: string;
  updated_date: string;
  created_by_id?: string;
}

export interface ResolvedAffiliateBootState {
  videoProjects: DemoVideoProjectRecord[];
  scheduledPosts: DemoScheduledPostRecord[];
  users: DemoUserRecord[];
  deletedVideoProjects: Array<[string, DemoVideoProjectRecord]>;
  deletedScheduledPosts: Array<[string, DemoScheduledPostRecord]>;
  source: "persisted_snapshot" | "clean_database_init" | "clean_local_init";
}

const DEMO_VIDEO_PROJECTS: ReadonlyArray<DemoVideoProjectRecord> = [];
const DEMO_USERS: ReadonlyArray<DemoUserRecord> = [];

export function normalizeUnverifiedScheduledPost(
  post: DemoScheduledPostRecord
): DemoScheduledPostRecord {
  const { published_url: _unverifiedPublishedUrl, ...safePost } = post;
  if (post.status === "posted") {
    return {
      ...safePost,
      status: "needs_connection",
      published_url: undefined,
      error:
        "Legacy publication status is unverified; provider confirmation is required.",
    };
  }
  return { ...safePost, published_url: undefined };
}

export function createDemoSeedState(): {
  videoProjects: DemoVideoProjectRecord[];
  scheduledPosts: DemoScheduledPostRecord[];
  users: DemoUserRecord[];
} {
  return {
    videoProjects: JSON.parse(JSON.stringify(DEMO_VIDEO_PROJECTS)) as DemoVideoProjectRecord[],
    scheduledPosts: [],
    users: JSON.parse(JSON.stringify(DEMO_USERS)) as DemoUserRecord[],
  };
}

export function resolveInitialAffiliateState(params: {
  nodeEnv?: string;
  persistenceConfigured: boolean;
  persistedState: {
    videoProjects?: unknown[];
    scheduledPosts?: unknown[];
    users?: unknown[];
    deletedVideoProjects?: Array<[string, unknown]>;
    deletedScheduledPosts?: Array<[string, unknown]>;
  } | null;
}): ResolvedAffiliateBootState {
  const { nodeEnv = "development", persistenceConfigured, persistedState } = params;

  if (persistenceConfigured) {
    if (persistedState) {
      return {
        videoProjects: Array.isArray(persistedState.videoProjects)
          ? (persistedState.videoProjects as DemoVideoProjectRecord[])
          : [],
        scheduledPosts: Array.isArray(persistedState.scheduledPosts)
          ? (persistedState.scheduledPosts as DemoScheduledPostRecord[]).map(
              normalizeUnverifiedScheduledPost
            )
          : [],
        users: Array.isArray(persistedState.users)
          ? (persistedState.users as DemoUserRecord[])
          : [],
        deletedVideoProjects: (persistedState.deletedVideoProjects || []).map(
          ([id, record]) => [id, record as DemoVideoProjectRecord]
        ),
        deletedScheduledPosts: (persistedState.deletedScheduledPosts || []).map(
          ([id, record]) => [
            id,
            normalizeUnverifiedScheduledPost(record as DemoScheduledPostRecord),
          ]
        ),
        source: "persisted_snapshot",
      };
    }

    // First database-backed boot starts clean; demo seed records are never mixed into customer data.
    return {
      videoProjects: [],
      scheduledPosts: [],
      users: [],
      deletedVideoProjects: [],
      deletedScheduledPosts: [],
      source: "clean_database_init",
    };
  }

  if (nodeEnv === "production") {
    throw new Error(
      "Supabase persistence is required in production. Configure SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
    );
  }

  const demoSeed = createDemoSeedState();
  return {
    ...demoSeed,
    deletedVideoProjects: [],
    deletedScheduledPosts: [],
    source: "clean_local_init",
  };
}
