# VOOM Studio Affiliate

Affiliate content workspace under active development. This repository is the source of truth for the Affiliate project.

**Current readiness: NOT production-ready.** UI presence, a configured Docker/Fly file, or a green static check does not prove that the application is deployed, connected to production data, or safe for publishing.

## Current verified behavior

- React + TypeScript + Vite frontend and Express API server.
- Supabase server-side persistence integration exists in code. Production use requires valid server-side credentials and a verified owner identity.
- Local development and first boot start with empty business data. No synthetic projects, products, users, channels, campaigns, media, automation rules, audit events, or Kaggle jobs should be presented as real records.
- The Product Catalog displays an empty state until a verified marketplace data source is available.
- Dashboard and Analytics show unavailable values until the API returns actual metrics.
- Social account cards are derived from the server's channel-status response. Publishing remains disabled by default.
- The Social Publishing Calendar displays scheduled-post records returned by the API; it does not invent a schedule.
- Campaign records are not yet durably persisted. A campaign created in the current UI is a session-only draft and is lost on reload.

## Known blockers

| Area | Current state |
| --- | --- |
| Marketplace product ingestion | No authenticated Shopee/Lazada product-import endpoint is verified |
| Social OAuth and publishing | Provider credentials, scopes, token storage, and end-to-end publishing are unverified; publishing stays disabled |
| Campaign persistence | No durable Campaign API is verified |
| Analytics | Real provider/transaction data source is not yet verified |
| AI video rendering | A production rendering provider/runtime is not verified |
| Supabase production schema | Required table/RLS/grant/migration state requires separate review and verification |
| Runtime | No current Fly deployment SHA, authenticated health, restart-survival, or backup/restore proof is documented |
| CI | GitHub Actions currently fails before recording job steps in the connected runner environment; no test/build pass can be inferred from those runs |

## Development

Requirements: Node.js 22+ and npm.

```bash
npm install
npm run dev
```

The Vite/Express development server starts from `server.ts`.

Validation commands:

```bash
npm run lint
npm test
npm run build
docker build -t voom-studio-affiliate:local .
```

A command listed here is a validation instruction, not evidence that it has passed in the current environment. Record the exact commit SHA and complete output for each run.

## Environment configuration

Start from `.env.example`. Configure only the values required for the feature being tested.

- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `SUPABASE_OWNER_USER_ID` are server-side settings. Never expose the service-role key in Vite variables or browser code.
- `GEMINI_API_KEY` is a server-side AI credential when an AI route is implemented and enabled.
- Marketplace and social provider credentials are not permission to enable OAuth or publishing. Verify callback URLs, scopes, tenant binding, token storage, revocation, and provider terms before enabling a provider.
- Never commit real secrets. Do not paste tokens into issue comments, source files, prompts, or logs.

## Safety defaults

- `auto_post=false`; no automatic publishing.
- No production DB migration, schema/grant/RLS change, OAuth activation, provider call, or deployment is authorized by a code-only change.
- All writes must be scoped to a verified authenticated owner. Client-supplied `owner_id` is not trusted.
- Do not replace missing provider data with demo values or present estimated metrics as actual performance.
- Keep Affiliate APIs, data, CI, secrets, and deployment separate from the NOVA repository. Any integration must use an explicit API contract.

## Release gate

Do not mark the project production-ready until all of the following have evidence on the exact release candidate:

1. Exact-head typecheck, unit/integration/safety tests, frontend build, and Docker build pass with inspectable logs.
2. Independent security review covers authentication, tenant isolation, RLS, storage, secrets, and provider callbacks.
3. Supabase schema, migration history, grants, policies, backup, and rollback are reviewed and verified without touching NOVA/MT5-owned objects.
4. Authenticated API tests prove owner access and cross-tenant denial.
5. Real provider integrations are verified with test accounts and remain opt-in; publishing remains off until separately approved.
6. Runtime deployment SHA, health/readiness, restart persistence, observability, and restore procedure are demonstrated.

## Repository workflow

- Source of truth: https://github.com/vutting895/Voom-studio-affiliate-
- Work through feature branches and pull requests.
- Never commit directly to `main`, force-push, or merge around required checks/reviews.
- Keep PR descriptions current with base/head SHAs, exact CI run IDs, review status, changed files, and unverified areas.
