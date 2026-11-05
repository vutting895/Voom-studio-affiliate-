import { authenticatedFetch } from "./apiClient";
import { novaVideoAuth } from "./novaVideoAuth";

const PREFIX = "/api/integrations/nova-video";

async function requestAffiliate<T>(path: string, options: RequestInit = {}): Promise<T> {
  const novaToken = await novaVideoAuth.getAccessToken();
  if (!novaToken) throw new Error("กรุณาเชื่อมต่อบัญชี NOVA ก่อนใช้งาน NOVA Video");
  const headers = new Headers(options.headers);
  headers.set("X-NOVA-Access-Token", novaToken);
  if (options.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const response = await authenticatedFetch(PREFIX + path, { ...options, headers, cache: "no-store" });
  const payload = await response.json().catch(() => ({})) as Record<string, any>;
  if (!response.ok) {
    const detail = response.status === 503 && payload.error === "nova_video_api_not_configured"
      ? "ยังไม่ได้กำหนด URL ของ NOVA Video Worker"
      : payload.error || "NOVA Video request failed (HTTP " + response.status + ")";
    throw new Error(String(detail));
  }
  return payload as T;
}

async function requestStatus<T>(): Promise<T> {
  const response = await authenticatedFetch(PREFIX + "/status", { method: "GET", cache: "no-store" });
  const payload = await response.json().catch(() => ({})) as Record<string, any>;
  if (!response.ok) throw new Error(payload.error || "NOVA Video status unavailable");
  return payload as T;
}

export interface NovaVideoProject {
  id: string;
  title: string;
  description: string;
  status: "active" | "archived";
  created_at: string;
  updated_at: string;
}
export interface NovaVideoJob {
  id: string;
  project_id: string;
  task_type: "video_generation" | "video_analysis" | "video_edit_export";
  status: "blocked_no_free_gpu" | "blocked_worker_unavailable";
  prompt: string;
  execution_mode: "free_only";
  estimated_cost: number;
  created_at: string;
}
export const novaVideoApi = {
  getStatus: () => requestStatus<{
    configured: boolean;
    executionEnabled: false;
    estimatedCost: 0;
    capability: "metadata_only";
  }>(),
  listSkills: () => requestAffiliate<{
    skillCount: number;
    executionEnabled: false;
    estimatedCost: 0;
    skillGroups: unknown[];
  }>("/skills"),
  listProjects: () => requestAffiliate<{ projects: NovaVideoProject[] }>("/projects"),
  createProject: (title: string, description = "") =>
    requestAffiliate<{ project: NovaVideoProject }>("/projects", {
      method: "POST",
      body: JSON.stringify({ title, description }),
    }),
  listJobs: (projectId?: string) =>
    requestAffiliate<{ jobs: NovaVideoJob[]; executionEnabled: false; estimatedCost: 0 }>(
      "/jobs" + (projectId ? "?project_id=" + encodeURIComponent(projectId) : "")
    ),
  createJob: (input: {
    project_id: string;
    task_type: "video_generation" | "video_analysis" | "video_edit_export";
    prompt: string;
    idempotency_key: string;
  }) =>
    requestAffiliate<{
      job: NovaVideoJob;
      executionEnabled: false;
      estimatedCost: 0;
      explanation?: string;
      idempotentReplay?: boolean;
    }>("/jobs", { method: "POST", body: JSON.stringify(input) }),
};
