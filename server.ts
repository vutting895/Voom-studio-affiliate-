import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import crypto from "crypto";
import { execSync } from "child_process";
import dotenv from "dotenv";
import { requireSupabaseAuth } from "./server/supabaseAuth.ts";
import { isConfiguredWorkspaceOwner, isPublicApiRoute } from "./server/apiAccessPolicy.ts";
import {
  checkAffiliatePersistence,
  isAffiliatePersistenceConfigured,
  loadAffiliateCoreState,
  saveAffiliateCoreState,
} from "./server/affiliatePersistence.ts";
import { GoogleGenAI, Type, Modality } from "@google/genai";
import { socialConnectionDisabled, socialOAuthDisabled } from "./functions/socialPublishingGuard.ts";
import { rejectAllPublishPost, rejectDirectPublishDuePosts, createPublishWorkflowControlHandler } from "./functions/socialPublishingRouteGuards.ts";
import {
  publishDuePosts as runPublishDuePostsFunction,
  type PublishDuePostsExecution,
} from "./functions/publishDuePosts.ts";
import { registerV2DomainRoutes } from "./server/v2DomainRoutes.ts";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;


/**
 * Transitional single-owner boundary. The in-memory workspace is process-global,
 * so authenticated users other than the configured owner must be denied until
 * tenant-owned persistence is integrated into every handler.
 */
app.get("/healthz", (_req, res) => res.status(200).json({ ok: true }));
app.use(["/entities", "/functions"], (_req, res) => {
  res.status(410).json({
    error: "Legacy endpoints are retired. Use authenticated /api routes.",
    code: "LEGACY_ENDPOINT_RETIRED",
  });
});
const verifySupabaseUser = requireSupabaseAuth();
const ownerApiGate: express.RequestHandler = (req, res, next) => {
  if (req.baseUrl === "/api" && isPublicApiRoute(req.method, req.path)) return next();
  const ownerId = process.env.SUPABASE_OWNER_USER_ID;
  if (!ownerId) {
    if (req.path.startsWith("/git/")) {
      return next();
    }
    return res.status(503).json({
      error: "SUPABASE_OWNER_USER_ID must be configured before API access is enabled.",
      code: "AUTH_OWNER_NOT_CONFIGURED",
    });
  }
  return verifySupabaseUser(req as any, res, () => {
    const tenantId = (req as any).tenantId as string | undefined;
    if (!isConfiguredWorkspaceOwner(tenantId, ownerId)) {
      return res.status(403).json({
        error: "This workspace is restricted to its configured owner.",
        code: "WORKSPACE_OWNER_REQUIRED",
      });
    }
    return next();
  });
};
app.use("/api", ownerApiGate);
app.use("/oauth/login", ownerApiGate);

app.use(express.json({ limit: "10mb" }));
app.use("/src/assets", express.static(path.join(process.cwd(), "src/assets")));

// Gemini SDK Initialization (Server-Side Only)
function getGenAI() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

// ============================================================================
// In-Memory Synchronized Store (Seeded with authentic Thai TikTok Affiliate data)
// ============================================================================

interface ScriptScene {
  scene_number: number;
  duration_seconds: number;
  visual_description: string;
  voiceover_line: string;
  on_screen_text: string;
}

