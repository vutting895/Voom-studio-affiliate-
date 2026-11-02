-- Tenant-owned snapshot storage foundation.
-- Do not migrate the existing global snapshot automatically: tenant ownership
-- must be explicitly established before any legacy data is assigned.
create table if not exists public.affiliate_tenant_snapshots (
  tenant_id uuid not null references auth.users(id) on delete cascade,
  state_key text not null default 'core_entities'
    check (state_key = 'core_entities'),
  revision bigint not null default 1 check (revision > 0),
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (tenant_id, state_key)
);

alter table public.affiliate_tenant_snapshots enable row level security;

revoke all on table public.affiliate_tenant_snapshots from public, anon;
revoke insert, update, delete on table public.affiliate_tenant_snapshots from authenticated;
grant select on table public.affiliate_tenant_snapshots to authenticated;
grant all on table public.affiliate_tenant_snapshots to service_role;

drop policy if exists "tenant reads own affiliate snapshot"
  on public.affiliate_tenant_snapshots;
create policy "tenant reads own affiliate snapshot"
  on public.affiliate_tenant_snapshots
  for select
  to authenticated
  using ((select auth.uid()) = tenant_id);

-- Writes are server-only and use a compare-and-swap revision. This prevents
-- lost updates across multiple server instances; a stale writer gets SQLSTATE 40001.
create or replace function public.save_affiliate_tenant_snapshot(
  p_tenant_id uuid,
  p_payload jsonb,
  p_expected_revision bigint
)
returns bigint
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_revision bigint;
begin
  if p_tenant_id is null or p_payload is null or p_expected_revision is null
     or p_expected_revision < 0 then
    raise exception 'invalid tenant snapshot arguments'
      using errcode = '22023';
  end if;

  if p_expected_revision = 0 then
    insert into public.affiliate_tenant_snapshots
      (tenant_id, state_key, revision, payload, updated_at)
    values
      (p_tenant_id, 'core_entities', 1, p_payload, now())
    on conflict (tenant_id, state_key) do nothing
    returning revision into v_revision;
  else
    update public.affiliate_tenant_snapshots
       set revision = revision + 1,
           payload = p_payload,
           updated_at = now()
     where tenant_id = p_tenant_id
       and state_key = 'core_entities'
       and revision = p_expected_revision
    returning revision into v_revision;
  end if;

  if v_revision is null then
    raise exception 'tenant snapshot revision conflict'
      using errcode = '40001';
  end if;

  return v_revision;
end;
$$;

revoke all on function public.save_affiliate_tenant_snapshot(uuid, jsonb, bigint)
  from public, anon, authenticated;
grant execute on function public.save_affiliate_tenant_snapshot(uuid, jsonb, bigint)
  to service_role;

comment on table public.affiliate_tenant_snapshots is
  'Tenant-scoped affiliate workspace snapshots. OAuth credentials and provider secrets must never be stored in payload.';
comment on function public.save_affiliate_tenant_snapshot(uuid, jsonb, bigint) is
  'Server-only atomic compare-and-swap write. Pass expected revision 0 only when creating a tenant snapshot.';
