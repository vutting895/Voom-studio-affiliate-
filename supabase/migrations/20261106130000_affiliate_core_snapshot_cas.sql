-- Add a monotonically increasing version for compare-and-swap core snapshot writes.
-- This migration is additive. Apply only after the PR is reviewed and a deployment plan is approved.
alter table public.affiliate_state_snapshots
  add column if not exists revision bigint not null default 1
  check (revision >= 1);

comment on column public.affiliate_state_snapshots.revision is
  'Monotonic snapshot version used for cross-process compare-and-swap updates.';
