import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import {
  insertAffiliateEntityRowIfAbsent,
  resetAffiliatePersistenceStateForTests,
} from "../server/affiliatePersistence.ts";
import {
  registerV2DomainRoutes,
  type V2DomainRouteContext,
} from "../server/v2DomainRoutes.ts";

const originalFetch = globalThis.fetch;
const originalUrl = process.env.SUPABASE_URL;
const originalKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const originalNodeEnv = process.env.NODE_ENV;
const ownerId = "11111111-1111-4111-8111-111111111111";

type EntityRow = Record<string, any>;
const tables = new Map<string, EntityRow[]>();
let failWrites = false;

function mockSupabaseFetch(): typeof fetch {
  return (async (input, init) => {
    const url = new URL(String(input));
    const table = url.pathname.split("/").pop() || "";
    const rows = tables.get(table) || [];

    if (init?.method === "POST") {
      if (failWrites) return new Response("Unavailable", { status: 503 });
      const incoming = JSON.parse(String(init.body || "[]")) as EntityRow[];
      const next = [...rows];
      const conflictTarget = url.searchParams.get("on_conflict");
      for (const item of incoming) {
        const index = next.findIndex((row) =>
          conflictTarget === "owner_id,idempotency_key"
            ? row.owner_id === item.owner_id &&
              row.idempotency_key === item.idempotency_key
            : row.id === item.id
        );
        if (index >= 0) {
          const prefer = (init.headers as Record<string, string> | undefined)?.Prefer || "";
          if (prefer.includes("ignore-duplicates")) continue;
          next[index] = { ...next[index], ...item };
        } else {
          next.push(item);
        }
      }
      tables.set(table, next);
      return new Response(null, { status: 204 });
    }

    const owner = url.searchParams.get("owner_id")?.replace(/^eq\./, "");
    const id = url.searchParams.get("id")?.replace(/^eq\./, "");
    const idempotencyKey = url.searchParams
      .get("idempotency_key")
      ?.replace(/^eq\./, "");
    let selected = rows.filter((row) => !owner || row.owner_id === owner);
    if (id) selected = selected.filter((row) => row.id === id);
    if (idempotencyKey) {
      selected = selected.filter((row) => row.idempotency_key === idempotencyKey);
    }
    if (url.searchParams.has("limit")) {
      selected = selected.slice(0, Number(url.searchParams.get("limit")));
    }
    return new Response(JSON.stringify(selected), { status: 200 });
  }) as typeof fetch;
}

function makeContext(): V2DomainRouteContext {
  return {
    getVideoProjects: () => [],
    getScheduledPosts: () => [],
    getUsers: () => [],
    getMarketplaceAccounts: () => ({}),
    getPulledAffiliateProducts: () => [],
    getAutoPilotState: () => ({ enabled: false }),
    getIdeationScheduleState: () => ({}),
    executeContentIdeationBatch: async () => ({
      created_projects: [],
      created_posts: [],
    }),
  };
}

type Handler = (req: any, res: any) => unknown;

function makeRouter() {
  const handlers = new Map<string, Handler>();
  const app = {
    get(path: string | string[], handler: Handler) {
      for (const item of Array.isArray(path) ? path : [path]) {
        handlers.set(`GET ${item}`, handler);
      }
    },
    post(path: string | string[], handler: Handler) {
      for (const item of Array.isArray(path) ? path : [path]) {
        handlers.set(`POST ${item}`, handler);
      }
    },
  };
  registerV2DomainRoutes(app as any, makeContext());
  return handlers;
}

async function invoke(
  handlers: Map<string, Handler>,
  method: string,
  path: string,
  body: EntityRow = {},
  params: EntityRow = {},
  headers: EntityRow = {},
  requestOwnerId = ownerId
) {
  const handler = handlers.get(`${method} ${path}`);
  assert.ok(handler, `Missing handler: ${method} ${path}`);
  const response: { statusCode: number; body?: any } = { statusCode: 200 };
  const res = {
    status(code: number) {
      response.statusCode = code;
      return this;
    },
    json(value: any) {
      response.body = value;
      return this;
    },
  };
  await handler(
    { tenantId: requestOwnerId, params, headers, body, query: {}, path },
    res
  );
  return response;
}

afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalUrl === undefined) delete process.env.SUPABASE_URL;
  else process.env.SUPABASE_URL = originalUrl;
  if (originalKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  else process.env.SUPABASE_SERVICE_ROLE_KEY = originalKey;
  if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = originalNodeEnv;
  resetAffiliatePersistenceStateForTests();
  tables.clear();
  failWrites = false;
});

test("AI jobs and media metadata survive a fresh route registry using Supabase as source of truth", async () => {
  process.env.NODE_ENV = "test";
  process.env.SUPABASE_URL = "https://affiliate-test.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "integration-test-service-role";
  resetAffiliatePersistenceStateForTests();
  globalThis.fetch = mockSupabaseFetch();

  const firstRouter = makeRouter();
  const createdJob = await invoke(
    firstRouter,
    "POST",
    "/api/ai/jobs",
    { job_type: "analyze_product", input_payload: { product_id: "p1" } },
    {},
    { "idempotency-key": "job-once" }
  );
  assert.equal(createdJob.statusCode, 201);

  const createdMedia = await invoke(
    firstRouter,
    "POST",
    "/api/media",
    { file_name: "review.mp4", size_bytes: 1234 },
    {},
    { "idempotency-key": "media-once" }
  );
  assert.equal(createdMedia.statusCode, 201);
  assert.equal(createdMedia.body.upload_implemented, false);
  assert.equal(createdMedia.body.asset.status, "uploading");
  assert.equal(createdMedia.body.asset.public_url, "");
  assert.equal(createdMedia.body.asset.checksum_sha256, null);

  const secondRouter = makeRouter();
  const jobs = await invoke(secondRouter, "GET", "/api/ai/jobs");
  assert.equal(jobs.statusCode, 200);
  assert.equal(jobs.body.jobs.length, 1);
  assert.equal(jobs.body.jobs[0].id, createdJob.body.job.id);

  const assets = await invoke(secondRouter, "GET", "/api/media");
  assert.equal(assets.statusCode, 200);
  assert.equal(assets.body.assets.length, 1);
  assert.equal(assets.body.assets[0].id, createdMedia.body.asset.id);

  const replay = await invoke(
    secondRouter,
    "POST",
    "/api/ai/jobs",
    { job_type: "analyze_product" },
    {},
    { "idempotency-key": "job-once" }
  );
  assert.equal(replay.statusCode, 200);
  assert.equal(replay.body.idempotent_replay, true);
});

test("concurrent requests with the same AI idempotency key return one canonical persisted job", async () => {
  process.env.NODE_ENV = "production";
  process.env.SUPABASE_URL = "https://affiliate-test.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "integration-test-service-role";
  resetAffiliatePersistenceStateForTests();
  globalThis.fetch = mockSupabaseFetch();

  const router = makeRouter();
  const [first, second] = await Promise.all([
    invoke(
      router,
      "POST",
      "/api/ai/jobs",
      { job_type: "analyze_product", input_payload: { request: "same" } },
      {},
      { "idempotency-key": "concurrent-key" }
    ),
    invoke(
      router,
      "POST",
      "/api/ai/jobs",
      { job_type: "analyze_product", input_payload: { request: "same" } },
      {},
      { "idempotency-key": "concurrent-key" }
    ),
  ]);

  assert.deepEqual([first.statusCode, second.statusCode].sort(), [200, 201]);
  assert.equal(first.body.job.id, second.body.job.id);
  assert.equal(tables.get("ai_jobs")?.length, 1);
});