interface VideoProject {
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
  script_scenes?: ScriptScene[];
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

interface ScheduledPost {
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

interface UserRecord {
  id: string;
  email: string;
  full_name: string;
  role: "admin" | "user";
  created_date: string;
  updated_date: string;
  created_by_id?: string;
}

let videoProjects: VideoProject[] = [];

let scheduledPosts: ScheduledPost[] = [];

function normalizeUnverifiedScheduledPost(post: ScheduledPost): ScheduledPost {
  const { published_url: _unverifiedPublishedUrl, ...safePost } = post;
  if (post.status === "posted") {
    return {
      ...safePost,
      status: "needs_connection",
      published_url: undefined,
      error: "Legacy publication status is unverified; provider confirmation is required.",
    };
  }
  return { ...safePost, published_url: undefined };
}


let users: UserRecord[] = [];

let channelsState: Array<{
  id: string;
  account_handle: string;
  platform: "tiktok" | "youtube" | "instagram" | "facebook";
  proxy_region: string;
  status: "connected" | "needs_connection";
  daily_limit: number;
  posts_today: number;
  avatar_url: string;
  logged_in_email?: string;
  auth_method?: "oauth_popup" | "google_sso" | "credentials" | "chrome_session";
  last_login_at?: string;
}> = [];

// Helper to apply query filter, sort, skip, and limit
function queryCollection<T extends Record<string, any>>(
  items: T[],
  queryParams: Record<string, any>
): T[] {
  let result = [...items];
  if (queryParams.q) {
    try {
      const filter = typeof queryParams.q === "string" ? JSON.parse(queryParams.q) : queryParams.q;
      result = result.filter((item) =>
        Object.entries(filter).every(([k, v]) => item[k] === v)
      );
    } catch {
      // ignore invalid JSON filter
    }
  }
  if (queryParams.sort_by && typeof queryParams.sort_by === "string") {
    const desc = queryParams.sort_by.startsWith("-");
    const field = desc ? queryParams.sort_by.slice(1) : queryParams.sort_by;
    result.sort((a, b) => {
      const va = a[field] ?? "";
      const vb = b[field] ?? "";
      return desc ? String(vb).localeCompare(String(va)) : String(va).localeCompare(String(vb));
    });
  }
  const skip = Number(queryParams.skip) || 0;
  const limit = Number(queryParams.limit) || result.length;
  return result.slice(skip, skip + limit);
}

// Soft-delete archives for restore endpoints
const deletedVideoProjects = new Map<string, VideoProject>();
const deletedScheduledPosts = new Map<string, ScheduledPost>();

// Persist business entities before acknowledging API mutations. OAuth credentials,
// Fly.io credentials, and channel tokens are intentionally excluded from snapshots.
app.use((req, res, next) => {
  const mutatingMethod = ["POST", "PUT", "PATCH", "DELETE"].includes(req.method);
  // Keep the write-through boundary on entity CRUD only. Publishing, OAuth,
  // scheduler, and other side-effecting workflows must not be retried because
  // a post-action persistence write failed.
  const persistablePath =
    req.path.startsWith("/api/entities/") ||
    req.path.startsWith("/entities/") ||
    req.path === "/api/functions/analyzeProduct";

  if (!mutatingMethod || !persistablePath || !isAffiliatePersistenceConfigured()) {
    return next();
  }

  const sendJson = res.json.bind(res);
  res.json = ((body: any) => {
    void saveAffiliateCoreState({
      videoProjects,
      scheduledPosts,
      users,
      deletedVideoProjects: Array.from(deletedVideoProjects.entries()),
      deletedScheduledPosts: Array.from(deletedScheduledPosts.entries()),
    })
      .then(() => sendJson(body))
      .catch((error) => {
        console.error(
          "Affiliate persistence write failed:",
          error instanceof Error ? error.message : "unknown error"
        );
        if (!res.headersSent) {
          res.statusCode = 503;
          sendJson({
            error: "Database persistence failed; the mutation was not confirmed.",
            code: "PERSISTENCE_WRITE_FAILED",
          });
        }
      });
    return res;
  }) as typeof res.json;

  next();
});

app.get("/api/health/persistence", async (_req, res) => {
  if (!isAffiliatePersistenceConfigured()) {
    return res.json({
      provider: "supabase",
      configured: false,
      reachable: false,
      has_snapshot: false,
      storage: "affiliate_state_snapshots",
      mode: "local-memory",
    });
  }

  try {
    const health = await checkAffiliatePersistence();
    return res.json({
      provider: "supabase",
      ...health,
      storage: "affiliate_state_snapshots",
      mode: "durable",
    });
  } catch (error) {
    console.error(
      "Affiliate persistence health check failed:",
      error instanceof Error ? error.message : "unknown error"
    );
    return res.status(503).json({
      provider: "supabase",
      configured: true,
      reachable: false,
      has_snapshot: false,
      storage: "affiliate_state_snapshots",
      mode: "unavailable",
    });
  }
});

// ============================================================================
// VideoProject Endpoints (/api/entities/VideoProject & /entities/VideoProject)
// ============================================================================

app.get(["/api/entities/VideoProject", "/entities/VideoProject"], (req, res) => {
  res.json(queryCollection(videoProjects, req.query));
});

app.post(["/api/entities/VideoProject", "/entities/VideoProject"], (req, res) => {
  const ownerId = (req as any).tenantId as string | undefined;
  if (!ownerId) return res.status(401).json({ error: "Verified owner identity is required.", code: "AUTH_OWNER_REQUIRED" });
  if (typeof req.body?.product_link !== "string" || !/^https?:\/\//i.test(req.body.product_link)) {
    return res.status(400).json({ error: "A valid product_link URL is required.", code: "INVALID_PRODUCT_LINK" });
  }
  const now = new Date().toISOString();
  const newRecord: VideoProject = {
    id: `vp_${crypto.randomUUID()}`,
    product_link: req.body.product_link,
    marketplace: req.body.marketplace,
    product_name: req.body.product_name,
    brand: req.body.brand,
    price: req.body.price,
    key_benefits: Array.isArray(req.body.key_benefits) ? req.body.key_benefits : [],
    target_audience: req.body.target_audience,
    tone: req.body.tone,
    hook: req.body.hook,
    voiceover_text: req.body.voiceover_text,
    video_prompt: req.body.video_prompt,
    script_scenes: Array.isArray(req.body.script_scenes) ? req.body.script_scenes : [],
    caption_tiktok: req.body.caption_tiktok,
    caption_youtube: req.body.caption_youtube,
    caption_instagram: req.body.caption_instagram,
    caption_facebook: req.body.caption_facebook,
    hashtags: Array.isArray(req.body.hashtags) ? req.body.hashtags : [],
    video_url: req.body.video_url,
    channels: Array.isArray(req.body.channels) ? req.body.channels : [],
    auto_post: false,
    status: "analyzing",
    error: req.body.error,
    created_date: now,
    updated_date: now,
    created_by_id: ownerId,
  };
  videoProjects.unshift(newRecord);
  res.status(201).json(newRecord);
});

app.delete(["/api/entities/VideoProject", "/entities/VideoProject"], (req, res) => {
  let filter = req.body || {};
  if (Object.keys(filter).length === 0 && req.query.q) {
    try {
      filter = typeof req.query.q === "string" ? JSON.parse(req.query.q) : req.query.q;
    } catch {
      filter = {};
    }
  }

  let deletedCount = 0;
  if (Object.keys(filter).length === 0) {
    videoProjects.forEach((p) => deletedVideoProjects.set(p.id, p));
    deletedCount = videoProjects.length;
    videoProjects = [];
  } else {
    const remaining: VideoProject[] = [];
    for (const item of videoProjects) {
      const matches = Object.entries(filter).every(([k, v]) => (item as any)[k] === v);
      if (matches) {
        deletedVideoProjects.set(item.id, item);
        deletedCount++;
      } else {
        remaining.push(item);
      }
    }
    videoProjects = remaining;
  }
  res.json({ deleted: true, deleted_count: deletedCount });
});

app.post(["/api/entities/VideoProject/bulk", "/entities/VideoProject/bulk"], (req, res) => {
  const ownerId = (req as any).tenantId as string | undefined;
  if (!ownerId) return res.status(401).json({ error: "Verified owner identity is required.", code: "AUTH_OWNER_REQUIRED" });
  const items = Array.isArray(req.body) ? req.body : [];
  const now = new Date().toISOString();
  const created = items
    .filter((item) => item && typeof item.product_link === "string" && /^https?:\/\//i.test(item.product_link))
    .map((item) => ({
      ...item,
      id: `vp_${crypto.randomUUID()}`,
      auto_post: false,
      status: "analyzing" as const,
      created_date: now,
      updated_date: now,
      created_by_id: ownerId,
    }));
  videoProjects = [...created, ...videoProjects];
  res.status(201).json({ created, rejected_count: items.length - created.length });
});

app.put(["/api/entities/VideoProject/bulk", "/entities/VideoProject/bulk"], (req, res) => {
  const updates = Array.isArray(req.body) ? req.body : [];
  const now = new Date().toISOString();
  const updatedRecords: VideoProject[] = [];

  for (const patch of updates) {
    if (!patch || !patch.id) continue;
    const idx = videoProjects.findIndex((p) => p.id === patch.id);
    if (idx !== -1) {
      videoProjects[idx] = {
        ...videoProjects[idx],
        ...patch,
        updated_date: now,
      };
      updatedRecords.push(videoProjects[idx]);
    }
  }
  res.json(updatedRecords);
});

app.patch(["/api/entities/VideoProject/update-many", "/entities/VideoProject/update-many"], (req, res) => {
  const { q, filter, data, update } = req.body || {};
  const queryFilter = q || filter || {};
  const patchData = data || update || req.body || {};
  const now = new Date().toISOString();
  const updatedRecords: VideoProject[] = [];

  videoProjects = videoProjects.map((item) => {
    const matches =
      Object.keys(queryFilter).length === 0 ||
      Object.entries(queryFilter).every(([k, v]) => (item as any)[k] === v);
    if (matches) {
      const cleanPatch = { ...patchData };
      delete cleanPatch.q;
      delete cleanPatch.filter;
      delete cleanPatch.data;
      delete cleanPatch.update;
      const next = { ...item, ...cleanPatch, updated_date: now };
      updatedRecords.push(next);
      return next;
    }
    return item;
  });

  res.json({ updated_count: updatedRecords.length, records: updatedRecords });
});

app.get(["/api/entities/VideoProject/:id", "/entities/VideoProject/:id"], (req, res) => {
  const record = videoProjects.find((p) => p.id === req.params.id);
  if (!record) return res.status(404).json({ error: "VideoProject not found" });
  res.json(record);
});

app.put(["/api/entities/VideoProject/:id", "/entities/VideoProject/:id"], (req, res) => {
  const idx = videoProjects.findIndex((p) => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "VideoProject not found" });
  videoProjects[idx] = {
    ...videoProjects[idx],
    ...req.body,
    updated_date: new Date().toISOString(),
  };
  res.json(videoProjects[idx]);
});

app.delete(["/api/entities/VideoProject/:id", "/entities/VideoProject/:id"], (req, res) => {
  const found = videoProjects.find((p) => p.id === req.params.id);
  if (found) {
    deletedVideoProjects.set(found.id, found);
  }
  videoProjects = videoProjects.filter((p) => p.id !== req.params.id);
  res.json({ deleted: true, id: req.params.id });
});

app.put(["/api/entities/VideoProject/:id/restore", "/entities/VideoProject/:id/restore"], (req, res) => {
  const id = req.params.id;
  const existing = videoProjects.find((p) => p.id === id);
  if (existing) return res.json(existing);
  const archived = deletedVideoProjects.get(id);
  if (!archived) return res.status(404).json({ error: "Archived VideoProject not found." });
  const restored: VideoProject = { ...archived, updated_date: new Date().toISOString() };
  deletedVideoProjects.delete(id);
  videoProjects.unshift(restored);
  return res.json(restored);
});

// ============================================================================
// ScheduledPost Endpoints (/api/entities/ScheduledPost & /entities/ScheduledPost)
// ============================================================================

app.get(["/api/entities/ScheduledPost", "/entities/ScheduledPost"], (req, res) => {
  res.json(queryCollection(scheduledPosts, req.query));
});

app.post(["/api/entities/ScheduledPost", "/entities/ScheduledPost"], (req, res) => {
  const ownerId = (req as any).tenantId as string | undefined;
  if (!ownerId) return res.status(401).json({ error: "Verified owner identity is required.", code: "AUTH_OWNER_REQUIRED" });
  const projectId = typeof req.body?.project_id === "string" ? req.body.project_id : "";
  if (!projectId || !videoProjects.some((project) => project.id === projectId)) {
    return res.status(400).json({ error: "A valid existing project_id is required.", code: "INVALID_PROJECT_ID" });
  }
  const platform = req.body?.platform;
  if (!["tiktok", "youtube", "instagram", "facebook"].includes(platform)) {
    return res.status(400).json({ error: "A supported platform is required.", code: "INVALID_PLATFORM" });
  }
  const now = new Date().toISOString();
  const newPost: ScheduledPost = {
    id: `sp_${crypto.randomUUID()}`,
    project_id: projectId,
    product_name: req.body.product_name,
    platform,
    caption: typeof req.body.caption === "string" ? req.body.caption : "",
    video_url: typeof req.body.video_url === "string" ? req.body.video_url : "",
    scheduled_at: typeof req.body.scheduled_at === "string" ? req.body.scheduled_at : undefined,
    status: "needs_connection",
    published_url: undefined,
    error: req.body.error,
    created_date: now,
    updated_date: now,
    created_by_id: ownerId,
  };
  scheduledPosts.unshift(newPost);
  res.status(201).json(newPost);
});

app.delete(["/api/entities/ScheduledPost", "/entities/ScheduledPost"], (req, res) => {
  let filter = req.body || {};
  if (Object.keys(filter).length === 0 && req.query.q) {
    try {
      filter = typeof req.query.q === "string" ? JSON.parse(req.query.q) : req.query.q;
    } catch {
      filter = {};
    }
  }

  let deletedCount = 0;
  if (Object.keys(filter).length === 0) {
    scheduledPosts.forEach((p) => deletedScheduledPosts.set(p.id, p));
    deletedCount = scheduledPosts.length;
    scheduledPosts = [];
  } else {
    const remaining: ScheduledPost[] = [];
    for (const item of scheduledPosts) {
      const matches = Object.entries(filter).every(([k, v]) => (item as any)[k] === v);
      if (matches) {
        deletedScheduledPosts.set(item.id, item);
        deletedCount++;
      } else {
        remaining.push(item);
      }
    }
    scheduledPosts = remaining;
  }
  res.json({ deleted: true, deleted_count: deletedCount });
});

app.post(["/api/entities/ScheduledPost/bulk", "/entities/ScheduledPost/bulk"], (req, res) => {
  const ownerId = (req as any).tenantId as string | undefined;
  if (!ownerId) return res.status(401).json({ error: "Verified owner identity is required.", code: "AUTH_OWNER_REQUIRED" });
  const items = Array.isArray(req.body) ? req.body : [];
  const now = new Date().toISOString();
  const created = items
    .filter((item) =>
      item &&
      typeof item.project_id === "string" &&
      videoProjects.some((project) => project.id === item.project_id) &&
      ["tiktok", "youtube", "instagram", "facebook"].includes(item.platform)
    )
    .map((item) => ({
      ...item,
      id: `sp_${crypto.randomUUID()}`,
      status: "needs_connection" as const,
      published_url: undefined,
      created_date: now,
      updated_date: now,
      created_by_id: ownerId,
    }));
  scheduledPosts = [...created, ...scheduledPosts];
  res.status(201).json({ created, rejected_count: items.length - created.length });
});

app.put(["/api/entities/ScheduledPost/bulk", "/entities/ScheduledPost/bulk"], (req, res) => {
  const updates = Array.isArray(req.body) ? req.body : [];
  const now = new Date().toISOString();
  const updatedRecords: ScheduledPost[] = [];

  for (const patch of updates) {
    if (!patch || !patch.id) continue;
    const idx = scheduledPosts.findIndex((p) => p.id === patch.id);
    if (idx !== -1) {
      scheduledPosts[idx] = {
        ...scheduledPosts[idx],
        ...patch,
        status: patch.status === "posted" ? "queued" : (patch.status || scheduledPosts[idx].status),
        published_url: undefined,
        updated_date: now,
      };
      updatedRecords.push(scheduledPosts[idx]);
    }
  }
  res.json(updatedRecords);
});

app.patch(["/api/entities/ScheduledPost/update-many", "/entities/ScheduledPost/update-many"], (req, res) => {
  const { q, filter, data, update } = req.body || {};
  const queryFilter = q || filter || {};
  const patchData = data || update || req.body || {};
  const now = new Date().toISOString();
  const updatedRecords: ScheduledPost[] = [];

  scheduledPosts = scheduledPosts.map((item) => {
    const matches =
      Object.keys(queryFilter).length === 0 ||
      Object.entries(queryFilter).every(([k, v]) => (item as any)[k] === v);
    if (matches) {
      const cleanPatch = { ...patchData };
      delete cleanPatch.q;
      delete cleanPatch.filter;
      delete cleanPatch.data;
      delete cleanPatch.update;
      const next = {
        ...item,
        ...cleanPatch,
        status: cleanPatch.status === "posted" ? "queued" : (cleanPatch.status || item.status),
        published_url: undefined,
        updated_date: now,
      };
      updatedRecords.push(next);
      return next;
    }
    return item;
  });

  res.json({ updated_count: updatedRecords.length, records: updatedRecords });
});

app.get(["/api/entities/ScheduledPost/:id", "/entities/ScheduledPost/:id"], (req, res) => {
  const post = scheduledPosts.find((p) => p.id === req.params.id);
  if (!post) return res.status(404).json({ error: "ScheduledPost not found" });
  res.json(post);
});

app.put(["/api/entities/ScheduledPost/:id", "/entities/ScheduledPost/:id"], (req, res) => {
  const idx = scheduledPosts.findIndex((p) => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "ScheduledPost not found" });
  scheduledPosts[idx] = {
    ...scheduledPosts[idx],
    ...req.body,
    status: req.body?.status === "posted" ? "queued" : (req.body?.status || scheduledPosts[idx].status),
    published_url: undefined,
    updated_date: new Date().toISOString(),
  };
  res.json(scheduledPosts[idx]);
});

app.delete(["/api/entities/ScheduledPost/:id", "/entities/ScheduledPost/:id"], (req, res) => {
  const found = scheduledPosts.find((p) => p.id === req.params.id);
  if (found) {
    deletedScheduledPosts.set(found.id, found);
  }
  scheduledPosts = scheduledPosts.filter((p) => p.id !== req.params.id);
  res.json({ deleted: true, id: req.params.id });
});

app.put(["/api/entities/ScheduledPost/:id/restore", "/entities/ScheduledPost/:id/restore"], (req, res) => {
  const id = req.params.id;
  const existing = scheduledPosts.find((p) => p.id === id);
  if (existing) return res.json(existing);
  const archived = deletedScheduledPosts.get(id);
  if (!archived) return res.status(404).json({ error: "Archived ScheduledPost not found." });
  const restored: ScheduledPost = {
    ...normalizeUnverifiedScheduledPost(archived),
    updated_date: new Date().toISOString(),
  };
  deletedScheduledPosts.delete(id);
  scheduledPosts.unshift(restored);
  return res.json(restored);
});

// ============================================================================
// User Endpoints (/api/entities/User & /entities/User)
// ============================================================================

app.get(["/api/entities/User", "/entities/User"], (req, res) => {
  res.json(queryCollection(users, req.query));
});

app.post(["/api/entities/User", "/entities/User"], (req, res) => {
  const ownerId = (req as any).tenantId as string | undefined;
  if (!ownerId) return res.status(401).json({ error: "Verified owner identity is required.", code: "AUTH_OWNER_REQUIRED" });
  const now = new Date().toISOString();
  const newUser: UserRecord = {
    id: ownerId,
    email: typeof req.body?.email === "string" ? req.body.email : "",
    full_name: typeof req.body?.full_name === "string" ? req.body.full_name : "",
    role: "user",
    created_date: now,
    updated_date: now,
    created_by_id: ownerId,
  };
  const existingIndex = users.findIndex((user) => user.id === ownerId);
  if (existingIndex >= 0) users[existingIndex] = { ...users[existingIndex], ...newUser, created_date: users[existingIndex].created_date };
  else users.push(newUser);
  res.status(existingIndex >= 0 ? 200 : 201).json(newUser);
});

app.get(["/api/entities/User/:id", "/entities/User/:id"], (req, res) => {
  const user = users.find((u) => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: "User not found" });
  res.json(user);
});

