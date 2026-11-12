-- Affiliate-owned render worker lease and atomic queue claim.
-- This migration is proposed in PR only; it is not applied to any database.

alter table public.ai_jobs
  add column if not exists locked_by text,
  add column if not exists lease_expires_at timestamptz,
  add column if not exists worker_heartbeat_at timestamptz;

create index if not exists idx_ai_jobs_render_video_claim
  on public.ai_jobs (status, next_retry_at, created_date)
  where job_type = 'render_video';

create or replace function public.claim_affiliate_video_render_jobs(
  p_worker_id text,
  p_batch_size integer default 1,
  p_lease_seconds integer default 300
)
returns setof public.ai_jobs
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_worker_id is null or length(btrim(p_worker_id)) < 1 or length(p_worker_id) > 128 then
    raise exception 'p_worker_id must contain 1 to 128 characters';
  end if;
  if p_batch_size is null or p_batch_size < 1 or p_batch_size > 5 then
    raise exception 'p_batch_size must be between 1 and 5';
  end if;
  if p_lease_seconds is null or p_lease_seconds < 30 or p_lease_seconds > 1800 then
    raise exception 'p_lease_seconds must be between 30 and 1800';
  end if;

  -- Exhausted jobs whose worker lease expired must not remain stuck as running.
  update public.ai_jobs
  set status = 'failed',
      error = coalesce(error, 'Worker lease expired after maximum attempts.'),
      locked_at = null,
      locked_by = null,
      lease_expires_at = null,
      worker_heartbeat_at = null,
      updated_date = now()
  where job_type = 'render_video'
    and status = 'running'
    and lease_expires_at is not null
    and lease_expires_at <= now()
    and attempts >= max_attempts;

  return query
  with candidates as (
    select id
    from public.ai_jobs
    where job_type = 'render_video'
      and attempts < max_attempts
      and (
        status = 'queued'
        or (status = 'retrying' and (next_retry_at is null or next_retry_at <= now()))
        or (status = 'running' and lease_expires_at is not null and lease_expires_at <= now())
      )
    order by created_date asc
    limit p_batch_size
    for update skip locked
  )
  update public.ai_jobs as jobs
  set status = 'running',
      attempts = jobs.attempts + 1,
      locked_at = now(),
      locked_by = p_worker_id,
      lease_expires_at = now() + make_interval(secs => p_lease_seconds),
      worker_heartbeat_at = now(),
      next_retry_at = null,
      error = null,
      updated_date = now()
  from candidates
  where jobs.id = candidates.id
  returning jobs.*;
end;
$$;

create or replace function public.renew_affiliate_video_render_lease(
  p_job_id text,
  p_worker_id text,
  p_lease_seconds integer default 300
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  renewed boolean := false;
begin
  if p_job_id is null or length(btrim(p_job_id)) < 1 then
    raise exception 'p_job_id is required';
  end if;
  if p_worker_id is null or length(btrim(p_worker_id)) < 1 or length(p_worker_id) > 128 then
    raise exception 'p_worker_id must contain 1 to 128 characters';
  end if;
  if p_lease_seconds is null or p_lease_seconds < 30 or p_lease_seconds > 1800 then
    raise exception 'p_lease_seconds must be between 30 and 1800';
  end if;

  update public.ai_jobs
  set lease_expires_at = now() + make_interval(secs => p_lease_seconds),
      worker_heartbeat_at = now(),
      updated_date = now()
  where id = p_job_id
    and job_type = 'render_video'
    and status = 'running'
    and locked_by = p_worker_id
    and lease_expires_at > now();

  renewed := found;
  return renewed;
end;
$$;

revoke all on function public.claim_affiliate_video_render_jobs(text, integer, integer) from public, anon, authenticated;
revoke all on function public.renew_affiliate_video_render_lease(text, text, integer) from public, anon, authenticated;
grant execute on function public.claim_affiliate_video_render_jobs(text, integer, integer) to service_role;
grant execute on function public.renew_affiliate_video_render_lease(text, text, integer) to service_role;


-- Ensure the private Affiliate media bucket exists. Existing bucket settings are
-- intentionally not overwritten; operators must inspect an existing bucket
-- before rollout rather than silently changing its visibility or limits.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'voom-media',
  'voom-media',
  false,
  104857600,
  array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm', 'video/quicktime']
)
on conflict (id) do nothing;

-- Finalize/retry using the database clock and the current worker lease. This
-- avoids trusting a worker machine's clock when deciding whether it still owns
-- the job.
create or replace function public.finalize_affiliate_video_render_job(
  p_job_id text,
  p_owner_id text,
  p_worker_id text,
  p_status text,
  p_output_payload jsonb default null,
  p_error text default null,
  p_next_retry_at timestamptz default null
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  changed boolean := false;
begin
  if p_status not in ('succeeded', 'retrying', 'failed') then
    raise exception 'Unsupported render job terminal status';
  end if;
  if p_job_id is null or length(btrim(p_job_id)) < 1
    or p_owner_id is null or length(btrim(p_owner_id)) < 1
    or p_worker_id is null or length(btrim(p_worker_id)) < 1 then
    raise exception 'Job, owner, and worker identifiers are required';
  end if;
  if p_status = 'succeeded' and p_output_payload is null then
    raise exception 'Successful render jobs require output metadata';
  end if;
  if p_status = 'retrying' and p_next_retry_at is null then
    raise exception 'Retrying render jobs require next_retry_at';
  end if;

  update public.ai_jobs
  set status = p_status,
      output_payload = case when p_status = 'succeeded' then p_output_payload else output_payload end,
      error = case when p_status = 'succeeded' then null else left(coalesce(p_error, 'Render worker failed.'), 1000) end,
      next_retry_at = case when p_status = 'retrying' then p_next_retry_at else null end,
      locked_at = null,
      locked_by = null,
      lease_expires_at = null,
      worker_heartbeat_at = null,
      updated_date = now()
  where id = p_job_id
    and owner_id = p_owner_id
    and job_type = 'render_video'
    and status = 'running'
    and locked_by = p_worker_id
    and lease_expires_at > now();

  changed := found;
  return changed;
end;
$$;

revoke all on function public.finalize_affiliate_video_render_job(text, text, text, text, jsonb, text, timestamptz) from public, anon, authenticated;
grant execute on function public.finalize_affiliate_video_render_job(text, text, text, text, jsonb, text, timestamptz) to service_role;
