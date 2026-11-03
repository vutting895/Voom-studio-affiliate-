import React, { useState, useEffect } from "react";
import { Play, Code2, Copy, Check, Shield, Database, Layers, KeyRound, ExternalLink, CheckCircle2 } from "lucide-react";
import { apiClient, authenticatedFetch } from "../services/apiClient";

interface EndpointSpec {
  id: string;
  group: "VideoProject" | "ScheduledPost" | "User" | "Functions";
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  path: string;
  description: string;
  clientCode: string;
  run: () => Promise<any>;
}

const ENTITY_SCHEMAS = {
  VideoProject: [
    { field: "product_link", type: "string", required: "Yes", desc: "Affiliate product URL" },
    { field: "marketplace", type: "shopee | lazada", required: "", desc: "Source marketplace" },
    { field: "product_name", type: "string", required: "", desc: "Extracted product title" },
    { field: "brand", type: "string", required: "", desc: "Brand / store name" },
    { field: "price", type: "string", required: "", desc: "Product price" },
    { field: "key_benefits", type: "array", required: "", desc: "Key selling points" },
    { field: "target_audience", type: "string", required: "", desc: "Target buyer persona" },
    { field: "tone", type: "string", required: "", desc: "Voiceover & script tone" },
    { field: "hook", type: "string", required: "", desc: "3-second opening hook" },
    { field: "voiceover_text", type: "string", required: "", desc: "Full Thai voiceover script" },
    { field: "video_prompt", type: "string", required: "", desc: "9:16 video generation prompt" },
    { field: "script_scenes", type: "array", required: "", desc: "Scene-by-scene breakdown" },
    { field: "caption_tiktok", type: "string", required: "", desc: "TikTok caption" },
    { field: "caption_youtube", type: "string", required: "", desc: "YouTube Shorts caption" },
    { field: "caption_instagram", type: "string", required: "", desc: "Instagram Reels caption" },
    { field: "caption_facebook", type: "string", required: "", desc: "Facebook Page caption" },
    { field: "hashtags", type: "array", required: "", desc: "Platform hashtags" },
    { field: "video_url", type: "string", required: "", desc: "Rendered 9:16 video URL" },
    { field: "channels", type: "array", required: "", desc: "Target social platforms" },
    { field: "auto_post", type: "boolean", required: "", desc: "Auto-publish when ready" },
    {
      field: "status",
      type: "analyzing | script_ready | rendering | ready | failed",
      required: "Yes",
      desc: "Pipeline status",
    },
    { field: "error", type: "string", required: "", desc: "Error message if failed" },
    { field: "id", type: "string", required: "", desc: "Unique record identifier" },
    { field: "created_date", type: "string", required: "", desc: "Record creation timestamp" },
    { field: "updated_date", type: "string", required: "", desc: "Record last update timestamp" },
    { field: "created_by_id", type: "string", required: "", desc: "ID of creator user" },
  ],
  ScheduledPost: [
    { field: "project_id", type: "string", required: "Yes", desc: "Reference VideoProject ID" },
    { field: "product_name", type: "string", required: "", desc: "Product name" },
    {
      field: "platform",
      type: "tiktok | youtube | instagram | facebook",
      required: "Yes",
      desc: "Target social platform",
    },
    { field: "caption", type: "string", required: "", desc: "Post caption & hashtags" },
    { field: "video_url", type: "string", required: "", desc: "Vertical video URL" },
    { field: "scheduled_at", type: "string", required: "", desc: "Scheduled time / ISO timestamp" },
    {
      field: "status",
      type: "queued | posted | failed | needs_connection",
      required: "Yes",
      desc: "Publishing status",
    },
    { field: "published_url", type: "string", required: "", desc: "Live post URL on platform" },
    { field: "error", type: "string", required: "", desc: "Dispatch error details" },
    { field: "id", type: "string", required: "", desc: "Unique record identifier" },
    { field: "created_date", type: "string", required: "", desc: "Record creation timestamp" },
    { field: "updated_date", type: "string", required: "", desc: "Record last update timestamp" },
    { field: "created_by_id", type: "string", required: "", desc: "ID of creator user" },
  ],
  User: [
    { field: "email", type: "string", required: "Yes", desc: "The email of the user" },
    { field: "full_name", type: "string", required: "Yes", desc: "The full name of the user" },
    { field: "role", type: "admin | user", required: "Yes", desc: "The role of the user in the app" },
    { field: "id", type: "string", required: "", desc: "Unique record identifier" },
    { field: "created_date", type: "string", required: "", desc: "Record creation timestamp" },
    { field: "updated_date", type: "string", required: "", desc: "Record last update timestamp" },
    { field: "created_by_id", type: "string", required: "", desc: "ID of creator user" },
  ],
};