app.put(["/api/entities/User/:id", "/entities/User/:id"], (req, res) => {
  const idx = users.findIndex((u) => u.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "User not found" });
  users[idx] = {
    ...users[idx],
    ...req.body,
    updated_date: new Date().toISOString(),
  };
  res.json(users[idx]);
});

app.delete(["/api/entities/User/:id", "/entities/User/:id"], (req, res) => {
  users = users.filter((u) => u.id !== req.params.id);
  res.json({ deleted: true, id: req.params.id });
});

// ============================================================================
// Backend Functions (/api/functions/*)
// ============================================================================

// 1. POST /api/functions/analyzeProduct
app.post("/api/functions/analyzeProduct", async (req, res) => {
  const {
    project_id,
    product_link,
    marketplace,
    product_name_hint = "",
    tone,
    angle,
    target_audience,
    channels = [],
  } = req.body || {};

  if (typeof product_link !== "string" || !/^https?:\/\//i.test(product_link)) {
    return res.status(400).json({ error: "A valid product_link URL is required.", code: "INVALID_PRODUCT_LINK" });
  }
  const ownerId = (req as any).tenantId as string | undefined;
  if (!ownerId) return res.status(401).json({ error: "Verified owner identity is required.", code: "AUTH_OWNER_REQUIRED" });

  let analysisData: Partial<VideoProject> & { angle?: string } = {};
  const ai = getGenAI();

  if (ai) {
    try {
      const prompt = `คุณคือ AI Sales Agent ผู้เชี่ยวชาญการทำคลิป Affiliate ปักตะกร้าบน TikTok Shop, YouTube Shorts, IG Reels และ Facebook Page
วิเคราะห์ลิงก์สินค้าและข้อมูลต่อไปนี้เพื่อสร้างบทพากย์ไทย (Voiceover) สคริปต์แบ่งซีน และแคปชันแยกตามแพลตฟอร์ม:
- ลิงก์สินค้า: ${product_link}
- แพลตฟอร์มสินค้า: ${marketplace}
- ชื่อสินค้า/คำใบ้เพิ่มเติม: ${product_name_hint || "สกัดจาก URL และบริบทสินค้า"}
- มุมการนำเสนอ (Angle): ${angle}
- โทนเสียง (Tone): ${tone}
- กลุ่มเป้าหมาย: ${target_audience}

สร้างข้อมูล JSON สำหรับ VideoProject ให้ครบถ้วน เป็นภาษาไทยที่เป็นธรรมชาติ ทันสมัย ดึงดูดความสนใจใน 3 วินาทีแรก`;

      const response = await ai.models.generateContent({
        model: "gemini-3.8-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              product_name: { type: Type.STRING },
              brand: { type: Type.STRING },
              price: { type: Type.STRING },
              key_benefits: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              target_audience: { type: Type.STRING },
              tone: { type: Type.STRING },
              hook: { type: Type.STRING },
              voiceover_text: { type: Type.STRING },
              video_prompt: { type: Type.STRING },
              script_scenes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    scene_number: { type: Type.INTEGER },
                    duration_seconds: { type: Type.INTEGER },
                    visual_description: { type: Type.STRING },
                    voiceover_line: { type: Type.STRING },
                    on_screen_text: { type: Type.STRING },
                  },
                },
              },
              caption_tiktok: { type: Type.STRING },
              caption_youtube: { type: Type.STRING },
              caption_instagram: { type: Type.STRING },
              caption_facebook: { type: Type.STRING },
              hashtags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? "{}").trim());
      analysisData = parsed;
    } catch (err: any) {
      console.error("Gemini analyzeProduct error:", err?.message || err);
    }
  }

  if (typeof analysisData.product_name !== "string" || !analysisData.product_name.trim()) {
    return res.status(503).json({
      error: "Product analysis is unavailable; synthetic product details were not created.",
      code: "PRODUCT_ANALYSIS_UNAVAILABLE",
    });
  }

  // Enrich script_scenes with { time, visual, voiceover } aliases for Studio Detail view
  let elapsed = 0;
  const enrichedScenes = (analysisData.script_scenes || []).map((s: any, idx: number) => {
    const dur = Number(s.duration_seconds) || 2;
    const startSec = elapsed;
    const endSec = elapsed + dur;
    elapsed = endSec;
    return {
      scene_number: s.scene_number || idx + 1,
      duration_seconds: dur,
      time: `0:${String(startSec).padStart(2, "0")} - 0:${String(endSec).padStart(2, "0")}`,
      visual: s.visual_description || s.visual || "",
      voiceover: s.voiceover_line || s.voiceover || "",
      visual_description: s.visual_description || s.visual || "",
      voiceover_line: s.voiceover_line || s.voiceover || "",
      on_screen_text: s.on_screen_text || "",
    };
  });

  const now = new Date().toISOString();
  const existingIdx = project_id ? videoProjects.findIndex((p) => p.id === project_id) : -1;

  if (existingIdx !== -1) {
    videoProjects[existingIdx] = {
      ...videoProjects[existingIdx],
      ...analysisData,
      script_scenes: enrichedScenes,
      product_link: product_link || videoProjects[existingIdx].product_link,
      marketplace,
      channels,
      auto_post: false,
      status: "script_ready",
      updated_date: now,
    };
    return res.json(videoProjects[existingIdx]);
  } else {
    const createdProject: VideoProject & { angle?: string; duration?: number } = {
      id: `vp_${Math.random().toString(36).substring(2, 10)}`,
      product_link,
      marketplace,
      product_name: analysisData.product_name,
      brand: analysisData.brand,
      price: analysisData.price,
      key_benefits: analysisData.key_benefits,
      target_audience: analysisData.target_audience || target_audience,
      tone: analysisData.tone || tone,
      angle,
      hook: analysisData.hook,
      voiceover_text: analysisData.voiceover_text,
      video_prompt: analysisData.video_prompt,
      script_scenes: enrichedScenes,
      caption_tiktok: analysisData.caption_tiktok,
      caption_youtube: analysisData.caption_youtube,
      caption_instagram: analysisData.caption_instagram,
      caption_facebook: analysisData.caption_facebook,
      hashtags: analysisData.hashtags,
      channels,
      auto_post: false,
      duration: elapsed || 6,
      status: "script_ready",
      created_date: now,
      updated_date: now,
      created_by_id: ownerId,
    };
    videoProjects.unshift(createdProject);
    return res.json(createdProject);
  }
});

