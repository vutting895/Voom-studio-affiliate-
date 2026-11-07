-- Scope idempotency to the authenticated owner rather than globally across tenants.
-- This prevents one owner's key from blocking another owner's independent request.
-- Fail closed if existing rows already contain duplicate keys within the same owner.

do $$
begin
  if exists (
    select 1 from public.video_projects
    where idempotency_key is not null
    group by owner_id, idempotency_key
    having count(*) > 1
  ) then
    raise exception 'Duplicate video_projects idempotency keys exist within an owner; reconcile rows before applying owner-scoped uniqueness.';
  end if;

  if exists (
    select 1 from public.scheduled_posts
    where idempotency_key is not null
    group by owner_id, idempotency_key
    having count(*) > 1
  ) then
    raise exception 'Duplicate scheduled_posts idempotency keys exist within an owner; reconcile rows before applying owner-scoped uniqueness.';
  end if;

  if exists (
    select 1 from public.media_assets
    where idempotency_key is not null
    group by owner_id, idempotency_key
    having count(*) > 1
  ) then
    raise exception 'Duplicate media_assets idempotency keys exist within an owner; reconcile rows before applying owner-scoped uniqueness.';
  end if;

  if exists (
    select 1 from public.ai_jobs
    group by owner_id, idempotency_key
    having count(*) > 1
  ) then
    raise exception 'Duplicate ai_jobs idempotency keys exist within an owner; reconcile rows before applying owner-scoped uniqueness.';
  end if;
end
$$;

alter table public.video_projects
  drop constraint if exists video_projects_idempotency_key_key;
alter table public.video_projects
  add constraint video_projects_owner_idempotency_key_key
  unique (owner_id, idempotency_key);

alter table public.scheduled_posts
  drop constraint if exists scheduled_posts_idempotency_key_key;
alter table public.scheduled_posts
  add constraint scheduled_posts_owner_idempotency_key_key
  unique (owner_id, idempotency_key);

alter table public.media_assets
  drop constraint if exists media_assets_idempotency_key_key;
alter table public.media_assets
  add constraint media_assets_owner_idempotency_key_key
  unique (owner_id, idempotency_key);

alter table public.ai_jobs
  drop constraint if exists ai_jobs_idempotency_key_key;
alter table public.ai_jobs
  add constraint ai_jobs_owner_idempotency_key_key
  unique (owner_id, idempotency_key);
