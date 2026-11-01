import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";

type ExportPayload = {
  videoProjects: unknown[];
  scheduledPosts: unknown[];
  users: unknown[];
};

const [inputPath, ...flags] = process.argv.slice(2);
const apply = flags.includes("--apply");
const replaceExisting = flags.includes("--replace-existing");

if (!inputPath) {
  throw new Error(
    "Usage: npm run migrate:base44-export -- <canonical-export.json> [--apply] [--replace-existing]"
  );
}

const raw = await readFile(inputPath, "utf8");
const parsed = JSON.parse(raw) as Partial<ExportPayload>;

for (const key of ["videoProjects", "scheduledPosts", "users"] as const) {
  if (!Array.isArray(parsed[key])) {
    throw new Error(`Invalid export: ${key} must be an array`);
  }
}

const snapshot = {
  videoProjects: parsed.videoProjects!,
  scheduledPosts: parsed.scheduledPosts!,
  users: parsed.users!,
  deletedVideoProjects: [],
  deletedScheduledPosts: [],
};

const checksum = createHash("sha256").update(raw).digest("hex");
console.log(
  JSON.stringify(
    {
      mode: apply ? "apply" : "dry-run",
      checksum_sha256: checksum,
      counts: {
        videoProjects: snapshot.videoProjects.length,
        scheduledPosts: snapshot.scheduledPosts.length,
        users: snapshot.users.length,
      },
    },
    null,
    2
  )
);

if (!apply) {
  console.log("Dry run only. Re-run with --apply to write this snapshot.");
  process.exit(0);
}

const supabaseUrl = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
if (!supabaseUrl || !serviceRoleKey) {
  throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required");
}

const endpoint = `${supabaseUrl}/rest/v1/affiliate_state_snapshots`;
const authHeaders = {
  apikey: serviceRoleKey,
  Authorization: `Bearer ${serviceRoleKey}`,
  "Content-Type": "application/json",
};

const existingResponse = await fetch(
  `${endpoint}?state_key=eq.core_entities&select=payload`,
  { headers: authHeaders, cache: "no-store" }
);
if (!existingResponse.ok) {
  throw new Error(`Unable to inspect existing state (HTTP ${existingResponse.status})`);
}

const existingRows = (await existingResponse.json()) as Array<{ payload?: ExportPayload }>;
const existing = existingRows[0]?.payload;
const existingCount =
  (existing?.videoProjects?.length || 0) +
  (existing?.scheduledPosts?.length || 0) +
  (existing?.users?.length || 0);

if (existingCount > 0 && !replaceExisting) {
  throw new Error(
    "Existing Affiliate data was found. Refusing to overwrite; use --replace-existing only after backing up and reviewing it."
  );
}

const writeResponse = await fetch(`${endpoint}?on_conflict=state_key`, {
  method: "POST",
  headers: {
    ...authHeaders,
    Prefer: "resolution=merge-duplicates,return=minimal",
  },
  body: JSON.stringify([
    {
      state_key: "core_entities",
      payload: snapshot,
      updated_at: new Date().toISOString(),
    },
  ]),
});

if (!writeResponse.ok) {
  throw new Error(`Import failed (HTTP ${writeResponse.status})`);
}

console.log("Import completed. Verify the imported counts before enabling production traffic.");