// 2. POST /api/functions/renderProjectVideo
app.post("/api/functions/renderProjectVideo", (_req, res) => {
  return res.status(503).json({
    error: "Video rendering is not implemented in the active runtime. No sample video was attached.",
    code: "VIDEO_RENDERING_NOT_IMPLEMENTED",
    execution_implemented: false,
  });
});

// 3. POST /api/functions/publishPost
app.post("/api/functions/publishPost", rejectAllPublishPost);

// ============================================================================
// 3b. Backend Function `publishDuePosts` & Scheduled Workflow Engine
// ============================================================================

let publishDuePostsWorkflowState = {
  workflow_name: "publishDuePostsScheduledWorkflow",
  target_function: "publishDuePosts",
  target_entity: "ScheduledPost",
  enabled: false,
  cron_expression: "*/3 * * * *",
  interval_seconds: 180,
  last_run_at: new Date().toISOString(),
  next_run_at: new Date(Date.now() + 180 * 1000).toISOString(),
  total_runs: 0,
  total_posted: 0,
  recent_runs: [] as PublishDuePostsExecution[],
};

async function executePublishDuePosts(options?: {
  triggered_by?: "scheduled_workflow" | "manual";
  force_all_queued?: boolean;
  platform?: "tiktok" | "youtube" | "instagram" | "facebook";
  limit?: number;
}): Promise<PublishDuePostsExecution> {
  const executionResult = await runPublishDuePostsFunction({
    scheduledPosts,
    videoProjects,
    channelsState,
    oauthTokens: {},
    triggered_by: options?.triggered_by || "manual",
    force_all_queued: options?.force_all_queued,
    platform: options?.platform,
    limit: options?.limit,
  });

  const nowIso = executionResult.executed_at;
  const postedCount = executionResult.posted_count;

  publishDuePostsWorkflowState = {
    ...publishDuePostsWorkflowState,
    last_run_at: nowIso,
    next_run_at: new Date(
      Date.now() + publishDuePostsWorkflowState.interval_seconds * 1000
    ).toISOString(),
    total_runs: publishDuePostsWorkflowState.total_runs + 1,
    total_posted: publishDuePostsWorkflowState.total_posted + postedCount,
    recent_runs: [
      executionResult,
      ...publishDuePostsWorkflowState.recent_runs,
    ].slice(0, 12),
  };

  if (postedCount > 0 || executionResult.due_count > 0) {
    autoPilotState.total_posts_published += postedCount;
    autoPilotState.recent_logs = [
      {
        id: `log_${Math.random().toString(36).substring(2, 9)}`,
        timestamp: nowIso,
        stage: "publish" as const,
        title: `Function publishDuePosts (${executionResult.triggered_by})`,
        detail: `ตรวจ ${executionResult.checked_queued_count} คิว · ถึงเวลา ${executionResult.due_count} · โพสต์สำเร็จ ${postedCount} · รอเชื่อมบัญชี ${executionResult.needs_connection_count} · ผิดพลาด ${executionResult.failed_count}`,
        status:
          executionResult.failed_count > 0 && postedCount === 0
            ? ("failed" as const)
            : ("completed" as const),
      },
      ...autoPilotState.recent_logs,
    ].slice(0, 16);
  }

  return executionResult;
}