test("idempotent insert targets the database unique key and ignores duplicate writes", async () => {
  process.env.SUPABASE_URL = "https://affiliate-test.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "integration-test-service-role";
  resetAffiliatePersistenceStateForTests();
  let requestUrl = "";
  let prefer = "";
  globalThis.fetch = (async (input, init) => {
    requestUrl = String(input);
    prefer = String((init?.headers as Record<string, string> | undefined)?.Prefer || "");
    return new Response(null, { status: 204 });
  }) as typeof fetch;

  const saved = await insertAffiliateEntityRowIfAbsent(
    "ai_jobs",
    {
      id: "job_1",
      owner_id: ownerId,
      idempotency_key: "owner:once",
      job_type: "analyze_product",
      status: "queued",
      input_payload: {},
    },
    ownerId
  );

  assert.equal(saved, true);
  assert.match(requestUrl, /ai_jobs\?on_conflict=owner_id,idempotency_key$/);
  assert.match(prefer, /resolution=ignore-duplicates/);
});


test("the same idempotency key is independent across owners for AI jobs and media assets", async () => {
  process.env.NODE_ENV = "production";
  process.env.SUPABASE_URL = "https://affiliate-test.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "integration-test-service-role";
  resetAffiliatePersistenceStateForTests();
  globalThis.fetch = mockSupabaseFetch();

  const otherOwnerId = "22222222-2222-4222-8222-222222222222";
  const router = makeRouter();

  const firstJob = await invoke(
    router,
    "POST",
    "/api/ai/jobs",
    { job_type: "analyze_product" },
    {},
    { "idempotency-key": "shared-job-key" },
    ownerId
  );
  const secondJob = await invoke(
    router,
    "POST",
    "/api/ai/jobs",
    { job_type: "analyze_product" },
    {},
    { "idempotency-key": "shared-job-key" },
    otherOwnerId
  );
  assert.equal(firstJob.statusCode, 201);
  assert.equal(secondJob.statusCode, 201);
  assert.notEqual(firstJob.body.job.id, secondJob.body.job.id);

  const firstOwnerJobs = await invoke(router, "GET", "/api/ai/jobs", {}, {}, {}, ownerId);
  const secondOwnerJobs = await invoke(router, "GET", "/api/ai/jobs", {}, {}, {}, otherOwnerId);
  assert.equal(firstOwnerJobs.body.jobs.length, 1);
  assert.equal(secondOwnerJobs.body.jobs.length, 1);
  assert.equal(firstOwnerJobs.body.jobs[0].owner_id, ownerId);
  assert.equal(secondOwnerJobs.body.jobs[0].owner_id, otherOwnerId);

  const firstMedia = await invoke(
    router,
    "POST",
    "/api/media",
    { file_name: "first.mp4" },
    {},
    { "idempotency-key": "shared-media-key" },
    ownerId
  );
  const secondMedia = await invoke(
    router,
    "POST",
    "/api/media",
    { file_name: "second.mp4" },
    {},
    { "idempotency-key": "shared-media-key" },
    otherOwnerId
  );
  assert.equal(firstMedia.statusCode, 201);
  assert.equal(secondMedia.statusCode, 201);
  assert.notEqual(firstMedia.body.asset.id, secondMedia.body.asset.id);

  const firstOwnerMedia = await invoke(router, "GET", "/api/media", {}, {}, {}, ownerId);
  const secondOwnerMedia = await invoke(router, "GET", "/api/media", {}, {}, {}, otherOwnerId);
  assert.equal(firstOwnerMedia.body.assets.length, 1);
  assert.equal(secondOwnerMedia.body.assets.length, 1);
  assert.equal(firstOwnerMedia.body.assets[0].owner_id, ownerId);
  assert.equal(secondOwnerMedia.body.assets[0].owner_id, otherOwnerId);
});

test("AI job writes fail closed when the persistent database rejects the write", async () => {
  process.env.NODE_ENV = "production";
  process.env.SUPABASE_URL = "https://affiliate-test.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "integration-test-service-role";
  resetAffiliatePersistenceStateForTests();
  globalThis.fetch = mockSupabaseFetch();
  failWrites = true;

  const router = makeRouter();
  const response = await invoke(
    router,
    "POST",
    "/api/ai/jobs",
    { job_type: "analyze_product" },
    {},
    { "idempotency-key": "write-fail" }
  );

  assert.equal(response.statusCode, 503);
  assert.equal(response.body.code, "PERSISTENCE_UNAVAILABLE");
  assert.equal(tables.get("ai_jobs")?.length || 0, 0);
});
