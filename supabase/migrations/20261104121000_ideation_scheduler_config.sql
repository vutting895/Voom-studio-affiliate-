-- Persist user-configurable ideation scheduler settings.
-- Scheduling and publishing remain disabled; this migration does not enable workers or timers.
alter table public.automation_rules
  add column if not exists custom_niche_keyword text not null default '';