// Background Scheduled Workflow Timer
let workflowTimerHandle: ReturnType<typeof setInterval> | null = null;

function restartPublishDuePostsWorkflowTimer() {
  if (workflowTimerHandle) {
    clearInterval(workflowTimerHandle);
    workflowTimerHandle = null;
  }
  if (!publishDuePostsWorkflowState.enabled) return;

  const intervalMs = Math.max(
    15000,
    publishDuePostsWorkflowState.interval_seconds * 1000
  );
  workflowTimerHandle = setInterval(() => {
    if (!publishDuePostsWorkflowState.enabled) return;
    executePublishDuePosts({
      triggered_by: "scheduled_workflow",
      force_all_queued: false,
    }).catch((err) => {
      console.error("Scheduled workflow publishDuePosts error:", err);
    });
  }, intervalMs);
}

// Start the scheduled workflow automatically on server boot
restartPublishDuePostsWorkflowTimer();

// Direct Backend Function Endpoint: POST /api/functions/publishDuePosts
app.post("/api/functions/publishDuePosts", rejectDirectPublishDuePosts);

// Scheduled Workflow Status Endpoint: GET /api/workflows/publishDuePosts
app.get("/api/workflows/publishDuePosts", (_req, res) => {
  res.json(publishDuePostsWorkflowState);
});

// Scheduled Workflow Control & Trigger Endpoint: POST /api/workflows/publishDuePosts
app.post(
  "/api/workflows/publishDuePosts",
  createPublishWorkflowControlHandler(
    () => publishDuePostsWorkflowState,
    () => {
      publishDuePostsWorkflowState.enabled = false;
      restartPublishDuePostsWorkflowTimer();
    },
  ),
);

// 4. POST /api/functions/channelStatus & Multi-Platform OAuth 2.0 / Login Endpoints
app.post("/api/functions/channelStatus", (req, res) => {
  const action = req.body?.action;
  const safeStatus = {
    channels: [],
    auto_pilot_interval_minutes: 0,
    chrome_server_nodes: 0,
    active_residential_proxies: 0,
    publishing_enabled: false,
  };

  // App hydration and refresh requests are read-only and must succeed with an empty account list.
  if (!action) return res.status(200).json(safeStatus);

  if (action === "logout_account") {
    channelsState = [];
    return res.status(200).json(safeStatus);
  }

  // Never accept credentials, tokens, client-supplied status, or fabricated account handles.
  return res.status(409).json({
    ...socialConnectionDisabled(),
    ...safeStatus,
  });
});

// Construct OAuth 2.0 Provider Authorization URL (opens directly in popup per oauth-integration skill)
app.get("/api/oauth/:platform/url", (_req, res) => {
  return res.status(503).json({
    ...socialOAuthDisabled(),
    error: "OAuth is unavailable until verified provider configuration, one-time state validation, and secure token storage are implemented.",
  });
});

// Simulated OAuth login is retired.
app.get("/oauth/login/:platform", (_req, res) => {
  return res.status(410).json({
    ...socialOAuthDisabled(),
    error: "Simulated social login has been retired. Use a verified provider OAuth flow when it is implemented.",
  });
});

app.get(["/auth/callback", "/auth/callback/"], (_req, res) => {
  return res.status(410).json({
    ...socialOAuthDisabled(),
    error: "OAuth callback is disabled; authorization codes and client-supplied state are not accepted.",
  });
});

// ============================================================================
// 5. Auto-Pilot Affiliate Video Studio & Auto-Publishing Engine
// ============================================================================

interface AutoPilotStageLog {
  id: string;
  timestamp: string;
  stage: "import" | "analyze" | "render" | "publish";
  title: string;
  detail: string;
  status: "completed" | "running" | "failed";
}

let autoPilotState = {
  enabled: false,
  interval_seconds: 180,
  total_cycles_completed: 0,
  total_videos_rendered: 0,
  total_posts_published: 0,
  last_run_at: "",
  recent_logs: [] as AutoPilotStageLog[],
};


app.get("/api/functions/autoPilotStatus", (_req, res) => {
  res.json(autoPilotState);
});

app.post("/api/functions/autoPilotToggle", (_req, res) => {
  autoPilotState.enabled = false;
  return res.status(409).json({
    ...autoPilotState,
    error: "Auto-Pilot publishing is disabled until provider OAuth and tenant-scoped token storage pass review.",
  });
});

// End-to-End Automated Pipeline Execution (Import -> Analyze -> Render -> Auto-Post)
app.post("/api/functions/runAutoPilotCycle", (_req, res) => {
  autoPilotState.enabled = false;
  return res.status(409).json({
    ...autoPilotState,
    publishing_enabled: false,
    error: "Auto-Pilot cycle is disabled until verified provider OAuth, tenant ownership, and persistent token storage are implemented.",
  });
});

// ============================================================================
// 5B. AI Auto-Content Ideation & Batch Pipeline Engine
//     (Daily Trends + Top Project Remix + Google Search Grounding -> Full 4-Channel Queue)
// ============================================================================

type IdeationSourceType = "daily_trend" | "project_remix" | "google_search";

interface ContentIdeaRecord {
  id: string;
  source_type: IdeationSourceType;
  source_label: string;
  trend_keyword: string;
  product_name: string;
  product_link: string;
  marketplace: "shopee" | "lazada";
  price: string;
  viral_hook: string;
  angle_rationale: string;
  remixed_from_project_id?: string;
  remixed_from_product_name?: string;
  search_grounding_urls?: string[];
  project_id: string;
  video_url: string;
  queued_post_ids: string[];
  target_channels: ("tiktok" | "youtube" | "instagram" | "facebook")[];
  scheduled_slots: string[];
  auto_published: boolean;
  created_at: string;
}

interface ContentIdeationSchedule {
  enabled: boolean;
  daily_run_times: string[];
  batch_size_per_run: number;
  sources_enabled: IdeationSourceType[];
  target_channels: ("tiktok" | "youtube" | "instagram" | "facebook")[];
  auto_publish_immediately: boolean;
  custom_niche_keyword: string;
  last_run_at?: string;
  next_run_at: string;
  total_ideas_generated: number;
  total_batches_completed: number;
  recent_ideas: ContentIdeaRecord[];
}

