-- Applied to Supabase project rovhmjeowracayicbqij as migration
-- affiliate_core_state_persistence (20261101124123).
-- Keep this table server-only: do not expose OAuth tokens or provider secrets here.

create table if not exists public.affiliate_state_snapshots (
  state_key text primary key check (state_key = 'core_entities'),
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.affiliate_state_snapshots enable row level security;
revoke all on table public.affiliate_state_snapshots from public, anon, authenticated;
grant all on table public.affiliate_state_snapshots to service_role;

comment on table public.affiliate_state_snapshots is
  'Private server-side durable snapshot for VOOM Studio Affiliate core entities. Never store OAuth tokens or provider secrets here.';
