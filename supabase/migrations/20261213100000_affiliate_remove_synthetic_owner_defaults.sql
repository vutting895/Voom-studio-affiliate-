-- Remove synthetic ownership defaults from Affiliate entity tables.
-- This migration must be reviewed and applied only to the explicitly verified
-- Affiliate Dev/Test database. It does not convert legacy text IDs to UUIDs.
-- Legacy rows using usr_01 require a separately approved data migration.

alter table if exists public.video_projects
  alter column owner_id drop default;

alter table if exists public.scheduled_posts
  alter column owner_id drop default;

alter table if exists public.affiliate_users
  alter column owner_id drop default;

alter table if exists public.marketplace_accounts
  alter column owner_id drop default;

alter table if exists public.social_accounts
  alter column owner_id drop default;

alter table if exists public.media_assets
  alter column owner_id drop default;

alter table if exists public.ai_jobs
  alter column owner_id drop default;

alter table if exists public.automation_rules
  alter column owner_id drop default;

alter table if exists public.audit_logs
  alter column owner_id drop default,
  alter column actor_id drop default;

alter table if exists public.secret_connections
  alter column owner_id drop default;
