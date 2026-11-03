# Supabase Auth rollout and production runtime checklist

## Public browser build configuration

The frontend requires these public values at build time:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

For Docker builds, pass only these public configuration values as build arguments. They are embedded in the browser bundle and are not secrets. The Fly config declares empty `[build.args]` placeholders; supply the actual public values at deploy time:

```sh
fly deploy \
  --build-arg VITE_SUPABASE_URL="$VITE_SUPABASE_URL" \
  --build-arg VITE_SUPABASE_PUBLISHABLE_KEY="$VITE_SUPABASE_PUBLISHABLE_KEY"
```

The values must be available in the shell performing the build. Fly runtime `[env]` values and `fly secrets` are not supplied to the image build. Never pass `SUPABASE_SERVICE_ROLE_KEY`, OAuth client secrets, access tokens, or any other secret as a build argument or `VITE_*` variable.

## Server-only runtime configuration

Configure through the hosting provider's secret/environment manager only:

- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_OWNER_USER_ID`
- `GEMINI_API_KEY` only if an AI provider feature is explicitly enabled

Do not commit actual values to GitHub or display them in logs, diagnostics, or browser code.

## Runtime safety gates

- Production core snapshot reads and writes fail closed if Supabase is missing, rejects credentials, or is unavailable.
- Production entity mutations fail with HTTP 503 when durable persistence is not configured.
- Runtime Git synchronization is disabled; source changes must use reviewed GitHub pull requests.
- The public `/healthz` endpoint is a liveness probe only. `/api/health/persistence` separately reports database readiness.
- Ideation execution, scheduler run-now, pipeline export without verified media, social OAuth, and auto-publishing remain disabled until real provider/runtime integrations are implemented and reviewed.
- Series generation creates script-only drafts from explicitly supplied product facts. Product details remain user-supplied and unverified; no video asset or view estimate is claimed.

## Scope limitation

The current workspace gate is an interim single-owner boundary. It is not proof of multi-tenant readiness. Do not onboard additional customers until every live API handler has tenant-scoped persistence and cross-tenant integration coverage.
