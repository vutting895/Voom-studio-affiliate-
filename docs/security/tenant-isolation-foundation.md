# Tenant isolation foundation

## Scope of this change

This foundation introduces tenant-owned snapshot storage and server-side Supabase Auth verification primitives. It does **not** switch the running application to multi-tenant mode.

- A tenant identifier must come from a server-verified Supabase Auth user, never from request JSON, query parameters, caller-controlled headers, or user-editable metadata.
- The Auth helper verifies each bearer token against the Supabase Auth `/auth/v1/user` endpoint; it does not trust decoded JWT payloads or client session user objects.
- Anonymous Auth users are rejected as workspace tenants.
- Authenticated users can read only the row whose `tenant_id` equals `auth.uid()`.
- Authenticated browser clients cannot write snapshots directly.
- Server writes use a Postgres compare-and-swap function. A stale revision fails instead of silently overwriting another instance's update.
- OAuth tokens, provider credentials, and secrets must never be placed in snapshot payloads.

## Required integration before enabling tenants

1. Add `requireSupabaseAuth` to every protected API route, including entity CRUD, AI generation, scheduler, and admin/operations endpoints. Keep only explicitly designed health checks and OAuth callback routes public.
2. Derive the tenant ID exclusively from `req.tenantId` assigned by the middleware and pass it to `loadTenantAffiliateState` / `saveTenantAffiliateState`.
3. Do not mount the middleware only on `/api` while leaving equivalent `/entities` or `/functions` aliases unprotected.
4. Switch the frontend to send a valid Supabase access token before enabling the protected API routes.
5. Remove the global `core_entities` snapshot and process-global workspace state from request paths; never fall back to the global snapshot when tenant storage is unavailable.
6. Migrate legacy records only after the owner of each record is verified. Do not assign the existing global snapshot to an arbitrary tenant automatically.
7. Add two-user integration tests against a disposable Supabase project: A can read/write A; B can read/write B; A cannot read B; B cannot read A; missing/expired JWT is rejected.
8. Confirm the new table and RPC are explicitly enabled for the Data API if PostgREST is used. New public tables are not automatically exposed by default.
9. Run Supabase database advisors and inspect grants, policies, function privileges, and the final migration on the target project.

## Release posture

- This migration has not been applied to the connected Supabase project.
- The Auth middleware is implemented and unit-tested but is not mounted on routes yet; mounting it before frontend token propagation would break existing clients.
- No tenant migration, production API authorization, customer OAuth, token storage, or social publishing is enabled by this change.
- The existing global snapshot must remain unused by any future tenant-scoped request path.
- Social OAuth and Auto Publish remain OFF until the complete integration and cross-tenant denial tests pass.
