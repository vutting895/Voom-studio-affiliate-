import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

const migrationPath = path.join(
  process.cwd(),
  "supabase/migrations/20261112070000_affiliate_video_render_worker_lease.sql",
);

test("render worker claim uses row locking and recovers expired leases", async () => {
  const sql = await readFile(migrationPath, "utf8");
  assert.match(sql, /for update skip locked/i);
  assert.match(sql, /status = 'running'[\s\S]*?lease_expires_at <= now\(\)/i);
  assert.match(sql, /attempts < max_attempts/i);
  assert.match(sql, /attempts = jobs\.attempts \+ 1/i);
  assert.match(sql, /lease_expires_at = now\(\) \+ make_interval/i);
});

test("render worker finalization is bound to owner, worker lock, and live lease", async () => {
  const sql = await readFile(migrationPath, "utf8");
  const finalize = sql.split("create or replace function public.finalize_affiliate_video_render_job")[1] ?? "";
  assert.match(finalize, /owner_id = p_owner_id/i);
  assert.match(finalize, /locked_by = p_worker_id/i);
  assert.match(finalize, /lease_expires_at > now\(\)/i);
  assert.match(finalize, /status = 'running'/i);
});

test("worker RPCs are not executable by public client roles", async () => {
  const sql = await readFile(migrationPath, "utf8");
  for (const signature of [
    "claim_affiliate_video_render_jobs(text, integer, integer)",
    "renew_affiliate_video_render_lease(text, text, integer)",
    "finalize_affiliate_video_render_job(text, text, text, text, jsonb, text, timestamptz)",
  ]) {
    const escaped = signature.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    assert.match(
      sql,
      new RegExp("revoke all on function public\\." + escaped + " from public, anon, authenticated", "i"),
    );
    assert.match(
      sql,
      new RegExp("grant execute on function public\\." + escaped + " to service_role", "i"),
    );
  }
});