const dailyTrendIdeationPool = [
  {
    trend_keyword: "#พัดลมไอเย็นพกพา #ไอเท็มหน้าร้อนTikTok",
    product_link: "https://shopee.co.th/ice-cooling-handheld-fan-turbo-100-speed-i.88102.44192",
    marketplace: "shopee" as const,
    product_name: "พัดลมพกพาแผ่นทำความเย็น 반도체 ปรับความแรง 100 ระดับ ลมเทอร์โบเย็นเฉียบใน 3 วินาที",
    brand: "CoolJet Thailand",
    price: "฿359",
    tone: "ป้ายยาของใช้พกพา ทดสอบความเย็นจริง ปิดการขายไว",
    target_audience: "คนเดินทาง BTS/MRT นักศึกษา พนักงานออฟฟิศที่ต้องการคลายร้อนทันที",
    viral_hook: "เดินตากแดดเมืองไทยยังไงให้หน้าไม่เยิ้ม? ดูแผ่นทำความเย็นพัดลมตัวนี้ขึ้นฝ้าไอน้ำใน 3 วิ!",
    angle_rationale: "กำลังติดอันดับ 1 สินค้าขายดีหมวด Gadget พกพาบน Shopee และ TikTok Shop ยอดค้นหาพุ่ง +340% ในสัปดาห์นี้",
  },
  {
    trend_keyword: "#เครื่องชงกาแฟแคปซูลมินิ #โฮมคาเฟ่คอนโด",
    product_link: "https://www.lazada.co.th/products/espresso-capsule-coffee-maker-20bar-mini-i994812.html",
    marketplace: "lazada" as const,
    product_name: "เครื่องชงกาแฟสดแรงดัน 20 บาร์ ใช้ได้ทั้งกาแฟบดและแคปซูล ขนาดมินิวางมุมโต๊ะทำงานได้",
    brand: "BrewCraft Studio",
    price: "฿1,590",
    tone: "รีวิวโฮมคาเฟ่ มู้ดอบอุ่น ประหยัดค่ากาแฟรายเดือน",
    target_audience: "สายดื่มกาแฟทุกเช้า คนทำงาน WFH และชาวคอนโดที่อยากประหยัดค่ากาแฟแก้วละร้อย",
    viral_hook: "เลิกซื้อกาแฟแก้วละ 120 ไปได้เลย! เครื่องชง 20 บาร์ตัวนี้กดปุ่มเดียวได้ครีม่าหนาฟูเหมือนคาเฟ่ดัง",
    angle_rationale: "เทรนด์ประหยัดค่าใช้จ่ายสายออฟฟิศ (Cost-per-Cup Angle) สร้างยอดแชร์และยอดกดตะกร้าสูงมากในช่วงเช้า 08:00–10:30 น.",
  },
  {
    trend_keyword: "#เซรั่มวิตซีเกาหลี #กู้ผิวโทรมข้ามคืน",
    product_link: "https://shopee.co.th/pure-vitamin-c20-glow-ampoule-korea-i.55129.88310",
    marketplace: "shopee" as const,
    product_name: "แอมพูลวิตามินซีเข้มข้น 20% ผสานกลูต้าไธโอนและไฮยาลูรอน ลดรอยดำผิวกระจ่างใส",
    brand: "Lumiere Skin Seoul",
    price: "฿490",
    tone: "บิวตี้สายวิทย์ โชว์เนื้อสัมผัสจริง เปรียบเทียบก่อน-หลังใช้",
    target_audience: "คนนอนดึก ผิวหมองคล้ำ มีรอยสิวที่ต้องการเห็นผลลัพธ์ผิวโกลว์ไว",
    viral_hook: "นอนตีสองทุกวันแต่ทำไมผิวยังฉ่ำเหมือนนอนเต็มอิ่ม 8 ชั่วโมง? ความลับอยู่ที่แอมพูลขวดสีชาขวดนี้!",
    angle_rationale: "หมวดสกินแคร์กู้ผิวเร่งด่วนมียอด Conversion สูงสุดในช่วงเวลา 20:30–23:00 น. โดยเฉพาะคลิปโชว์เนื้อเซรั่มซูมใกล้",
  },
  {
    trend_keyword: "#หม้อทอดไร้น้ำมันกระจกใส #เมนูคลีนทำง่าย",
    product_link: "https://www.lazada.co.th/products/glass-air-fryer-55l-360-view-digital-i773190.html",
    marketplace: "lazada" as const,
    product_name: "หม้อทอดไร้น้ำมันโถแก้วใส Borosilicate 5.5 ลิตร มองเห็นอาหารสุกกรอบแบบ 360 องศา",
    brand: "KitchPro Official",
    price: "฿1,190",
    tone: "ทำอาหารยั่วน้ำลาย เสียงกรอบ ASMR ป้ายยาของแต่งครัว",
    target_audience: "คนทำอาหารกินเองที่หอพัก/คอนโด สายคลีน และแม่บ้านยุคใหม่",
    viral_hook: "ฟังเสียงหมูกรอบชิ้นนี้! ไม่ใช้น้ำมันสักหยดแถมมองเห็นตอนหนังพองฟูคาตาแบบ 360 องศา!",
    angle_rationale: "คลิปแนว ASMR เสียงอาหารกรอบคู่กับโถแก้วใสมองเห็นข้างใน ดึงอัตราดูจบคลิป (Watch Time) สูงกว่าหม้อทึบทั่วไป 2.4 เท่า",
  },
  {
    trend_keyword: "#ขาตั้งกล้องตามใบหน้าAI #ถ่ายคลิปคนเดียวไม่ง้อช่าง",
    product_link: "https://shopee.co.th/ai-auto-face-tracking-tripod-360-rotation-i.61209.11902",
    marketplace: "shopee" as const,
    product_name: "ไม้เซลฟี่และขาตั้งกล้อง AI หมุนตามใบหน้าอัตโนมัติ 360 องศา ไม่ต้องง้อแอปพร้อมไฟอ่านหน้า",
    brand: "CreatorGear TH",
    price: "฿550",
    tone: "สาธิตฟีเจอร์ล้ำๆ สำหรับแม่ค้าออนไลน์และสายถ่ายคลิป",
    target_audience: "ครีเอเตอร์มือใหม่ แม่ค้าไลฟ์สด และคนชอบถ่ายคลิปเต้น/ทำอาหารคนเดียว",
    viral_hook: "ถ่ายรีวิวขายของคนเดียวยังไงให้กล้องแพนตามเหมือนมีตากล้องส่วนตัว? แค่ยกมือสั่งงานแบบนี้!",
    angle_rationale: "สินค้ากลุ่มอุปกรณ์ช่วยไลฟ์สดและทำคลิปขายดีต่อเนื่องในกลุ่มนายหน้า TikTok และครีเอเตอร์สายรีวิว",
  },
];

let ideationScheduleState: ContentIdeationSchedule = {
  enabled: false,
  daily_run_times: ["09:00", "18:30"],
  batch_size_per_run: 3,
  sources_enabled: ["daily_trend", "project_remix", "google_search"],
  target_channels: ["tiktok", "youtube", "instagram", "facebook"],
  auto_publish_immediately: false,
  custom_niche_keyword: "",
  last_run_at: "",
  next_run_at: "18:30 น. (เวลาไทย)",
  total_ideas_generated: 0,
  total_batches_completed: 0,
  recent_ideas: [],
};

function computeNextDailyRunLabel(dailyTimes: string[]): string {
  if (!dailyTimes || dailyTimes.length === 0) return "ไม่ได้ตั้งเวลา";
  const nowUtcMs = Date.now();
  const bangkokDate = new Date(nowUtcMs + 7 * 3600 * 1000);
  const currentMins = bangkokDate.getUTCHours() * 60 + bangkokDate.getUTCMinutes();
  const sorted = [...dailyTimes].sort();
  for (const slot of sorted) {
    const [h, m] = slot.split(":").map((n) => parseInt(n, 10));
    if (!Number.isNaN(h) && !Number.isNaN(m) && h * 60 + m > currentMins) {
      return `วันนี้ ${slot} น. (เวลาไทย)`;
    }
  }
  return `พรุ่งนี้ ${sorted[0]} น. (เวลาไทย)`;
}

async function executeContentIdeationBatch(_options: Record<string, unknown>) {
  throw new Error("Content ideation execution is disabled until verified provider sources and durable worker execution are implemented.");
}

const handleIdeateContentBatch = async (_req: express.Request, res: express.Response) => {
  return res.status(503).json({
    error: "Content ideation execution is not implemented. No synthetic products, projects, or scheduled posts were created.",
    code: "CONTENT_IDEATION_NOT_IMPLEMENTED",
    execution_implemented: false,
  });
};

app.post("/api/functions/ideateContentBatch", handleIdeateContentBatch);
app.post("/functions/ideateContentBatch", handleIdeateContentBatch);

const handleGetIdeationScheduler = (_req: express.Request, res: express.Response) => {
  ideationScheduleState.next_run_at = computeNextDailyRunLabel(
    ideationScheduleState.daily_run_times
  );
  res.json(ideationScheduleState);
};

