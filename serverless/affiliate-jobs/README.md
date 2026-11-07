# Affiliate Kaggle Job API (Draft)

This directory contains a Cloudflare Worker source candidate for the Affiliate-only Kaggle job contract.

## Current state

- Source and SQL schema are in this PR branch only.
- No Worker is deployed and no D1 database has been provisioned.
- No Cloudflare account resources, billing, secrets, or remote data have been changed.
- The existing shared Supabase project is not a permitted substitute for a dedicated Affiliate D1 database.
- The Worker uses the existing Affiliate Supabase Auth identity only to verify the configured single owner. It does not enable multi-tenant onboarding.

## Files

- src/index.ts: bounded API routes, owner authentication, worker authentication, 10-minute renewable claim leases capped by a 12-hour attempt deadline, retry behavior, and result validation.
- src/contracts.ts: strict allowlists for job types, inputs, metrics, and artifact metadata.
- schema.sql: dedicated Affiliate D1 schema. It must only be applied to a new and verified Affiliate-only database. It stores an active lease hash plus the last accepted lease hash for exact replay binding.

## Routes

| Method | Path | Authentication |
|---|---|---|
| GET | /healthz | Public liveness only |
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

Do not deploy until the Cloudflare account and current free-tier limits are verified, a dedicated Affiliate D1 resource is confirmed as zero-cost, generated binding types are created from the actual Worker config, and Worker-runtime tests pass.