export const ApiPlayground: React.FC = () => {
  const [activeGroup, setActiveGroup] = useState<
    "VideoProject" | "ScheduledPost" | "User" | "Functions"
  >("VideoProject");
  const [selectedEndpoint, setSelectedEndpoint] = useState<string>("vp_list");
  const [responseJson, setResponseJson] = useState<string>(
    '// กดปุ่ม "Run Endpoint สด" เพื่อทดสอบการเชื่อมต่อ VOOM REST API'
  );
  const [isLoading, setIsLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [flyMcpStatus, setFlyMcpStatus] = useState<any>(null);
  const [flyAuthLoading, setFlyAuthLoading] = useState(false);

  const loadFlyMcpStatus = async () => {
    try {
      const res = await authenticatedFetch("/api/mcp/fly");
      if (res.ok) {
        const data = await res.json();
        setFlyMcpStatus(data);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadFlyMcpStatus();
    const handleMessage = (event: MessageEvent) => {
      const origin = event.origin;
      if (!origin.endsWith(".run.app") && !origin.includes("localhost")) {
        return;
      }
      if (event.data?.type === "OAUTH_AUTH_SUCCESS" && event.data?.provider === "fly-mcp") {
        loadFlyMcpStatus();
      }
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  const handleFlyMcpOAuthPopup = async () => {
    setFlyAuthLoading(true);
    try {
      const origin = window.location.origin;
      const resp = await authenticatedFetch(`/api/mcp/fly/auth/url?origin=${encodeURIComponent(origin)}`);
      if (!resp.ok) throw new Error("Failed to construct fly-mcp OAuth URL");
      const { url } = await resp.json();
      window.open(url, "fly_mcp_oauth_popup", "width=600,height=720");
    } catch (err: any) {
      setResponseJson(JSON.stringify({ error: err.message }, null, 2));
    } finally {
      setFlyAuthLoading(false);
    }
  };

  const handleFlyMcpVerifyStatus = async () => {
    setFlyAuthLoading(true);
    try {
      const resp = await authenticatedFetch("/api/mcp/fly/diagnostics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await resp.json();
      setResponseJson(JSON.stringify(data, null, 2));
      await loadFlyMcpStatus();
    } catch (err: any) {
      setResponseJson(JSON.stringify({ error: err.message }, null, 2));
    } finally {
      setFlyAuthLoading(false);
    }
  };

  const endpoints: EndpointSpec[] = [
    // ================= VideoProject (10 Endpoints) =================
    {
      id: "vp_list",
      group: "VideoProject",
      method: "GET",
      path: "/entities/VideoProject",
      description: "List VideoProject records (supports q, limit, skip, sort_by)",
      clientCode: `const records = await apiClient.entities.VideoProject.list({\n  sort_by: "-created_date",\n  limit: 20\n});`,
      run: () => apiClient.entities.VideoProject.list({ sort_by: "-created_date", limit: 20 }),
    },
    {
      id: "vp_create",
      group: "VideoProject",
      method: "POST",
      path: "/entities/VideoProject",
      description: "Create a VideoProject record",
      clientCode: `const record = await apiClient.entities.VideoProject.create({\n  product_link: "https://shopee.co.th/wireless-mic-pro",\n  marketplace: "shopee",\n  product_name: "ไมค์ไร้สายตัดเสียงรบกวน สำหรับไลฟ์สด",\n  status: "script_ready",\n  channels: ["tiktok", "youtube", "instagram", "facebook"],\n  auto_post: true\n});`,
      run: () =>
        apiClient.entities.VideoProject.create({
          product_link: "https://shopee.co.th/wireless-mic-pro",
          marketplace: "shopee",
          product_name: "ไมค์ไร้สายตัดเสียงรบกวน สำหรับไลฟ์สด",
          status: "script_ready",
          channels: ["tiktok", "youtube", "instagram", "facebook"],
          auto_post: true,
        }),
    },
    {
      id: "vp_delete_many",
      group: "VideoProject",
      method: "DELETE",
      path: "/entities/VideoProject",
      description: "Delete multiple VideoProject records by query filter",
      clientCode: `await apiClient.entities.VideoProject.deleteMany({\n  product_link: "Example product_link"\n});`,
      run: () =>
        apiClient.entities.VideoProject.deleteMany({
          product_link: "Example product_link",
        }),
    },
    {
      id: "vp_bulk_create",
      group: "VideoProject",
      method: "POST",
      path: "/entities/VideoProject/bulk",
      description: "Bulk create VideoProject records",
      clientCode: `const records = await apiClient.entities.VideoProject.bulkCreate([\n  { product_link: "https://shopee.co.th/item-1", status: "analyzing" },\n  { product_link: "https://lazada.co.th/item-2", marketplace: "lazada", status: "analyzing" }\n]);`,
      run: () =>
        apiClient.entities.VideoProject.bulkCreate([
          {
            product_link: "https://shopee.co.th/item-bulk-1",
            product_name: "สินค้า Bulk #1 (Shopee)",
            status: "script_ready",
          },
          {
            product_link: "https://lazada.co.th/item-bulk-2",
            marketplace: "lazada",
            product_name: "สินค้า Bulk #2 (Lazada)",
            status: "script_ready",
          },
        ]),
    },
    {
      id: "vp_bulk_update",
      group: "VideoProject",
      method: "PUT",
      path: "/entities/VideoProject/bulk",
      description: "Bulk update VideoProject records (REST API)",
      clientCode: `import { authenticatedFetch } from "../services/apiClient";\n// authenticated bulk-update is use the REST API directly\nconst res = await authenticatedFetch("/api/entities/VideoProject/bulk", {\n  method: "PUT",\n  headers: { "Content-Type": "application/json" },\n  body: JSON.stringify([{ id: "vp_01", auto_post: true }])\n});`,
      run: async () => {
        const list = await apiClient.entities.VideoProject.list({ limit: 1 });
        const targetId = list[0]?.id || "vp_01";
        return apiClient.entities.VideoProject.bulkUpdate([
          { id: targetId, auto_post: true, tone: "ป้ายยากระชับ ปิดการขายไว" },
        ]);
      },
    },
    {
      id: "vp_update_many",
      group: "VideoProject",
      method: "PATCH",
      path: "/entities/VideoProject/update-many",
      description: "Update many VideoProject records by query (REST API)",
      clientCode: `import { authenticatedFetch } from "../services/apiClient";\n// authenticated update-many is use the REST API directly\nconst res = await authenticatedFetch("/api/entities/VideoProject/update-many", {\n  method: "PATCH",\n  headers: { "Content-Type": "application/json" },\n  body: JSON.stringify({ q: { marketplace: "shopee" }, data: { auto_post: true } })\n});`,
      run: () =>
        apiClient.entities.VideoProject.updateMany(
          { marketplace: "shopee" },
          { auto_post: true }
        ),
    },
    {
      id: "vp_get",
      group: "VideoProject",
      method: "GET",
      path: "/entities/VideoProject/{VideoProject_id}",
      description: "Get a VideoProject record by ID",
      clientCode: `const record = await apiClient.entities.VideoProject.get(recordId);`,
      run: async () => {
        const list = await apiClient.entities.VideoProject.list({ limit: 1 });
        return apiClient.entities.VideoProject.get(list[0]?.id || "vp_01");
      },
    },
    {
      id: "vp_update",
      group: "VideoProject",
      method: "PUT",
      path: "/entities/VideoProject/{VideoProject_id}",
      description: "Update a VideoProject record",
      clientCode: `const record = await apiClient.entities.VideoProject.update(recordId, {\n  status: "ready"\n});`,
      run: async () => {
        const list = await apiClient.entities.VideoProject.list({ limit: 1 });
        return apiClient.entities.VideoProject.update(list[0]?.id || "vp_01", {
          auto_post: true,
        });
      },
    },
    {
      id: "vp_delete",
      group: "VideoProject",
      method: "DELETE",
      path: "/entities/VideoProject/{VideoProject_id}",
      description: "Delete a VideoProject record",
      clientCode: `await apiClient.entities.VideoProject.delete(recordId);`,
      run: async () => {
        const created = await apiClient.entities.VideoProject.create({
          product_link: "https://shopee.co.th/temp-delete-test",
          product_name: "โปรเจกต์ทดสอบลบ/กู้คืน",
          status: "analyzing",
        });
        return apiClient.entities.VideoProject.delete(created.id);
      },
    },
    {
      id: "vp_restore",
      group: "VideoProject",
      method: "PUT",
      path: "/entities/VideoProject/{VideoProject_id}/restore",
      description: "Restore a deleted VideoProject record",
      clientCode: `const record = await apiClient.entities.VideoProject.restore(recordId);`,
      run: () => apiClient.entities.VideoProject.restore("vp_restored_demo"),
    },

    // ================= ScheduledPost (10 Endpoints) =================
    {
      id: "sp_list",
      group: "ScheduledPost",
      method: "GET",
      path: "/entities/ScheduledPost",
      description: "List ScheduledPost records (supports q, limit, skip, sort_by)",
      clientCode: `const records = await apiClient.entities.ScheduledPost.list({\n  sort_by: "-created_date"\n});`,
      run: () => apiClient.entities.ScheduledPost.list({ sort_by: "-created_date" }),
    },
    {
      id: "sp_create",
      group: "ScheduledPost",
      method: "POST",
      path: "/entities/ScheduledPost",
      description: "Create a ScheduledPost record",
      clientCode: `const record = await apiClient.entities.ScheduledPost.create({\n  project_id: "vp_01",\n  product_name: "หม้อทองเหลืองแท้ตีมือ 2 หู",\n  platform: "tiktok",\n  scheduled_at: "20:30",\n  status: "queued"\n});`,
      run: () =>
        apiClient.entities.ScheduledPost.create({
          project_id: "vp_01",
          product_name: "หม้อทองเหลืองแท้ตีมือ 2 หู",
          platform: "tiktok",
          caption: "รีวิวหม้อทองเหลืองแท้ #ปักตะกร้า",
          scheduled_at: "20:30",
          status: "queued",
        }),
    },
    {
      id: "sp_delete_many",
      group: "ScheduledPost",
      method: "DELETE",
      path: "/entities/ScheduledPost",
      description: "Delete multiple ScheduledPost records by query filter",
      clientCode: `await apiClient.entities.ScheduledPost.deleteMany({\n  project_id: "Example project_id"\n});`,
      run: () =>
        apiClient.entities.ScheduledPost.deleteMany({
          project_id: "Example project_id",
        }),
    },
    {
      id: "sp_bulk_create",
      group: "ScheduledPost",
      method: "POST",
      path: "/entities/ScheduledPost/bulk",
      description: "Bulk create ScheduledPost records",
      clientCode: `const records = await apiClient.entities.ScheduledPost.bulkCreate([\n  { project_id: "vp_01", platform: "tiktok", status: "queued" },\n  { project_id: "vp_01", platform: "youtube", status: "queued" }\n]);`,
      run: () =>
        apiClient.entities.ScheduledPost.bulkCreate([
          {
            project_id: "vp_01",
            product_name: "แคมเปญโพสต์ 4 ช่องทาง",
            platform: "tiktok",
            status: "queued",
          },
          {
            project_id: "vp_01",
            product_name: "แคมเปญโพสต์ 4 ช่องทาง",
            platform: "youtube",
            status: "queued",
          },
        ]),
    },
    {
      id: "sp_bulk_update",
      group: "ScheduledPost",
      method: "PUT",
      path: "/entities/ScheduledPost/bulk",
      description: "Bulk update ScheduledPost records (REST API)",
      clientCode: `import { authenticatedFetch } from "../services/apiClient";\n// authenticated bulk-update is use the REST API directly\nconst res = await authenticatedFetch("/api/entities/ScheduledPost/bulk", {\n  method: "PUT",\n  headers: { "Content-Type": "application/json" },\n  body: JSON.stringify([{ id: "sp_01", scheduled_at: "21:00" }])\n});`,
      run: async () => {
        const list = await apiClient.entities.ScheduledPost.list({ limit: 1 });
        const targetId = list[0]?.id || "sp_01";
        return apiClient.entities.ScheduledPost.bulkUpdate([
          { id: targetId, scheduled_at: "21:00" },
        ]);
      },
    },
    {
      id: "sp_update_many",
      group: "ScheduledPost",
      method: "PATCH",
      path: "/entities/ScheduledPost/update-many",
      description: "Update many ScheduledPost records by query (REST API)",
      clientCode: `import { authenticatedFetch } from "../services/apiClient";\n// authenticated update-many is use the REST API directly\nconst res = await authenticatedFetch("/api/entities/ScheduledPost/update-many", {\n  method: "PATCH",\n  headers: { "Content-Type": "application/json" },\n  body: JSON.stringify({ q: { platform: "tiktok" }, data: { scheduled_at: "20:30" } })\n});`,
      run: () =>
        apiClient.entities.ScheduledPost.updateMany(
          { platform: "tiktok" },
          { scheduled_at: "20:30" }
        ),
    },
    {
      id: "sp_get",
      group: "ScheduledPost",
      method: "GET",
      path: "/entities/ScheduledPost/{ScheduledPost_id}",
      description: "Get a ScheduledPost record by ID",
      clientCode: `const record = await apiClient.entities.ScheduledPost.get(recordId);`,
      run: async () => {
        const list = await apiClient.entities.ScheduledPost.list({ limit: 1 });
        return apiClient.entities.ScheduledPost.get(list[0]?.id || "sp_01");
      },
    },
    {
      id: "sp_update",
      group: "ScheduledPost",
      method: "PUT",
      path: "/entities/ScheduledPost/{ScheduledPost_id}",
      description: "Update a ScheduledPost record",
      clientCode: `const record = await apiClient.entities.ScheduledPost.update(recordId, {\n  status: "posted"\n});`,
      run: async () => {
        const list = await apiClient.entities.ScheduledPost.list({ limit: 1 });
        return apiClient.entities.ScheduledPost.update(list[0]?.id || "sp_01", {
          scheduled_at: "20:45",
        });
      },
    },
    {
      id: "sp_delete",
      group: "ScheduledPost",
      method: "DELETE",
      path: "/entities/ScheduledPost/{ScheduledPost_id}",
      description: "Delete a ScheduledPost record",
      clientCode: `await apiClient.entities.ScheduledPost.delete(recordId);`,
      run: async () => {
        const created = await apiClient.entities.ScheduledPost.create({
          project_id: "vp_01",
          platform: "tiktok",
          status: "queued",
        });
        return apiClient.entities.ScheduledPost.delete(created.id);
      },
    },
    {
      id: "sp_restore",
      group: "ScheduledPost",
      method: "PUT",
      path: "/entities/ScheduledPost/{ScheduledPost_id}/restore",
      description: "Restore a deleted ScheduledPost record",
      clientCode: `const record = await apiClient.entities.ScheduledPost.restore(recordId);`,
      run: () => apiClient.entities.ScheduledPost.restore("sp_restored_demo"),
    },

    // ================= User (5 Endpoints) =================
    {
      id: "usr_list",
      group: "User",
      method: "GET",
      path: "/entities/User",
      description: "List User records (supports q, limit, skip, sort_by)",
      clientCode: `const records = await apiClient.entities.User.list();`,
      run: () => apiClient.entities.User.list(),
    },
    {
      id: "usr_create",
      group: "User",
      method: "POST",
      path: "/entities/User",
      description: "Create a User record",
      clientCode: `const record = await apiClient.entities.User.create({\n  email: "creator@voom.app",\n  full_name: "Voom Affiliate Creator",\n  role: "user"\n});`,
      run: () =>
        apiClient.entities.User.create({
          email: "creator@voom.app",
          full_name: "Voom Affiliate Creator",
          role: "user",
        }),
    },
    {
      id: "usr_get",
      group: "User",
      method: "GET",
      path: "/entities/User/{User_id}",
      description: "Get a User record by ID",
      clientCode: `const record = await apiClient.entities.User.get(recordId);`,
      run: () => apiClient.entities.User.get("usr_01"),
    },
    {
      id: "usr_update",
      group: "User",
      method: "PUT",
      path: "/entities/User/{User_id}",
      description: "Update a User record",
      clientCode: `const record = await apiClient.entities.User.update(recordId, {\n  role: "admin"\n});`,
      run: () =>
        apiClient.entities.User.update("usr_01", {
          role: "admin",
        }),
    },
    {
      id: "usr_delete",
      group: "User",
      method: "DELETE",
      path: "/entities/User/{User_id}",
      description: "Delete a User record",
      clientCode: `await apiClient.entities.User.delete(recordId);`,
      run: async () => {
        const temp = await apiClient.entities.User.create({
          email: "temp@voom.app",
          full_name: "Temp Operator",
          role: "user",
        });
        return apiClient.entities.User.delete(temp.id);
      },
    },

    // ================= Functions & Workflows =================
    {
      id: "fn_publishDuePosts",
      group: "Functions",
      method: "POST",
      path: "/functions/publishDuePosts",
      description: "Process and publish queued ScheduledPost records that are due",
      clientCode: `const result = await apiClient.functions.publishDuePosts({ force_all_queued: true });`,
      run: () => apiClient.functions.publishDuePosts({ force_all_queued: true }),
    },
    {
      id: "fn_channelStatus",
      group: "Functions",
      method: "POST",
      path: "/functions/channelStatus",
      description: "Check or connect all 4 social platform accounts",
      clientCode: `const result = await apiClient.functions.channelStatus({ action: "connect_all" });`,
      run: () => apiClient.functions.channelStatus({ action: "connect_all" }),
    },
    {
      id: "fn_ideateContentBatch",
      group: "Functions",
      method: "POST",
      path: "/functions/ideateContentBatch",
      description: "AI Auto-Content Ideation: generate viral ideas from 3 sources & run full 4-channel pipeline",
      clientCode: `const result = await apiClient.functions.ideateContentBatch({ batch_size: 2, sources: ["daily_trend", "project_remix", "google_search"], target_channels: ["tiktok", "youtube", "instagram", "facebook"], auto_publish_immediately: false });`,
      run: () =>
        apiClient.functions.ideateContentBatch({
          batch_size: 2,
          sources: ["daily_trend", "project_remix", "google_search"],
          target_channels: ["tiktok", "youtube", "instagram", "facebook"],
          auto_publish_immediately: false,
        }),
    },
    {
      id: "fn_ideationScheduler",
      group: "Functions",
      method: "POST",
      path: "/functions/ideationScheduler",
      description: "Configure daily automated AI content ideation schedule (Thailand time UTC+7)",
      clientCode: `const schedule = await apiClient.functions.ideationScheduler({ enabled: true, daily_run_times: ["07:30", "11:30", "19:00"], batch_size_per_run: 2 });`,
      run: () =>
        apiClient.functions.ideationScheduler({
          enabled: true,
          daily_run_times: ["07:30", "11:30", "19:00"],
          batch_size_per_run: 2,
        }),
    },
    {
      id: "fn_runAutoPilotCycle",
      group: "Functions",
      method: "POST",
      path: "/functions/runAutoPilotCycle",
      description: "Run a single end-to-end Auto-Pilot video generation and 4-channel scheduling cycle",
      clientCode: `const cycle = await apiClient.functions.runAutoPilotCycle({ channels: ["tiktok", "youtube", "instagram", "facebook"], publish_immediately: false });`,
      run: () =>
        apiClient.functions.runAutoPilotCycle({
          channels: ["tiktok", "youtube", "instagram", "facebook"],
          publish_immediately: false,
        }),
    },
    {
      id: "fn_flyMcpStatus",
      group: "Functions",
      method: "GET",
      path: "/api/mcp/fly",
      description: "Inspect Fly.io Read-Only MCP Connector status for app voom-studio-affiliate",
      clientCode: `import { authenticatedFetch } from "../services/apiClient";\nconst mcpConfig = await authenticatedFetch("/api/mcp/fly").then((r) => r.json());`,
      run: async () => {
        const [config, overview] = await Promise.all([
          authenticatedFetch("/api/mcp/fly").then((r) => r.json()),
          authenticatedFetch("/api/mcp/fly/overview").then((r) => r.json()),
        ]);
        return { mcp_config: config, infrastructure_overview: overview };
      },
    },
    {
      id: "fn_flyMcpAuth",
      group: "Functions",
      method: "POST",
      path: "/api/mcp/fly/diagnostics",
      description: "Run Fly.io Read-Only MCP Diagnostics (Connected vs Not Connected vs Permission Denied)",
      clientCode: `import { authenticatedFetch } from "../services/apiClient";\nconst report = await authenticatedFetch("/api/mcp/fly/diagnostics", {\n  method: "POST"\n}).then((r) => r.json());`,
      run: async () => {
        const res = await authenticatedFetch("/api/mcp/fly/diagnostics", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
        }).then((r) => r.json());
        await loadFlyMcpStatus();
        return res;
      },
    },
    {
      id: "fn_flyMcpReadOnlyGuard",
      group: "Functions",
      method: "POST",
      path: "/api/mcp/fly/tools/call",
      description: "Test Read-Only MCP Policy Guard (get_app on voom-studio-affiliate vs blocked get_machine_configuration & deploy_app)",
      clientCode: `import { authenticatedFetch } from "../services/apiClient";\nconst res = await authenticatedFetch("/api/mcp/fly/tools/call", {\n  method: "POST",\n  headers: { "Content-Type": "application/json" },\n  body: JSON.stringify({ tool_name: "get_app", arguments: { app_name: "voom-studio-affiliate" } })\n}).then((r) => r.json());`,
      run: async () => {
        const [allowedToolCheck, blockedSensitiveConfig, blockedDeploy] = await Promise.all([
          authenticatedFetch("/api/mcp/fly/tools/call", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              tool_name: "get_app",
              arguments: { app_name: "voom-studio-affiliate" },
            }),
          }).then((r) => r.json()),
          authenticatedFetch("/api/mcp/fly/tools/call", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              tool_name: "get_machine_configuration",
              arguments: { app_name: "voom-studio-affiliate" },
            }),
          }).then((r) => r.json()),
          authenticatedFetch("/api/mcp/fly/tools/call", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              tool_name: "deploy_app",
              arguments: { app_name: "voom-studio-affiliate" },
            }),
          }).then((r) => r.json()),
        ]);
        return {
          read_only_get_app_voom_studio_affiliate: allowedToolCheck,
          sensitive_get_machine_configuration_blocked: blockedSensitiveConfig,
          write_deploy_blocked: blockedDeploy,
        };
      },
    },
  ];

  const groupEndpoints = endpoints.filter((e) => e.group === activeGroup);
  const activeSpec =
    endpoints.find((e) => e.id === selectedEndpoint) ||
    groupEndpoints[0] ||
    endpoints[0];

  const handleSelectGroup = (
    grp: "VideoProject" | "ScheduledPost" | "User" | "Functions"
  ) => {
    setActiveGroup(grp);
    const first = endpoints.find((e) => e.group === grp);
    if (first) setSelectedEndpoint(first.id);
  };

  const handleRun = async () => {
    setIsLoading(true);
    try {
      const data = await activeSpec.run();
      setResponseJson(JSON.stringify(data, null, 2));
    } catch (err: any) {
      setResponseJson(JSON.stringify({ error: err.message }, null, 2));
    } finally {
      setIsLoading(false);
    }
  };

  const clientSnippet = `import { apiClient } from "../services/apiClient";

// ${activeSpec.description}
${activeSpec.clientCode}`;

  const handleCopy = () => {
    navigator.clipboard.writeText(clientSnippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const methodBadgeColor = (m: EndpointSpec["method"]) => {
    switch (m) {
      case "GET":
        return "text-[#06B6D4]";
      case "POST":
        return "text-amber-400";
      case "PUT":
        return "text-sky-400";
      case "PATCH":
        return "text-fuchsia-400";
      case "DELETE":
        return "text-rose-400";
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#141419] border border-zinc-800/90 rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono-tabular text-[#06B6D4] uppercase mb-1">
              <Shield className="w-3.5 h-3.5" />
              <span>ADMIN DEVELOPER CONSOLE · VOOM REST API</span>
            </div>
            <h2 className="text-lg font-bold text-white">
              VOOM REST API Explorer — VideoProject, ScheduledPost & User
            </h2>
            <p className="text-xs text-zinc-400 font-mono-tabular mt-0.5">
              Self-hosted Express API · Base URL: /api
            </p>
          </div>

          <button
            onClick={handleRun}
            disabled={isLoading}
            className="px-4 py-2.5 rounded-xl bg-[#06B6D4] hover:bg-[#22d3ee] text-[#0E0E11] font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-[#0E0E11]" />
            <span>{isLoading ? "กำลังเรียก API..." : "Run Endpoint สด"}</span>
          </button>
        </div>

        {/* Fly.io Read-Only MCP Connector Bar for voom-studio-affiliate */}
        <div className="bg-[#0E0E11] border border-zinc-800 rounded-xl p-4 mb-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-mono-tabular">
                <KeyRound className="w-3.5 h-3.5 text-[#06B6D4]" />
                <span className="text-white font-bold">
                  FLY.IO READ-ONLY MCP CONNECTOR (https://mcp.fly.io · App: voom-studio-affiliate)
                </span>
                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                    flyMcpStatus?.connection_status === "Connected"
                      ? "bg-[#06B6D4]/15 text-[#06B6D4] border border-[#06B6D4]/40"
                      : "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                  }`}
                >
                  {flyMcpStatus?.connection_status || "Not Connected"}
                </span>
              </div>
              <p className="text-xs text-zinc-400 font-mono-tabular mt-1">
                Node.js Backend Only · 13 Read-Only Tools · Zero Token/Secret Exposure · Callback:{" "}
                <code className="text-zinc-300">{`${window.location.origin}/api/mcp/fly/callback`}</code>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleFlyMcpVerifyStatus}
                disabled={flyAuthLoading}
                className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer border border-zinc-700"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-[#06B6D4]" />
                <span>Run Diagnostics</span>
              </button>
              <button
                type="button"
                onClick={handleFlyMcpOAuthPopup}
                disabled={flyAuthLoading}
                className="px-3 py-1.5 rounded-lg bg-[#06B6D4] hover:bg-[#22d3ee] text-[#0E0E11] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>OAuth 2.1 Login (Read-Only)</span>
              </button>
            </div>
          </div>

          {/* Read-Only Permission Policy Matrix */}
          <div className="mt-3 pt-3 border-t border-zinc-800/80 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono-tabular">
            <div className="bg-[#141419] border border-zinc-800/80 rounded-lg p-2.5">
              <div className="text-[#06B6D4] font-bold mb-1.5">
                อนุมัติเฉพาะสิทธิ์อ่านข้อมูล (Approved Read-Only Scopes):
              </div>
              <ul className="space-y-1 text-zinc-300">
                <li>• Apps / Machines: <span className="text-[#06B6D4]">Read</span> (<code>apps:read, machines:read</code>)</li>
                <li>• Volumes: <span className="text-[#06B6D4]">Read</span> (<code>volumes:read</code>)</li>
                <li>• Secrets: <span className="text-[#06B6D4]">Read metadata</span> (<code>secrets:read_metadata</code>)</li>
                <li>• Network / Certificates: <span className="text-[#06B6D4]">Read</span> (<code>network:read, certificates:read</code>)</li>
                <li>• Organization: <span className="text-[#06B6D4]">อ่านข้อมูลระบุตัวตน</span> (<code>org:read</code>)</li>
              </ul>
            </div>
            <div className="bg-[#141419] border border-rose-500/20 rounded-lg p-2.5">
              <div className="text-rose-400 font-bold mb-1.5">
                ไม่อนุมัติสิทธิ์ (Blocked Operations — Enforced HTTP 403):
              </div>
              <p className="text-zinc-400 leading-relaxed">
                บล็อกคำสั่ง <span className="text-rose-300">Write</span>,{" "}
                <span className="text-rose-300">Delete</span>,{" "}
                <span className="text-rose-300">Start</span>,{" "}
                <span className="text-rose-300">Stop</span>,{" "}
                <span className="text-rose-300">Restart</span>,{" "}
                <span className="text-rose-300">Deploy</span> และ{" "}
                <span className="text-rose-300">Machine Sensitive Configuration</span> ทั้งหมดในระดับ `.gemini/settings.json` (`excludeTools`) และ Backend Proxy Guard
              </p>
            </div>
          </div>
        </div>

        {/* Entity Group Tabs */}
        <div className="flex flex-wrap items-center gap-2 pb-4 mb-4 border-b border-zinc-800">
          {(["VideoProject", "ScheduledPost", "User", "Functions"] as const).map(
            (grp) => (
              <button
                key={grp}
                type="button"
                onClick={() => handleSelectGroup(grp)}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer border ${
                  activeGroup === grp
                    ? "bg-[#06B6D4] text-[#0E0E11] border-[#06B6D4]"
                    : "bg-[#0E0E11] text-zinc-300 border-zinc-800 hover:border-zinc-700"
                }`}
              >
                <Database className="w-3.5 h-3.5" />
                <span>
                  {grp} ({endpoints.filter((e) => e.group === grp).length})
                </span>
              </button>
            )
          )}
        </div>

        {/* Endpoint Selector Buttons for Active Group */}
        <div className="flex flex-wrap gap-2 mb-6">
          {groupEndpoints.map((ep) => (
            <button
              key={ep.id}
              type="button"
              onClick={() => setSelectedEndpoint(ep.id)}
              className={`px-3 py-2 rounded-xl text-xs font-mono-tabular transition-colors cursor-pointer border ${
                activeSpec.id === ep.id
                  ? "bg-zinc-800 text-white border-[#06B6D4]/60"
                  : "bg-[#0E0E11] text-zinc-400 border-zinc-800 hover:text-zinc-200"
              }`}
            >
              <span className={`font-bold mr-2 ${methodBadgeColor(ep.method)}`}>
                {ep.method}
              </span>
              <span>{ep.path}</span>
            </button>
          ))}
        </div>

        {/* REST Request & Live JSON Response */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-6">
          <div className="lg:col-span-5 bg-[#0E0E11] border border-zinc-800 rounded-xl p-4">
            <div className="flex items-center justify-between text-xs text-zinc-400 mb-3">
              <span className="flex items-center gap-1.5 font-mono-tabular">
                <Code2 className="w-4 h-4 text-[#06B6D4]" />
                <span>VOOM API Client Example</span>
              </span>
              <button
                onClick={handleCopy}
                className="text-zinc-400 hover:text-white flex items-center gap-1 cursor-pointer"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-[#06B6D4]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copied ? "คัดลอกแล้ว" : "Copy"}</span>
              </button>
            </div>
            <pre className="text-xs font-mono-tabular text-zinc-200 overflow-x-auto leading-relaxed">
              {clientSnippet}
            </pre>
          </div>

          <div className="lg:col-span-7 bg-[#0E0E11] border border-zinc-800 rounded-xl p-4">
            <div className="flex items-center justify-between text-xs text-zinc-400 font-mono-tabular mb-3">
              <span>Live Response Payload (JSON)</span>
              <span className="text-[#06B6D4]">
                {activeSpec.method} {activeSpec.path}
              </span>
            </div>
            <pre className="text-xs font-mono-tabular text-[#06B6D4] overflow-x-auto max-h-80 leading-relaxed">
              {responseJson}
            </pre>
          </div>
        </div>

        {/* Entity Schema Reference Table */}
        {activeGroup !== "Functions" && (
          <div className="bg-[#0E0E11] border border-zinc-800 rounded-xl p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-white mb-3">
              <Layers className="w-4 h-4 text-[#06B6D4]" />
              <span>{activeGroup} Schema Specification</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-zinc-800 text-zinc-400 font-mono-tabular">
                    <th className="py-2 px-3">Field</th>
                    <th className="py-2 px-3">Type</th>
                    <th className="py-2 px-3">Required</th>
                    <th className="py-2 px-3">Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 font-mono-tabular">
                  {ENTITY_SCHEMAS[activeGroup].map((row) => (
                    <tr key={row.field} className="hover:bg-zinc-900/40">
                      <td className="py-2 px-3 text-[#06B6D4] font-semibold">
                        {row.field}
                      </td>
                      <td className="py-2 px-3 text-zinc-300">{row.type}</td>
                      <td className="py-2 px-3 text-amber-300">{row.required}</td>
                      <td className="py-2 px-3 text-zinc-400 font-sans">
                        {row.desc}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