const handleUpdateIdeationScheduler = async (req: express.Request, res: express.Response) => {
  const {
    enabled,
    daily_run_times,
    batch_size_per_run,
    sources_enabled,
    target_channels,
    auto_publish_immediately,
    custom_niche_keyword,
    run_now,
  } = req.body || {};

  if (typeof enabled === "boolean") {
    ideationScheduleState.enabled = false;
  }
  if (Array.isArray(daily_run_times) && daily_run_times.length > 0) {
    ideationScheduleState.daily_run_times = daily_run_times;
  }
  if (typeof batch_size_per_run === "number" && batch_size_per_run >= 1 && batch_size_per_run <= 5) {
    ideationScheduleState.batch_size_per_run = batch_size_per_run;
  }
  if (Array.isArray(sources_enabled) && sources_enabled.length > 0) {
    ideationScheduleState.sources_enabled = sources_enabled;
  }
  if (Array.isArray(target_channels) && target_channels.length > 0) {
    ideationScheduleState.target_channels = target_channels;
  }
  if (typeof auto_publish_immediately === "boolean") {
    ideationScheduleState.auto_publish_immediately = false;
  }
  if (typeof custom_niche_keyword === "string") {
    ideationScheduleState.custom_niche_keyword = custom_niche_keyword;
  }

  ideationScheduleState.next_run_at = computeNextDailyRunLabel(
    ideationScheduleState.daily_run_times
  );

  if (run_now) {
    return res.status(503).json({
      error: "Immediate ideation execution is disabled until verified provider sources and a durable worker are available.",
      code: "IDEATION_EXECUTION_DISABLED",
      execution_implemented: false,
    });
  }

  res.json({ ...ideationScheduleState, enabled: false, auto_publish_immediately: false, next_run_at: "ปิดใช้งานจนกว่าจะมี worker ที่ตรวจสอบได้" });
};

app.get("/api/functions/ideationScheduler", handleGetIdeationScheduler);
app.get("/functions/ideationScheduler", handleGetIdeationScheduler);
app.post("/api/functions/ideationScheduler", handleUpdateIdeationScheduler);
app.post("/functions/ideationScheduler", handleUpdateIdeationScheduler);


// ============================================================================
// 6. Gemini Interactions API Creative Suite & Multi-Turn Chatbot Endpoints
// ============================================================================

// A. Generate Video from Text OR Animate Image into Video (gemini-omni-1.1-flash via Interactions API)
app.post("/api/ai/generate-video", (_req, res) => {
  return res.status(503).json({ ok: false, error: "Video rendering is not implemented in this runtime.", code: "VIDEO_RENDERING_NOT_IMPLEMENTED", execution_implemented: false });
});

app.post("/api/ai/transcribe-audio", (_req, res) => {
  return res.status(503).json({ ok: false, error: "Audio transcription is not implemented in this runtime.", code: "TRANSCRIPTION_NOT_IMPLEMENTED", execution_implemented: false });
});

app.post("/api/ai/generate-music", (_req, res) => {
  return res.status(503).json({ ok: false, error: "Music generation is not implemented in this runtime.", code: "MUSIC_GENERATION_NOT_IMPLEMENTED", execution_implemented: false });
});

// ============================================================================
// Shopee & Lazada Affiliate Auto-Pull Store & Endpoints (/api/marketplace/*)
// ============================================================================

interface MarketplaceAffiliateAccount {
  marketplace: "shopee" | "lazada";
  label: string;
  provider_name: string;
  status: "connected" | "disconnected";
  affiliate_id: string;
  sub_id_tag: string;
  logged_in_email: string;
  app_key_masked: string;
  commission_tier: string;
  auto_pull_enabled: boolean;
  last_synced_at: string;
}

interface PulledAffiliateProductItem {
  id: string;
  marketplace: "shopee" | "lazada";
  product_name: string;
  brand: string;
  price: string;
  original_price: string;
  commission_rate: string;
  estimated_commission: string;
  sold_count: string;
  affiliate_link: string;
  thumbnail_url: string;
  category: string;
  key_benefits: string[];
  angle_suggestion: string;
}

const marketplaceAccounts: Record<"shopee" | "lazada", MarketplaceAffiliateAccount> = {
  shopee: {
    marketplace: "shopee",
    label: "Shopee Affiliate Program Thailand",
    provider_name: "Shopee Open Platform / Affiliate GraphQL API v2",
    status: "disconnected",
    affiliate_id: process.env.SHOPEE_AFFILIATE_ID || "",
    sub_id_tag: process.env.SHOPEE_SUB_ID || "",
    logged_in_email: "",
    app_key_masked: "",
    commission_tier: "Not verified",
    auto_pull_enabled: false,
    last_synced_at: "",
  },
  lazada: {
    marketplace: "lazada",
    label: "Lazada LazAffiliate Thailand",
    provider_name: "Lazada Open Platform / LazAffiliate Open API",
    status: "disconnected",
    affiliate_id: process.env.LAZADA_AFFILIATE_ID || "",
    sub_id_tag: process.env.LAZADA_SUB_ID || "",
    logged_in_email: "",
    app_key_masked: "",
    commission_tier: "Not verified",
    auto_pull_enabled: false,
    last_synced_at: "",
  },
};

let pulledAffiliateProducts: PulledAffiliateProductItem[] = [];

app.get("/api/marketplace/accounts", (_req, res) => {
  res.json({
    ok: true,
    accounts: [marketplaceAccounts.shopee, marketplaceAccounts.lazada],
    products: pulledAffiliateProducts,
  });
});

app.get("/api/marketplace/oauth/url", (_req, res) => res.status(503).json({
  error: "Marketplace OAuth is disabled until provider authorization, one-time state validation, and secure token storage are implemented.",
  code: "MARKETPLACE_OAUTH_DISABLED",
}));
app.get("/auth/marketplace/callback", (_req, res) => res.status(410).json({
  error: "Marketplace OAuth callback is disabled; no connection state is changed.",
  code: "MARKETPLACE_OAUTH_CALLBACK_DISABLED",
}));
app.post("/api/marketplace/login", (_req, res) => res.status(409).json({
  error: "Marketplace login is not implemented. Do not submit app keys or credentials to this endpoint.",
  code: "MARKETPLACE_LOGIN_DISABLED",
}));

app.post("/api/marketplace/logout", (req, res) => {
  const { marketplace = "shopee" } = req.body || {};
  const mp: "shopee" | "lazada" =
    String(marketplace).toLowerCase() === "lazada" ? "lazada" : "shopee";

  marketplaceAccounts[mp] = {
    ...marketplaceAccounts[mp],
    status: "disconnected",
    auto_pull_enabled: false,
    last_synced_at: new Date().toISOString(),
  };

  res.json({
    ok: true,
    account: marketplaceAccounts[mp],
    accounts: [marketplaceAccounts.shopee, marketplaceAccounts.lazada],
    products: pulledAffiliateProducts,
  });
});

app.post("/api/marketplace/pull-products", (_req, res) => res.status(501).json({
  error: "Live marketplace product retrieval is not implemented; sample products are not returned as live data.",
  code: "MARKETPLACE_PRODUCT_PULL_UNAVAILABLE",
}));

// ============================================================================
// 9:16 Vertical Video Series Studio Store & Endpoints (/api/series/*)
// ============================================================================

interface VerticalSeriesCharacter {
  name: string;
  role: string;
  personality: string;
  visual_prompt_lock: string;
}

interface VerticalSeriesScene {
  scene_number: number;
  time_range: string;
  camera_angle_9_16: string;
  visual_action: string;
  dialogue_or_vo: string;
  on_screen_caption: string;
  is_product_tie_in?: boolean;
}

interface VerticalSeriesEpisode {
  episode_number: number;
  title: string;
  duration_seconds: number;
  opening_hook_3s: string;
  synopsis: string;
  cliffhanger_ending: string;
  product_placement_cue: string;
  video_prompt_9_16: string;
  video_url: string;
  keyframe_url: string;
  status: "script_ready" | "rendered" | "queued";
  scheduled_time_slot: string;
  estimated_views: string;
  scenes: VerticalSeriesScene[];
}

interface VerticalSeriesRecord {
  id: string;
  title: string;
  genre: string;
  logline: string;
  target_audience: string;
  visual_style: string;
  marketplace: "shopee" | "lazada";
  sponsored_product_name: string;
  sponsored_product_link: string;
  sponsored_price: string;
  total_episodes: number;
  characters: VerticalSeriesCharacter[];
  episodes: VerticalSeriesEpisode[];
  created_date: string;
}

let verticalSeriesProjects: VerticalSeriesRecord[] = [];

app.get("/api/series", (_req, res) => {
  res.json({
    ok: true,
    series: verticalSeriesProjects,
  });
});

app.post("/api/series/generate", (_req, res) => {
  return res.status(503).json({ ok: false, error: "Vertical series generation is not implemented. No sample videos or estimated views were created.", code: "SERIES_GENERATION_NOT_IMPLEMENTED", execution_implemented: false });
});

