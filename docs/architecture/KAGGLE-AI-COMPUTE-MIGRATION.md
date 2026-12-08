# Kaggle AI Compute Migration Plan (Affiliate only)

**Status:** Planning proposal — Draft PR. No runtime cutover is authorized by this document.
**Repository boundary:** `vutting895/Voom-studio-affiliate-` only. This plan does not change or inherit NOVA repository, CI, database, secrets, deployment, or branch state.
**Base reviewed:** `34b693c46fb16e59c24bfee43f11d091a9ebaf0f` (main, as recorded by the current Affiliate tracker).

## Decision

Adopt a hybrid architecture:
- Kaggle Notebooks provide bounded AI compute for data preparation, product intelligence experiments, content-generation batch jobs, video-processing experiments, model training, evaluation, and artifact production.
- A separately hosted free-tier backend remains responsible for public API availability, authentication, authorization, durable application state, job queueing, and user-facing requests.
- The frontend remains independently hosted and talks only to the authenticated backend API.
- GitHub remains the source of truth for code, tests, notebook source, and change review.

Kaggle is **not** an always-on API server, webhook receiver, database, user-session host, or social-publishing runtime. Notebook sessions are finite and resource quotas/accelerator availability are controlled by Kaggle.

## Target architecture

```text
Affiliate Frontend
       |
       | HTTPS + user access token
       v
Free Backend API + durable store
  - authentication / owner authorization
  - job records + idempotency
  - input validation and data minimization
  - model/artifact registry metadata
       |
       | short-lived, scoped job claim / result upload
       v
Kaggle Notebook jobs (bounded sessions)
  - daily data preparation / feature generation
  - product/content intelligence batches
  - model training and evaluation
  - video/media batch experiments
       |
       | versioned outputs + metrics (no user secrets)
       v
Kaggle private Dataset / backend artifact metadata
       |
       v
Backend serves approved outputs to Frontend
```

Kaggle jobs must initiate outbound HTTPS requests; do not expose a notebook session as an inbound service. Prefer pull/claim execution from a scheduled or manually launched notebook, with authenticated result upload. Do not depend on undocumented Kaggle webhooks or an always-running Kaggle process.

## Responsibilities and boundaries

| Capability | Owner | Rule |
|---|---|---|
| User login, sessions, authorization | Free backend | Kaggle never authenticates end users |
| Durable jobs, state, idempotency | Free backend DB | No in-memory-only production queue |
| Raw user/customer/affiliate credentials | Backend secret store only | Never export to Kaggle inputs or outputs |
| Sanitized training data | Kaggle input dataset | Minimize and pseudonymize; no direct identifiers |
| Training/inference batch compute | Kaggle | Finite, quota-aware jobs |
| Model artifacts and metrics | Kaggle versioned outputs + backend registry | Validate, version, checksum, approve before serving |
| Social OAuth and publishing | Backend/provider integration | Never execute publishing from Kaggle |
| Frontend | Existing frontend host | API calls only; no Kaggle credentials |

## Free-tier backend selection

Do not assume the existing Supabase project is an isolated Affiliate database. The Affiliate tracker records NOVA/MT5 migration history in that project and missing domain persistence tables. Do not apply migrations or store new Affiliate data there until the database boundary is proven.

Evaluate a separate zero-cost backend option (for example, Cloudflare Workers + D1 on free tier) against:
- current free-tier quotas and request/storage limits;
- authenticated owner-only access and fail-closed behavior;
- durable queue/job state, atomic claim, retries, idempotency, and audit logs;
- encrypted secret storage or provider secret bindings;
- export/backup and restore;
- no paid plan, billing activation, or accidental overage.

This is an evaluation candidate, not a selected or provisioned service. Confirm current pricing and limits before any account/project creation. No paid service is authorized.

## Kaggle execution model

