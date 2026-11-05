import express from "express";

type ProxyOptions = {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  nodeEnv?: string;
};

const TOKEN_HEADER = "x-nova-access-token";
const MAX_BODY_BYTES = 6_000;
const MAX_RESPONSE_BYTES = 128_000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function resolveNovaVideoApiBaseUrl(
  rawValue = process.env.NOVA_VIDEO_API_BASE_URL || "",
  nodeEnv = process.env.NODE_ENV || "",
): string | null {
  const value = String(rawValue || "").trim();
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null;
    const localHost = ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
    if (url.protocol !== "https:" && !(nodeEnv !== "production" && localHost && url.protocol === "http:")) return null;
    return url.origin;
  } catch {
    return null;
  }
}

function readNovaAccessToken(req: express.Request): string | null {
  const value = String(req.header(TOKEN_HEADER) || "").trim();
  if (!value || value.length > 16_384 || /\\s/.test(value)) return null;
  return value;
}

function validBody(resource: string, body: unknown): body is Record<string, unknown> {
  if (!body || typeof body !== "object" || Array.isArray(body)) return false;
  const allowed = resource === "projects"
    ? new Set(["title", "description"])
    : new Set(["project_id", "task_type", "prompt", "idempotency_key"]);
  return Object.keys(body as Record<string, unknown>).every((key) => allowed.has(key));
}

async function readLimitedResponse(response: Response): Promise<string | null> {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const item = await reader.read();
      if (item.done) break;
      total += item.value.byteLength;
      if (total > MAX_RESPONSE_BYTES) {
        await reader.cancel("response_too_large").catch(() => undefined);
        return null;
      }
      chunks.push(item.value);
    }
  } catch {
    await reader.cancel().catch(() => undefined);
    return null;
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

export function createNovaVideoProxyRouter(options: ProxyOptions = {}): express.Router {
  const router = express.Router();
  const fetchImpl = options.fetchImpl || fetch;
  const nodeEnv = options.nodeEnv ?? process.env.NODE_ENV ?? "";
  const getBaseUrl = () => resolveNovaVideoApiBaseUrl(
    options.baseUrl !== undefined ? options.baseUrl : process.env.NOVA_VIDEO_API_BASE_URL || "",
    nodeEnv,
  );

  router.get("/status", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    return res.json({
      provider: "nova_video_api",
      configured: Boolean(getBaseUrl()),
      executionEnabled: false,
      estimatedCost: 0,
      capability: "metadata_only",
    });
  });

  router.all("/:resource", async (req, res) => {
    const resource = String(req.params.resource || "");
    if (!["skills", "projects", "jobs"].includes(resource)) {
      return res.status(404).json({ error: "nova_video_route_not_found" });
    }
    const allowedMethods = resource === "skills" ? ["GET"] : ["GET", "POST"];
    if (!allowedMethods.includes(req.method)) return res.status(405).json({ error: "method_not_allowed" });

    const baseUrl = getBaseUrl();
    if (!baseUrl) {
      return res.status(503).json({ error: "nova_video_api_not_configured", executionEnabled: false, estimatedCost: 0 });
    }
    const token = readNovaAccessToken(req);
    if (!token) return res.status(401).json({ error: "nova_video_auth_required" });

    let body: Record<string, unknown> | undefined;
    if (req.method === "POST") {
      if (!validBody(resource, req.body)) return res.status(400).json({ error: "nova_video_request_fields_invalid" });
      body = req.body;
      const encoded = JSON.stringify(body);
      if (Buffer.byteLength(encoded, "utf8") > MAX_BODY_BYTES) return res.status(413).json({ error: "nova_video_request_too_large" });

      if (resource === "projects") {
        if (
          typeof body.title !== "string" ||
          body.title.trim().length < 1 ||
          body.title.trim().length > 120 ||
          (body.description !== undefined && (typeof body.description !== "string" || body.description.length > 2_000))
        ) return res.status(400).json({ error: "nova_video_project_invalid" });
      }
      if (resource === "jobs") {
        if (
          typeof body.project_id !== "string" ||
          !UUID_PATTERN.test(body.project_id) ||
          !["video_generation", "video_analysis", "video_edit_export"].includes(String(body.task_type)) ||
          typeof body.prompt !== "string" ||
          body.prompt.length > 4_000 ||
          typeof body.idempotency_key !== "string" ||
          !/^[A-Za-z0-9_-]{12,100}$/.test(body.idempotency_key)
        ) return res.status(400).json({ error: "nova_video_job_invalid" });
      }
    }

    const upstreamUrl = new URL("/api/video/" + resource, baseUrl);
    if (req.method === "GET" && resource === "jobs" && req.query.project_id !== undefined) {
      const projectId = req.query.project_id;
      if (typeof projectId !== "string" || !UUID_PATTERN.test(projectId)) return res.status(400).json({ error: "nova_video_project_id_invalid" });
      upstreamUrl.searchParams.set("project_id", projectId);
    }

    try {
      const upstream = await fetchImpl(upstreamUrl, {
        method: req.method,
        headers: {
          Authorization: "Bearer " + token,
          Accept: "application/json",
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
        cache: "no-store",
        redirect: "manual",
        signal: AbortSignal.timeout(15_000),
      });
      if (upstream.status >= 300 && upstream.status < 400) return res.status(502).json({ error: "nova_video_upstream_redirect_rejected" });
      if (!String(upstream.headers.get("content-type") || "").toLowerCase().includes("application/json")) {
        return res.status(502).json({ error: "nova_video_upstream_response_invalid" });
      }
      const responseBody = await readLimitedResponse(upstream);
      if (responseBody === null) return res.status(502).json({ error: "nova_video_upstream_response_too_large_or_invalid" });
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      return res.status(upstream.status).send(responseBody || "{}");
    } catch {
      return res.status(503).json({ error: "nova_video_api_unavailable", executionEnabled: false, estimatedCost: 0 });
    }
  });

  return router;
}
