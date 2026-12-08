# VOOM Studio Affiliate Python Automation Migration

Status: design proposal; no runtime, secrets, deployment, publishing, OAuth, or workflow changes are authorized by this document.

## Decision

Use a hybrid model:
- Python services handle approved long-running data and AI preparation jobs.
- Existing TypeScript/Express backend remains the application API and owner/authentication boundary.
- GitHub Actions remains responsible for CI, tests, security checks, image builds, and release/deployment gates.
- This project must remain independent from NOVA: repository, service identity, secrets, database, queue, network policy, and deployment are separate.

## Current baseline

- Main commit at design time: `a3404d2bdd8df51fbc3e83eb5f7c7594605d2f2d`.
- Main contains only `.github/workflows/affiliate-ci.yml`; it runs Bun lint, tests, build, and Docker build on PRs and pushes to main.
- `functions/publishDuePosts.ts` is application code, not a GitHub Actions workflow. It currently processes arrays held in the API process rather than claiming durable database jobs.
- The current publishing dispatcher returns the explicit disabled/disconnected guard result. This must remain disabled.
- The current due-post helper contains permissive defaults (including treating missing schedule values as due and a force-all-queued path) and a fallback sample video URL. These are not acceptable inputs to a production worker and must not be copied into Python.
- Open security work includes PR #59 (owner-gate and AI fail-closed) and PR #58/#57. The P0 security baseline must be reviewed before any authenticated worker route is exposed. PR #19 remains a separate production-readiness/security review concern.

## Target architecture

1. Existing Express API authenticates the user and derives the owner UUID from the verified Supabase session.
2. API authorizes an explicit allowlist of job types and creates a durable owner-scoped job record. Clients cannot submit owner IDs, arbitrary callback URLs, provider endpoints, or secret references.
3. A private Python FastAPI worker accepts only signed/internal service requests, validates schema, tenant/job ownership, payload bounds, expiry, and idempotency key.
4. PostgreSQL is the durable source of truth for job state and append-only audit events. Queue messages are hints, not the source of truth.
5. A single-active scheduler uses a durable lease/lock. Job claims use atomic compare-and-set/lease semantics; workers use bounded concurrency, timeouts, retry budgets, and dead-letter states.
6. Worker credentials are isolated per provider and job type. Never pass browser session tokens or OAuth refresh tokens in queue payloads or logs.
7. Provider publishing adapters remain disabled until separate platform OAuth scopes, token custody, content approval, rate limits, and explicit owner authorization are verified.

## First safe migration candidates

- Product metadata normalization and validation.
- CSV/data ingestion and schema validation.
- AI content preparation/drafts without publishing.
- Analytics aggregation and report generation.
- Kaggle notebook/data preparation orchestration where required.

Do not migrate or enable automatic social publishing as part of the first phase.

## Publishing safety contract

- Auto Publishing remains OFF.
- No worker may invoke TikTok, YouTube, Instagram, or Facebook publish endpoints.
- A job may create a draft or validation report only; publication requires a separate future security design and explicit owner approval.
- Missing/invalid video URLs, captions, platform identity, approval records, or connected account state must fail closed. Never substitute sample media, default product names, or synthetic success.
- Scheduled jobs must use timezone-aware UTC timestamps with an explicit configured display timezone. Missing or ambiguous schedule timestamps are not due.
- No force-all-queued override is exposed to ordinary API clients.
- Provider errors are sanitized; credentials, tokens, and raw authorization headers are never logged.

## Workflows retained in GitHub Actions

Keep PR/push CI, Bun lint/typecheck, unit/safety tests, frontend build, Docker build, dependency/security scans, and deployment/release approvals in GitHub Actions. Do not move CI or release gates into a cron service.

## Required verification before production

- PR #59/#58/#57 security changes reviewed on exact current-main base and tests pass.
- Worker API rejects missing, expired, invalid, replayed, cross-owner, and unauthorized job requests.
- Cross-tenant RLS is tested using separate authenticated principals.
- Duplicate delivery, concurrent claims, retries, timeout, cancellation, restart, and dead-letter behavior are tested.
- Worker cannot access OAuth refresh tokens unless a separately approved adapter explicitly requires them; first phase has no publishing scope.
- Docker image builds on Linux and health checks reflect actual readiness.
- Database outage, queue outage, provider outage, malformed payload, and resource exhaustion fail closed.
- Audit history records actor, job type, input hash, code SHA, timestamps, outcome, and sanitized failure class.

## Rollout sequence

1. Resolve P0 auth/owner-gate and fail-closed security work.
2. Build a private Python worker for data validation/content preparation only.
3. Test locally and in isolated Linux staging without provider publishing credentials.
4. Run manual jobs and failure-injection tests.
5. Run a shadow scheduler while existing user-facing workflows remain unchanged.
6. Open a separate PR for any API/job schema integration.
7. Only migrate an existing scheduled trigger after parity and owner authorization.
8. Keep publishing disabled unless separately reviewed and approved.

No production migration is complete until exact-head CI, runtime health, owner isolation, and rollback evidence are attached.
