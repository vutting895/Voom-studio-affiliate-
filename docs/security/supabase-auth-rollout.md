# Supabase Auth rollout and API boundary

## Required runtime configuration

Set these values in the frontend build environment:
- `VITE_SUPABASE_URL`: Supabase project URL.
- `VITE_SUPABASE_PUBLISHABLE_KEY`: Supabase publishable key (or legacy anon key as `VITE_SUPABASE_ANON_KEY`).

Set these values in the server runtime environment:
- `SUPABASE_URL`: same Supabase project URL.
- `SUPABASE_PUBLISHABLE_KEY` or `SUPABASE_ANON_KEY`: public key used only to call Auth's user verification endpoint.
- `SUPABASE_OWNER_USER_ID`: UUID of the single permitted workspace owner, copied from the verified Supabase Auth user record.

Never put a Supabase secret/service_role key in any `VITE_*` variable or browser bundle.

## Login and API flow

1. The frontend signs in through Supabase Auth password grant and stores the returned access/refresh session in browser local storage.
2. Before each API request, the frontend refreshes a session that is within 60 seconds of expiry.
3. The API client attaches `Authorization: Bearer <access_token>` to every application API request.
4. Express validates the token against Supabase Auth `/auth/v1/user`.
5. During this initial migration phase, the verified UUID must equal `SUPABASE_OWNER_USER_ID`. All other authenticated users receive 403.
6. The current global in-memory workspace is therefore not exposed to arbitrary authenticated users.

## API route boundary

- All `/api/*` endpoints require verified Supabase Auth and the configured owner UUID.
- The only temporary unauthenticated API exception is GET `/api/health/persistence`.
- Fly MCP OAuth URL initiation and callback are disabled until the callback validates cryptographically random, one-time state and a trusted redirect-origin allowlist. Do not enable either route before those controls and tests exist.
- Root legacy aliases `/entities/*` and `/functions/*` return HTTP 410 and are not routed to handlers.
- Canonical `/api/entities/*` and `/api/functions/*` remain protected by the API gate.
- Do not add new unauthenticated exceptions without security review.
- Scheduled jobs or machine callers must use a separately designed service-to-service credential; do not exempt them from user auth using a public route.

## Important limitations

This is a single-owner secure transition, not multi-tenant activation. Existing data remains in the legacy global store and is only accessible to the configured owner. Do not onboard additional customers until every request handler uses tenant-scoped persistence and cross-tenant integration tests pass.

## Production runtime requirements

- Build the frontend with `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` as Docker build arguments. These are public values; never use a service-role key here.
- Configure `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `SUPABASE_OWNER_USER_ID` as server-only Fly secrets. Never put secrets in `fly.toml`, GitHub source, build args, or client variables.
- Production startup requires reachable durable Supabase persistence. It does not fall back to local files or in-memory writes.
- The Fly health check is liveness only; it does not prove Auth, database, tenant isolation, or provider integration.
- Use a reviewed GitHub PR for every source change. Runtime Git sync is disabled in production.

## Supabase project configuration still required

- Enable Email/Password provider and configure email confirmation policy.
- Add the deployed frontend origins to Auth URL Configuration (Site URL and Redirect URLs).
- Create/verify the owner account, then set its exact Auth user UUID in `SUPABASE_OWNER_USER_ID`.
- Configure all environment variables in the deployment platform before rollout.
- Do not use service_role or secret keys in the browser.

No Supabase project settings, secrets, deployment environment, or production deployment were changed by this code PR.
