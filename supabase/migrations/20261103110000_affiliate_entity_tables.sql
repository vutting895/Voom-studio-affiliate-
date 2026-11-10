-- Migration: Full Multi-Tenant Entity-Separated Schema, RLS, Storage, Queue & Idempotency (20261103110000)
-- Core Principles:
--   1. Every customer record has `owner_id` (NOT NULL)
--   2. Row-Level Security (RLS) isolates data across accounts (`owner_id = auth.uid()::text` or `service_role`)
--   3. Real OAuth/API tokens are stored server-side only (never in client-exposed tables)
--   4. Media files use Supabase Storage (`voom-media` bucket) with `owner_id` path isolation
--   5. Long-running jobs (`ai_jobs`, `scheduled_posts`) use Queue state + Retry backoff + `idempotency_key`

-- Helper function to resolve current authenticated owner_id from JWT claims
create or replace function public.current_owner_id()
returns text
language sql
stable
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    nullif((current_setting('request.jwt.claims', true)::jsonb ->> 'sub'), '')
  );
$$;

-- 1. video_projects
create table if not exists public.video_projects (
  id text primary key,
  owner_id text not null check (owner_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
  idempotency_key text,
  product_link text not null,
  marketplace text check (marketplace in ('shopee', 'lazada')),
  product_name text,
  brand text,
  price text,
  key_benefits jsonb not null default '[]'::jsonb,
  target_audience text,
  tone text,
  hook text,
  voiceover_text text,
  video_prompt text,
  script_scenes jsonb not null default '[]'::jsonb,
  caption_tiktok text,
  caption_youtube text,
  caption_instagram text,
  caption_facebook text,
  hashtags jsonb not null default '[]'::jsonb,
  video_url text,
  channels jsonb not null default '[]'::jsonb,
  auto_post boolean not null default false check (auto_post = false),
  status text not null default 'analyzing',
  error text,
  is_deleted boolean not null default false,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id text
);

create index if not exists idx_video_projects_owner_created
  on public.video_projects (owner_id, is_deleted, created_date desc);

-- 2. scheduled_posts (Queue with Retry & Idempotency)
create table if not exists public.scheduled_posts (
  id text primary key,
  owner_id text not null check (owner_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
  idempotency_key text,
  project_id text not null,
  product_name text,
  platform text not null check (platform in ('tiktok', 'youtube', 'instagram', 'facebook')),
  caption text,
  video_url text,
  scheduled_at text,
  status text not null default 'needs_connection' check (status in ('queued', 'posted', 'failed', 'needs_connection')),
  published_url text,
  error text,
  attempts integer not null default 0,
  max_attempts integer not null default 3,
  next_retry_at timestamptz,
  is_deleted boolean not null default false,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id text
);

create index if not exists idx_scheduled_posts_owner_created
  on public.scheduled_posts (owner_id, is_deleted, created_date desc);

-- 3. affiliate_users
create table if not exists public.affiliate_users (
  id text primary key,
  owner_id text not null check (owner_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
  email text not null,
  full_name text not null,
  role text not null default 'user' check (role in ('admin', 'user')),
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by_id text
);

-- 4. marketplace_accounts (Affiliate account metadata — no raw secret values)
create table if not exists public.marketplace_accounts (
  id text primary key,
  owner_id text not null check (owner_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
  marketplace text not null check (marketplace in ('shopee', 'lazada')),
  account_name text not null,
  affiliate_id text not null,
  sub_id_tag text not null,
  status text not null default 'disconnected' check (status in ('connected', 'disconnected')),
  app_key_masked text,
  commission_tier text,
  auto_pull_enabled boolean not null default false,
  last_synced_at timestamptz,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  unique (owner_id, marketplace)
);

-- 5. social_accounts (Social OAuth metadata only — tokens stored strictly server-side)
create table if not exists public.social_accounts (
  id text primary key,
  owner_id text not null check (owner_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
  platform text not null check (platform in ('tiktok', 'youtube', 'instagram', 'facebook')),
  account_handle text not null,
  proxy_region text not null default 'TH-BKK',
  status text not null default 'needs_connection' check (status in ('connected', 'needs_connection')),
  daily_limit integer not null default 10,
  posts_today integer not null default 0,
  avatar_url text,
  server_token_ref text,
  last_login_at timestamptz,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);

-- 6. media_assets (Supabase Storage backed files)
create table if not exists public.media_assets (
  id text primary key,
  owner_id text not null check (owner_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
  idempotency_key text,
  project_id text,
  asset_type text not null check (asset_type in ('video', 'image', 'audio', 'workflow_json')),
  file_name text not null,
  mime_type text not null,
  size_bytes bigint not null default 0,
  storage_bucket text not null default 'voom-media',
  storage_path text not null,
  public_url text,
  checksum_sha256 text,
  status text not null default 'uploading' check (status in ('uploading', 'ready', 'failed', 'archived')),
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);

create index if not exists idx_media_assets_owner_created
  on public.media_assets (owner_id, created_date desc);

-- 7. ai_jobs (Long-running AI Queue with Retry & Idempotency)
create table if not exists public.ai_jobs (
  id text primary key,
  owner_id text not null check (owner_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
  idempotency_key text not null,
  job_type text not null check (job_type in ('analyze_product', 'render_video', 'generate_series', 'generate_image', 'generate_audio', 'ideate_batch')),
  status text not null default 'queued' check (status in ('queued', 'running', 'succeeded', 'failed', 'retrying')),
  attempts integer not null default 0,
  max_attempts integer not null default 3,
  next_retry_at timestamptz,
  locked_at timestamptz,
  input_payload jsonb not null default '{}'::jsonb,
  output_payload jsonb,
  error text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);

create index if not exists idx_ai_jobs_owner_status
  on public.ai_jobs (owner_id, status, created_date desc);

-- 8. automation_rules (Auto-Pilot & Scheduler rules — default disabled for safety)
create table if not exists public.automation_rules (
  id text primary key,
  owner_id text not null check (owner_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
  rule_name text not null,
  enabled boolean not null default false check (enabled = false),
  interval_seconds integer not null default 180,
  daily_run_times jsonb not null default '[]'::jsonb,
  batch_size_per_run integer not null default 3,
  sources_enabled jsonb not null default '[]'::jsonb,
  target_channels jsonb not null default '[]'::jsonb,
  auto_publish_immediately boolean not null default false check (auto_publish_immediately = false),
  idempotency_window_seconds integer not null default 300,
  last_run_at timestamptz,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);

-- 9. audit_logs (Immutable security & operation audit trail)
create table if not exists public.audit_logs (
  id text primary key,
  owner_id text not null check (owner_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
  actor_id text not null check (actor_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
  action text not null,
  resource_type text not null,
  resource_id text,
  status text not null check (status in ('allowed', 'blocked', 'succeeded', 'failed')),
  idempotency_key text,
  metadata jsonb not null default '{}'::jsonb,
  created_date timestamptz not null default now()
);

create index if not exists idx_audit_logs_owner_created
  on public.audit_logs (owner_id, created_date desc);

-- 10. secret_connections (Secret connection metadata ONLY — never stores raw secret values)
create table if not exists public.secret_connections (
  id text primary key,
  owner_id text not null check (owner_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
  provider text not null,
  secret_key_name text not null,
  configured boolean not null default false,
  storage_location text not null default 'server_env_only',
  fingerprint_masked text,
  status text not null default 'unconfigured' check (status in ('configured_unverified', 'unconfigured')),
  verification_status text not null default 'not_verified' check (verification_status = 'not_verified'),
  checked_at timestamptz not null default now(),
  last_verified_at timestamptz,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  unique (owner_id, provider, secret_key_name)
);

-- Idempotency is scoped per owner, never globally across tenants.
create unique index if not exists video_projects_owner_idempotency_unique
  on public.video_projects (owner_id, idempotency_key)
  where idempotency_key is not null;
create unique index if not exists scheduled_posts_owner_idempotency_unique
  on public.scheduled_posts (owner_id, idempotency_key)
  where idempotency_key is not null;
create unique index if not exists media_assets_owner_idempotency_unique
  on public.media_assets (owner_id, idempotency_key)
  where idempotency_key is not null;
create unique index if not exists ai_jobs_owner_idempotency_unique
  on public.ai_jobs (owner_id, idempotency_key);
create unique index if not exists affiliate_users_owner_email_unique
  on public.affiliate_users (owner_id, email);

-- Enable RLS across all 10 tables
alter table public.video_projects enable row level security;
alter table public.scheduled_posts enable row level security;
alter table public.affiliate_users enable row level security;
alter table public.marketplace_accounts enable row level security;
alter table public.social_accounts enable row level security;
alter table public.media_assets enable row level security;
alter table public.ai_jobs enable row level security;
alter table public.automation_rules enable row level security;
alter table public.audit_logs enable row level security;
alter table public.secret_connections enable row level security;

-- Tenant Isolation RLS Policies: Users can only access rows where owner_id matches their JWT sub
create policy video_projects_owner_isolation on public.video_projects
  for all to authenticated
  using (owner_id = public.current_owner_id())
  with check (owner_id = public.current_owner_id());

create policy scheduled_posts_owner_isolation on public.scheduled_posts
  for all to authenticated
  using (owner_id = public.current_owner_id())
  with check (owner_id = public.current_owner_id());

create policy affiliate_users_owner_isolation on public.affiliate_users
  for all to authenticated
  using (owner_id = public.current_owner_id())
  with check (owner_id = public.current_owner_id());

create policy marketplace_accounts_owner_isolation on public.marketplace_accounts
  for all to authenticated
  using (owner_id = public.current_owner_id())
  with check (owner_id = public.current_owner_id());

create policy social_accounts_owner_isolation on public.social_accounts
  for all to authenticated
  using (owner_id = public.current_owner_id())
  with check (owner_id = public.current_owner_id());

create policy media_assets_owner_isolation on public.media_assets
  for all to authenticated
  using (owner_id = public.current_owner_id())
  with check (owner_id = public.current_owner_id());

create policy ai_jobs_owner_isolation on public.ai_jobs
  for all to authenticated
  using (owner_id = public.current_owner_id())
  with check (owner_id = public.current_owner_id());

create policy automation_rules_owner_isolation on public.automation_rules
  for all to authenticated
  using (owner_id = public.current_owner_id())
  with check (owner_id = public.current_owner_id());

create policy audit_logs_owner_isolation on public.audit_logs
  for select to authenticated
  using (owner_id = public.current_owner_id());

create policy secret_connections_owner_isolation on public.secret_connections
  for select to authenticated
  using (owner_id = public.current_owner_id());

-- No client role accesses these tables directly; the server authenticates owners and
-- applies owner_id filters before using the server-only service_role key.
revoke all on table public.video_projects, public.scheduled_posts, public.affiliate_users,
  public.marketplace_accounts, public.social_accounts, public.media_assets,
  public.ai_jobs, public.automation_rules, public.audit_logs, public.secret_connections
  from public, anon, authenticated;

-- Audit records are append-only for the application service role.
revoke all on table public.audit_logs from service_role;
grant select, insert on table public.audit_logs to service_role;

-- Grant server-side control to service_role for mutable domain tables.

grant all on table public.video_projects to service_role;
grant all on table public.scheduled_posts to service_role;
grant all on table public.affiliate_users to service_role;
grant all on table public.marketplace_accounts to service_role;
grant all on table public.social_accounts to service_role;
grant all on table public.media_assets to service_role;
grant all on table public.ai_jobs to service_role;
grant all on table public.automation_rules to service_role;
grant all on table public.secret_connections to service_role;
