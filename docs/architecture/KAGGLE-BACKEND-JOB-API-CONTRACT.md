# Affiliate Backend Job API Contract

Repository: vutting895/Voom-studio-affiliate- only.
Status: implementation proposal / Draft PR.
Runtime target: a separately provisioned Cloudflare Worker + dedicated Affiliate D1 database. The dedicated D1 database and schema are provisioned and verified; the Job API Worker is not deployed.

## Boundary and responsibility

- The Affiliate Express application remains the user-facing application and keeps its existing Supabase Auth workspace login.
- This Worker is a bounded internal job API for scheduling and tracking AI batch jobs.
- Kaggle runs bounded notebook sessions and calls this API outbound over HTTPS. Kaggle is not an API server, database, webhook receiver, or user-session host.
- The Worker accepts only an authenticated configured Affiliate owner for user routes. Multi-tenant onboarding is not enabled by this contract.
- D1 must be a new, dedicated Affiliate database. Do not use the shared Supabase project with NOVA/MT5 migration history.
- No external social credentials, OAuth tokens, client secrets, customer passwords, or raw personal data are included in job payloads.

## API

All timestamps are ISO-8601 UTC strings. JSON request bodies are size-limited and reject unknown fields.

### User routes

| Method | Path | Purpose |
|---|---|---|
| GET | /healthz | Minimal liveness response; no secrets/configuration values; does not check dependencies |
| GET | /readyz | Verifies the D1 binding and `affiliate_jobs` table; returns 503 when unavailable |
| POST | /v1/jobs | Create a queued AI job with an owner-scoped idempotency key |
| GET | /v1/jobs | Read the latest 1–50 jobs belonging to the authenticated owner |
| GET | /v1/jobs/{job_id} | Read one job belonging to the authenticated owner |

User routes require Authorization: Bearer plus a Supabase access token. The Worker verifies the token through Supabase Auth /auth/v1/user, then compares the returned user ID to SUPABASE_OWNER_USER_ID. It never trusts a caller-supplied owner header or owner field.

POST /v1/jobs requires an Idempotency-Key header (16–128 safe characters) and a body with task_type, input_ref, and optional dataset_version and model_version.

Allowed tasks: daily_data_prep, product_intelligence, content_batch, video_analysis, model_training, model_evaluation.

input_ref is an opaque, bounded reference, not a URL, path traversal string, or arbitrary file path. Only sanitized job-scoped input references may be used.

For a repeated owner + idempotency key, the same canonical request fingerprint returns the existing job; a different fingerprint returns 409 IDEMPOTENCY_KEY_REUSED.

### Kaggle worker routes

| Method | Path | Purpose |
|---|---|---|
| POST | /internal/v1/jobs/claim | Claim the oldest eligible job; optional `?task_type=<allowlisted-type>` filter |
| POST | /internal/v1/jobs/{job_id}/heartbeat | Extend the current lease |
| POST | /internal/v1/jobs/{job_id}/result | Submit a validated result |

Claim requires the JOB_WORKER_TOKEN secret. A Kaggle worker may pass one allowlisted `task_type` query parameter so it claims only work supported by that notebook version. Without the filter, any eligible task may be claimed. A successful claim returns a one-time lease token; only its SHA-256 hash is stored in D1. Heartbeat and result calls require the raw lease in X-Job-Lease; never log it or include it in notebook output.

Leases expire after 10 minutes and each attempt has an absolute 12-hour deadline. Heartbeats can extend the short lease but never beyond that deadline. A crashed or disconnected notebook does not make the job permanently stuck: an expired lease can be reclaimed while attempts remain. The claim operation is a single conditional SQL UPDATE with RETURNING so concurrent workers cannot successfully claim the same row.

A reported failure is re-queued while attempts remain; after the configured maximum (default 3), the job becomes terminal failed. Successful jobs become completed. A duplicate result submission is idempotent only when both the canonical JSON result checksum and the original lease hash match; a different or stale lease is rejected. A new claim clears the previous result-lease binding.

Kaggle result bodies contain only status (completed or failed), error_code for failed results, optional bounded numeric metrics, and optional artifact metadata (opaque datasets reference, SHA-256, size, allowlisted media type). The API accepts metadata only; it does not accept arbitrary artifact URLs or upload binary data. The API-calculated `result_checksum` hashes the canonical JSON result envelope, not the artifact bytes. The artifact's `sha256` field is caller-supplied metadata and is not independently verified against downloaded artifact bytes. Do not mark an artifact trusted or serve it as verified until a separate artifact storage/read-back verification stage is implemented.

## Security responses

| Condition | HTTP |
|---|---:|
| Missing/invalid/expired user token | 401 |
| Authenticated user is not configured owner | 403 |
| Auth service or required configuration unavailable | 503 |
| Unsupported task/result fields or invalid payload | 400 |
| Oversized body | 413 |
| Idempotency key reused with different payload | 409 |
| Missing or expired job lease | 409 |
| Job not owned by caller or not found | 404 |

CORS is allowlist-only. It does not permit wildcard origins or credential cookies. Browser requests use bearer tokens.

## D1 schema and migration

The companion SQL file creates affiliate_jobs with owner-scoped unique idempotency, bounded task/status/attempt fields, hashed active/previous lease tokens and bounded expiry/deadline timestamps, compact JSON result and checksum metadata, and claim/owner lookup indexes.

Apply it only to a newly provisioned and independently verified Affiliate D1 database. Do not apply it to Supabase or an existing shared database.

## Deployment prerequisites — not completed here

1. Verify the active Cloudflare account has a no-cost configuration suitable for expected usage; confirm current quotas/pricing before provisioning any resource.
2. Create a separate Affiliate-only D1 database only after confirming it is free and no billing/paid tier is required.
3. Configure a Worker binding to that D1 database and apply the migration to that new database only.
4. Set non-secret server variables for the Affiliate Supabase URL, publishable key, configured owner ID, and exact allowlisted frontend origins.
5. Set JOB_WORKER_TOKEN as a Worker secret. Do not commit it or send it to the frontend. If Kaggle is connected later, add it directly to Kaggle Secrets using the owner's Kaggle session.
6. Use a separate Kaggle token with only the job API capability; never send customer/provider OAuth credentials to Kaggle.
7. Run Worker-runtime tests and owner/non-owner, concurrent-claim, expired-lease, idempotency, retry, and duplicate-result tests before enabling any real workload.

No D1 database, Worker, deployment, secret, Kaggle account, notebook, or production route is created by this PR.