# Affiliate Kaggle Job API (Draft)

This directory contains a Cloudflare Worker source candidate for the Affiliate-only Kaggle job contract.

## Current state

- Source and SQL schema are in this PR branch only.
- A dedicated Affiliate-only Cloudflare D1 database `voom-affiliate-jobs` has been provisioned in APAC and the schema in `schema.sql` has been applied.
- The table and indexes were verified through the live D1 API; a synthetic SQL smoke test covered concurrent claim, heartbeat, retry, completion, replay binding, owner-filtered selection, and cleanup.
- No Affiliate Job API Worker is deployed. No Worker secrets, OAuth tokens, Kaggle tokens, or customer data have been provisioned or stored.
- D1 provisioning and schema verification evidence: `docs/verification/AFFILIATE-D1-RUNTIME-20261107.md`.
- The existing shared Supabase project is not a permitted substitute for a dedicated Affiliate D1 database.
- The Worker uses the existing Affiliate Supabase Auth identity only to verify the configured single owner. It does not enable multi-tenant onboarding.

## Files

- src/index.ts: bounded API routes, owner authentication, worker authentication, 10-minute renewable claim leases capped by a 12-hour attempt deadline, retry behavior, and result validation.
- src/contracts.ts: strict allowlists for job types, inputs, metrics, and artifact metadata.
- schema.sql: dedicated Affiliate D1 schema. It must only be applied to a new and verified Affiliate-only database. It stores an active lease hash plus the last accepted lease hash for exact replay binding.

## Routes

| Method | Path | Authentication |
|---|---|---|
| GET | /healthz | Public liveness only; no dependency checks |
| GET | /readyz | Public readiness; verifies the D1 binding and `affiliate_jobs` table |
| POST | /v1/jobs | Supabase owner bearer |
| GET | /v1/jobs | Supabase owner bearer |
| GET | /v1/jobs/{id} | Supabase owner bearer |
| POST | /internal/v1/jobs/claim | JOB_WORKER_TOKEN secret |
| POST | /internal/v1/jobs/{id}/heartbeat | X-Job-Lease |
| POST | /internal/v1/jobs/{id}/result | X-Job-Lease |

## Required runtime configuration

- DB: dedicated Affiliate D1 binding.
- SUPABASE_URL: the existing Affiliate Auth project URL; do not expose it as a secret if treated as a public URL, but keep it server-side in Worker configuration.
- SUPABASE_PUBLISHABLE_KEY: server-side variable used only for Supabase Auth user verification.
- SUPABASE_OWNER_USER_ID: configured single-owner UUID; never returned in API payloads or logs.
- ALLOWED_ORIGINS: comma-separated, exact HTTPS frontend origins; wildcard is rejected.
- JOB_WORKER_TOKEN: secret binding with at least 32 characters; never add to GitHub, browser variables, or notebook source.

Artifact integrity note: the API hashes the canonical result JSON envelope. The `artifact.sha256` field is supplied by the Kaggle worker and is not independently checked against artifact bytes by this API. Artifacts remain unverified until a future storage/read-back verifier is implemented.

Do not deploy the authenticated Job API until the Cloudflare account plan and current free-tier limits are verified, the Worker configuration and generated binding types are validated, Supabase owner-auth configuration is supplied through secure Worker variables, JOB_WORKER_TOKEN is set as a Worker secret, and Worker-runtime tests pass. The public /healthz route alone is not proof that the D1 binding or authenticated routes work.