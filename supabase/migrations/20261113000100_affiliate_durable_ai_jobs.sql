-- VOOM Studio Affiliate: durable, tenant-scoped AI job queue.
-- Draft migration only. Do not apply until the dedicated Affiliate Supabase project,
-- owner-auth hardening, backup and rollback plan have been verified.

create table if not exists public.ai_jobs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  idempotency_key text not null,
  job_type text not null check (job_type in (
    'analyze_product',
    'render_video',
    'generate_series',
    'generate_image',
    'generate_audio',
    'ideate_batch'
  )),
  status text not null default 'queued' check (status in (
    'queued', 'running', 'succeeded', 'failed', 'retrying'
  )),
  attempts integer not null default 0 check (attempts >= 0),
  max_attempts integer not null default 3 check (max_attempts between 1 and 10),
  next_retry_at timestamptz,
  locked_at timestamptz,
  locked_by text,
  input_payload jsonb not null default '{}'::jsonb
    check (jsonb_typeof(input_payload) = 'object'),
  output_payload jsonb
    check (output_payload is null or jsonb_typeof(output_payload) = 'object'),
  error text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  constraint ai_jobs_idempotency_owner_unique unique (owner_id, idempotency_key)
);

create index if not exists ai_jobs_claim_idx
  on public.ai_jobs (status, next_retry_at, created_date);

create index if not exists ai_jobs_owner_created_idx
  on public.ai_jobs (owner_id, created_date desc);

alter table public.ai_jobs enable row level security;

drop policy if exists "ai_jobs_select_own" on public.ai_jobs;
create policy "ai_jobs_select_own"
  on public.ai_jobs for select to authenticated
  using (owner_id = (select auth.uid()));

drop policy if exists "ai_jobs_insert_own" on public.ai_jobs;
create policy "ai_jobs_insert_own"
  on public.ai_jobs for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and status = 'queued'
    and attempts = 0
    and locked_at is null
    and locked_by is null
    and output_payload is null
    and error is null
  );

-- No client-side UPDATE or DELETE policy: only trusted server workers may
-- transition job state, write results, or release/reclaim worker leases.
drop policy if exists "ai_jobs_update_own" on public.ai_jobs;
drop policy if exists "ai_jobs_delete_own" on public.ai_jobs;

revoke all on table public.ai_jobs from public, anon;
revoke update, delete on table public.ai_jobs from authenticated;
grant select, insert on table public.ai_jobs to authenticated;
grant all on table public.ai_jobs to service_role;

-- Atomic worker claim: concurrent workers cannot claim the same row.
-- The function is intentionally service-role-only; browser clients cannot claim jobs.
create or replace function public.claim_affiliate_ai_jobs(
  p_limit integer default 10,
  p_lease_seconds integer default 300,
  p_worker_id text default null
)
returns setof public.ai_jobs
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_limit integer := greatest(1, least(coalesce(p_limit, 10), 50));
  v_lease_seconds integer := greatest(30, least(coalesce(p_lease_seconds, 300), 3600));
  v_worker_id text := nullif(left(trim(coalesce(p_worker_id, '')), 128), '');
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'service_role required to claim Affiliate AI jobs'
      using errcode = '42501';
  end if;

  if v_worker_id is null then
    raise exception 'worker_id is required' using errcode = '22023';
  end if;

  -- Do not leave exhausted jobs stuck in running after their final lease expires.
  update public.ai_jobs
     set status = 'failed',
         error = coalesce(error, 'Worker lease expired after maximum attempts'),
         locked_at = null,
         locked_by = null,
         updated_date = now()
   where status = 'running'
     and locked_at < now() - make_interval(secs => v_lease_seconds)
     and attempts >= max_attempts;

  return query
  with candidates as (
    select j.id
      from public.ai_jobs j
     where j.attempts < j.max_attempts
       and (
         (j.status in ('queued', 'retrying')
          and (j.next_retry_at is null or j.next_retry_at <= now()))
         or
         (j.status = 'running'
          and j.locked_at < now() - make_interval(secs => v_lease_seconds))
       )
     order by coalesce(j.next_retry_at, j.created_date), j.created_date
     for update skip locked
     limit v_limit
  )
  update public.ai_jobs j
     set status = 'running',
         attempts = j.attempts + 1,
         locked_at = now(),
         locked_by = v_worker_id,
         error = null,
         updated_date = now()
    from candidates c
   where j.id = c.id
  returning j.*;
end;
$$;

revoke all on function public.claim_affiliate_ai_jobs(integer, integer, text)
  from public, anon, authenticated;
grant execute on function public.claim_affiliate_ai_jobs(integer, integer, text)
  to service_role;
