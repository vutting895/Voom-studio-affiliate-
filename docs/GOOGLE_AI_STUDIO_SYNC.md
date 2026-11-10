# VOOM Studio Affiliate — Google AI Studio Handoff

**Repository:** https://github.com/vutting895/Voom-studio-affiliate-  
**Snapshot date:** 2026-11-09  
**Status:** Historical handoff; NOT production-ready and NOT evidence of a live deployment.

> **Supersedes earlier readiness language in this document.** Earlier demo metrics, sample social accounts, sample campaign rows, feature badges, and statements such as “Production Ready” or “Full-Stack Integration Verified” were not proof of real provider data, durable persistence, or a deployed production runtime. Do not use those values or claims for business decisions.

## Current source-of-truth rules

- GitHub `main` is the source of truth for Affiliate.
- Implement changes on feature branches and through pull requests only.
- Keep Affiliate's repository, CI, secrets, Supabase objects, API contracts, and deployment separate from NOVA. Any NOVA integration must cross an explicit API boundary.
- Do not merge, deploy, alter production database schema/grants/RLS, change secrets, activate OAuth, enable publishing/Auto-Pilot, or call paid providers without separate authorization.

## Current application state

- Frontend: React + TypeScript + Vite.
- Backend: Node.js + Express.
- Persistence integration: Supabase server-side adapter exists in source; production schema, grants, RLS, migrations, owner mapping, backup, and restore still require independent verification.
- Startup data: business and demo collections should be empty until records are loaded from authenticated, owner-scoped APIs.
- Product catalog: empty until an authenticated marketplace product source is implemented.
- Dashboard and Analytics: no fabricated GMV, commissions, clicks, conversion, or trend values. Metrics remain unavailable until backed by verified API responses.
- Social accounts: render only channel records returned by the server. A channel status does not by itself prove publishing permission.
- Publishing: disabled by default. No OAuth/publishing flow should be treated as production-enabled.
- Campaigns: no durable campaign API is verified. A newly composed campaign in the current UI is a session-only draft.
- Video rendering: production provider, compute capacity, output storage, and end-to-end rendering are not verified.
- Kaggle: API job/artifact integration is not a substitute for validated production analytics or inference.

## Development commands

```bash
npm install
npm run dev
npm run lint
npm test
npm run build
docker build -t voom-studio-affiliate:local .
```

These commands describe how to run checks. They do not assert that checks have passed. Preserve exact commit SHA, run ID, complete job steps, and logs when reporting validation.

## Security and data handling

- Keep `SUPABASE_SERVICE_ROLE_KEY`, Gemini credentials, OAuth client secrets, and provider tokens server-side only.
- Derive tenant ownership from verified authentication context; never trust client-supplied `owner_id`.
- Do not create placeholder provider accounts, sample products, fake follower counts, fabricated commissions, or pretend published URLs.
- Do not apply migrations until the exact SQL, migration ledger, cross-project object impact, RLS policies, grants, backup, and rollback have been reviewed and separately approved.
- Never modify NOVA or MT5-owned objects in the shared Supabase project from Affiliate work.

## Production readiness gates

1. Inspectable exact-head CI: typecheck, unit/integration/safety tests, frontend build, Docker build.
2. Independent security review and cross-tenant denial tests.
3. Verified Supabase schema and migration state, with backup/restore and rollback evidence.
4. Authenticated staging tests for core API routes and durable persistence after restart.
5. Verified provider integration using authorized test accounts; publishing remains off until separate approval.
6. Exact deployment SHA, authenticated health/readiness, logs/monitoring, restart survival, and restore proof.

## Current work tracking

Use [Issue #18 — Production Readiness](https://github.com/vutting895/Voom-studio-affiliate-/issues/18) as the readiness tracker and the active PR descriptions for current SHA/CI/review evidence. A CI run that fails before any job steps are recorded is runner infrastructure evidence—not a source-code test pass or source-code failure.