app.post("/api/series/:seriesId/export-to-pipeline", (_req, res) => {
  return res.status(503).json({ ok: false, error: "Series export is disabled until a verified series-rendering pipeline exists.", code: "SERIES_EXPORT_DISABLED", execution_implemented: false });
});

// ============================================================================
// System Setup & Configuration Center Endpoints (/api/system/*)
// ============================================================================

interface SystemRuntimeConfig {
  default_marketplace: "shopee" | "lazada";
  default_aspect_ratio: "9:16" | "16:9" | "1:1";
  default_voice_tone: string;
  auto_append_sub_id: boolean;
  admin_email: string;
}

let systemRuntimeConfig: SystemRuntimeConfig = {
  default_marketplace: "shopee",
  default_aspect_ratio: "9:16",
  default_voice_tone: "ป้ายยาสนุก กระชับ น่าเชื่อถือ (Viral Affiliate TH)",
  auto_append_sub_id: true,
  admin_email: process.env.ADMIN_EMAIL || "",
};

app.get("/api/system/setup-status", async (_req, res) => {
  const geminiKey = process.env.GEMINI_API_KEY;
  const geminiConfigured = Boolean(geminiKey && geminiKey !== "MY_GEMINI_API_KEY");
  const persistenceHealth = await checkAffiliatePersistence();

  res.json({
    ok: true,
    checked_at: new Date().toISOString(),
    runtime_config: systemRuntimeConfig,
    modules: {
      gemini_ai: {
        configured: geminiConfigured,
        status: geminiConfigured ? "ready" : "fallback_preview",
        models: [
          "gemini-3-flash-preview",
          "gemini-3.1-flash-image-preview",
          "gemini-omni-1.1-flash",
          "lyria-3-pro-preview",
        ],
        note: geminiConfigured
          ? "เชื่อมต่อ Gemini API Key บนฝั่งเซิร์ฟเวอร์เรียบร้อยแล้ว"
          : "กำลังทำงานในโหมด Studio Fallback (ตั้งค่า GEMINI_API_KEY ใน Environment เพื่อเปิดใช้ AI เต็มรูปแบบ)",
      },
      firebase_cloud: {
        configured: false,
        status: "not_connected",
        project_id: "",
        firestore_database_id: "",
        collections: [],
        note: "ยังไม่มีการยืนยันการเชื่อมต่อ Firebase จาก runtime",
      },
      marketplace_affiliate: {
        configured:
          marketplaceAccounts.shopee.status === "connected" ||
          marketplaceAccounts.lazada.status === "connected",
        status: "not_connected",
        shopee: marketplaceAccounts.shopee,
        lazada: marketplaceAccounts.lazada,
        pulled_products_count: pulledAffiliateProducts.length,
      },
      supabase_persistence: {
        configured: persistenceHealth.configured,
        reachable: persistenceHealth.reachable,
        status: persistenceHealth.configured
          ? persistenceHealth.reachable
            ? "ready"
            : "degraded"
          : "in_memory_dev",
        note: persistenceHealth.configured
          ? "เชื่อมต่อฐานข้อมูลหลัก Supabase สำเร็จ"
          : "โหมดพัฒนาใช้ In-Memory Store (กำหนดค่า SUPABASE_URL และ SUPABASE_SERVICE_ROLE_KEY สำหรับ Production)",
      },
      social_safety_gate: {
        configured: true,
        status: "enforced_queue_only",
        publishing_enabled: false,
        auto_post_forced_false: true,
        note: "เปิดระบบนิรภัย Fail-Closed Queue-Only: คิวโพสต์ทั้งหมดถูกจัดเก็บในสถานะ queued เพื่อตรวจสอบก่อนเผยแพร่จริง",
      },
    },
    counts: {
      video_projects: videoProjects.length,
      vertical_series: verticalSeriesProjects.length,
      scheduled_posts: scheduledPosts.length,
      affiliate_products: pulledAffiliateProducts.length,
    },
  });
});

app.post("/api/system/setup-config", (req, res) => {
  const {
    shopee_affiliate_id,
    shopee_sub_id,
    lazada_affiliate_id,
    lazada_sub_id,
    default_marketplace,
    default_aspect_ratio,
    default_voice_tone,
    auto_append_sub_id,
    admin_email,
  } = req.body || {};

  if (shopee_affiliate_id || shopee_sub_id) {
    marketplaceAccounts.shopee = {
      ...marketplaceAccounts.shopee,
      status: "disconnected",
      affiliate_id: String(
        shopee_affiliate_id || marketplaceAccounts.shopee.affiliate_id
      ).trim(),
      sub_id_tag: String(
        shopee_sub_id || marketplaceAccounts.shopee.sub_id_tag
      ).trim(),
      last_synced_at: new Date().toISOString(),
    };
  }

  if (lazada_affiliate_id || lazada_sub_id) {
    marketplaceAccounts.lazada = {
      ...marketplaceAccounts.lazada,
      status: "connected",
      affiliate_id: String(
        lazada_affiliate_id || marketplaceAccounts.lazada.affiliate_id
      ).trim(),
      sub_id_tag: String(
        lazada_sub_id || marketplaceAccounts.lazada.sub_id_tag
      ).trim(),
      last_synced_at: new Date().toISOString(),
    };
  }

  systemRuntimeConfig = {
    default_marketplace:
      default_marketplace === "lazada" ? "lazada" : "shopee",
    default_aspect_ratio:
      default_aspect_ratio === "16:9" || default_aspect_ratio === "1:1"
        ? default_aspect_ratio
        : "9:16",
    default_voice_tone: String(
      default_voice_tone || systemRuntimeConfig.default_voice_tone
    ).trim(),
    auto_append_sub_id:
      typeof auto_append_sub_id === "boolean"
        ? auto_append_sub_id
        : systemRuntimeConfig.auto_append_sub_id,
    admin_email: String(admin_email || systemRuntimeConfig.admin_email).trim(),
  };

  res.json({
    ok: true,
    message: "บันทึกการตั้งค่าระบบและรหัส Affiliate Tracking สำเร็จ",
    runtime_config: systemRuntimeConfig,
    marketplace_accounts: marketplaceAccounts,
  });
});

registerV2DomainRoutes(app, {
  getVideoProjects: () => videoProjects,
  getScheduledPosts: () => scheduledPosts,
  getUsers: () => users,
  getMarketplaceAccounts: () => marketplaceAccounts,
  getPulledAffiliateProducts: () => [],
  getAutoPilotState: () => autoPilotState,
  getIdeationScheduleState: () => ideationScheduleState,
  executeContentIdeationBatch,
});

// ============================================================================
// Vite Middleware / Static Serving
// ============================================================================

async function startServer() {
  if (isAffiliatePersistenceConfigured()) {
    const persistedState = await loadAffiliateCoreState();
    if (persistedState) {
      videoProjects = Array.isArray(persistedState.videoProjects)
        ? (persistedState.videoProjects as VideoProject[])
        : [];
      scheduledPosts = Array.isArray(persistedState.scheduledPosts)
        ? (persistedState.scheduledPosts as ScheduledPost[]).map(normalizeUnverifiedScheduledPost)
        : [];
      users = Array.isArray(persistedState.users)
        ? (persistedState.users as UserRecord[])
        : [];
      deletedVideoProjects.clear();
      for (const [id, record] of persistedState.deletedVideoProjects || []) {
        deletedVideoProjects.set(id, record as VideoProject);
      }
      deletedScheduledPosts.clear();
      for (const [id, record] of persistedState.deletedScheduledPosts || []) {
        deletedScheduledPosts.set(id, normalizeUnverifiedScheduledPost(record as ScheduledPost));
      }
    } else {
      // First database-backed boot starts clean; demo seed records are not real customer data.
      videoProjects = [];
      scheduledPosts = [];
      users = [];
      deletedVideoProjects.clear();
      deletedScheduledPosts.clear();
    }
    console.log("Affiliate core entities loaded from Supabase.");
  } else if (process.env.NODE_ENV === "production") {
    throw new Error(
      "Supabase persistence is required in production. Configure SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
    );
  } else {
    console.warn("Supabase persistence is not configured; local development starts with an empty in-memory workspace.");
  }

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`voom API Server running on http://localhost:${PORT}`);
  });
}

startServer();
