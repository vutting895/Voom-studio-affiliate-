# Tenant isolation foundation

## Scope of this change

This foundation introduces a separate tenant-scoped snapshot table and a server-side persistence module. It does **not** switch the running application to multi-tenant mode.

- A tenant identifier must come from a server-verified Supabase Auth user (auth.uid()), never from request JSON, query parameters, or caller-controlled headers.
- Authenticated users can read only the row whose tenant_id equals auth.uid().
- Authenticated browser clients cannot write snapshots directly.
- Server writes use a Postgres compare-and-swap function. A stale revision fails instead of silently overwriting another instance's update.
- OAuth tokens, provider credentials, and secrets must never be placed in snapshot payloads.

## Required integration before enabling tenants

1. Add Supabase Auth verification middleware to every API route that reads or mutates workspace data.
2. Derive the tenant ID exclusively from the verified Auth user and pass it to loadTenantAffiliateState / saveTenantAffiliateState.
3. Remove the global core_entities snapshot and process-global workspace state from request paths; never fall back to the global snapshot when tenant storage is unavailable.
4. Migrate legacy records only after the owner of each record is verified. Do not assign the existing global snapshot to an arbitrary tenant automatically.
5. Add two-user integration tests against a disposable Supabase project: A can read/write A; B can read/write B; A cannot read B; B cannot read A; missing/expired JWT is rejected.
6. Confirm the new table and RPC are explicitly enabled for the Data API if PostgREST is used. Supabase no longer automatically exposes newly created public tables by default.
7. Run Supabase database advisors and inspect grants, policies, function privileges, and the final migration on the target project.

## Release posture

- This migration has not been applied to the connected Supabase project.
- No tenant migration, production API authorization, customer OAuth, token storage, or social publishing is enabled by this change.
- The existing global snapshot must remain unused by any future multi-tenant request path.
- Social OAuth and Auto Publish remain OFF until the complete integration and cross-tenant denial tests pass.
