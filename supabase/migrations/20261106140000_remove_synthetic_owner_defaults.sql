-- Remove the legacy synthetic owner fallback from all tenant-owned tables.
-- Callers must now provide the authenticated owner_id explicitly; NOT NULL rejects omissions.
alter table public.video_projects alter column owner_id drop default;
alter table public.scheduled_posts alter column owner_id drop default;
alter table public.affiliate_users alter column owner_id drop default;
alter table public.marketplace_accounts alter column owner_id drop default;
alter table public.social_accounts alter column owner_id drop default;
alter table public.media_assets alter column owner_id drop default;
alter table public.ai_jobs alter column owner_id drop default;
alter table public.automation_rules alter column owner_id drop default;
alter table public.audit_logs alter column owner_id drop default;
alter table public.secret_connections alter column owner_id drop default;
alter table public.audit_logs alter column actor_id drop default;

comment on column public.video_projects.owner_id is 'Authenticated owner identity; no synthetic default is permitted.';
comment on column public.audit_logs.actor_id is 'Authenticated actor identity; no synthetic default is permitted.';