1. Keep notebook source in this repository under `kaggle/`; version it through PRs.
2. Use a descriptive notebook name: **VOOM-Affiliate-AI-Compute-Pipeline**.
3. Separate notebook stages: validate inputs, prepare data, train/execute, evaluate, package outputs, publish result.
4. Use Kaggle Secrets for the minimum scoped backend job token only. Never hard-code tokens, print them, write them to notebook outputs, or commit Kaggle credentials to GitHub.
5. The backend issues a bounded job lease with an expiry and allowed task/input identifiers. The notebook claims only eligible jobs.
6. The notebook downloads only sanitized, job-scoped inputs; it must not receive Supabase service-role keys, social OAuth tokens, affiliate account credentials, or general-purpose backend credentials.
7. Results are uploaded with the job lease; backend validates schema, size, checksum, model metadata, and job ownership before accepting them.
8. A failed or expired run remains retryable and cannot mark a job complete. Duplicate submissions must be idempotent.
9. Store model artifacts as versioned Kaggle outputs/private datasets where appropriate; backend stores metadata and approved references, not unbounded binary payloads.
10. Start with manual execution and CPU-compatible smoke tests. Add scheduled daily data preparation only after proving the account's scheduler and runtime constraints. GPU training should be scheduled only if Kaggle currently permits the selected accelerator for scheduled runs; otherwise trigger GPU training manually/on-demand. Never assume a daily GPU schedule is available.

## Work phases and acceptance gates

### Phase 0 — Architecture and safety (this PR)
- [ ] Confirm Affiliate-only repo and main SHA.
- [ ] Document the Kaggle/backend boundary and rollback strategy.
- [ ] Keep existing Fly deployment untouched until replacement is proven.
- [ ] No secrets, migrations, deployment, or production changes.

### Phase 1 — Backend contract (separate implementation PR)
- [ ] Define job schema, lease/claim endpoint, result endpoint, expiry, idempotency key, and allowed task types.
- [ ] Authentication precedes body parsing and all routes fail closed.
- [ ] Add tests for missing/expired token (401), non-owner (403), invalid payload (400), unavailable configuration (503), and valid scoped job (200).
- [ ] Add concurrency tests proving a job cannot be claimed twice and cross-owner jobs cannot be read or written.
- [ ] Select/provision a separate Affiliate database only after zero-cost and isolation review.

### Phase 2 — Kaggle pipeline (separate implementation PR)
- [ ] Add notebook and small deterministic CPU smoke-test fixture.
- [ ] Verify Kaggle API/notebook execution from the user's Kaggle account; no account access is assumed here.
- [ ] Add input validation, bounded resource use, checkpoint/resume, and structured non-secret logs.
- [ ] Add model artifact manifest (model version, code commit, dataset version, feature schema, metrics, checksum).
- [ ] Add tests for invalid data, interrupted jobs, duplicate result upload, and artifact tampering.
- [ ] Verify scheduler/accelerator compatibility in Kaggle before promising daily GPU training.

### Phase 3 — Controlled integration
- [ ] Run manual end-to-end with synthetic/non-sensitive data.
- [ ] Prove backend-to-Kaggle job claim and authenticated result upload.
- [ ] Prove restart durability and retry behavior.
- [ ] Verify no secrets or personal data in notebook inputs, outputs, logs, or public artifacts.
- [ ] Independent security review and exact-head CI success.

### Phase 4 — Cutover (separate approval required)
- [ ] Deploy the new backend only after approval and runtime proof.
- [ ] Route AI batch tasks to Kaggle while keeping user-facing API on backend.
- [ ] Keep Fly deployment available as rollback until post-cutover verification completes.
- [ ] Disable old AI compute path only after parity, monitoring, and rollback checks pass.

## Observability and success criteria

- Every job has an owner, task type, unique idempotency key, created/claimed/finished timestamps, expiry, status, code SHA, dataset version, and artifact checksum.
- No secrets appear in source, notebook output, logs, CI artifacts, or issue/PR comments.
- No fabricated provider, product, commission, generation, or publishing success states.
- Backend remains responsive when Kaggle is offline; AI tasks show queued/unavailable rather than false success.
- A Kaggle timeout or quota exhaustion cannot corrupt durable state.
- All tests run against the exact PR head; independent security approval is required before merge.

## Rollback

If Kaggle execution fails, stop claiming new jobs and leave them queued/retryable. Keep the backend API and existing Fly deployment unchanged during migration. Re-enable the previous AI batch path only if it is safe and verified; do not route customer secrets or publishing actions through Kaggle as a fallback.

## Explicit non-goals

- No Fly.io deletion or production cutover in this planning PR.
- No Supabase schema mutation.
- No NOVA database, credentials, CI, runtime, or deployment reuse.
- No direct Kaggle-to-customer browser connection.
- No social publishing, OAuth token handling, payments, or live marketplace actions inside notebooks.
- No promise of continuous GPU availability or 24/7 notebook uptime.
