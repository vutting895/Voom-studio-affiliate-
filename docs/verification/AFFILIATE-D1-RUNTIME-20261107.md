# Affiliate D1 runtime verification — 2026-11-07

## Scope

This record applies only to `vutting895/Voom-studio-affiliate-`.
It does not describe or authorize changes to NOVA, MT5, the shared Supabase project, or any other Cloudflare Worker.

## Dedicated database

- Cloudflare D1 database: `voom-affiliate-jobs`
- Location: APAC (primary)
- Read replication: disabled
- Provisioned: 2026-11-07
- Database UUID is kept in the Cloudflare account configuration and is intentionally not copied into application source.

The schema from `serverless/affiliate-jobs/schema.sql` was applied through the Cloudflare D1 API. Cloudflare reported successful creation of the `affiliate_jobs` table and its two indexes:
- `idx_affiliate_jobs_claim`
- `idx_affiliate_jobs_owner`

A follow-up query against `sqlite_master` confirmed the table and both indexes exist in the dedicated D1 database.

## Synthetic D1 SQL test

A synthetic job was inserted and removed in the same test session. The following behaviors passed against the live D1 database (Cloudflare reported APAC/HKG primary execution):

1. Insert a `daily_data_prep` job in `queued`.
2. Issue two concurrent claim updates; exactly one returned the job.
3. Extend the active lease with a heartbeat update.
4. Submit a synthetic failure; the row returned to `queued` with `attempts = 1`.
5. Claim the retry; `attempts` incremented to 2.
6. Submit a synthetic completion; the row became `completed`.
7. Verify a duplicate result using the same result checksum and lease hash is idempotently recognized.
8. Verify a different owner cannot select the row.
9. Delete the synthetic row and verify zero matching rows remain.

No customer, provider, or production data was used. No OAuth token, Kaggle token, Supabase credential, or worker secret was written to D1.

## What this does and does not prove

**Verified:** live D1 provisioning, schema, indexes, prepared SQL execution through the D1 API, concurrent claim exclusion, heartbeat, retry, completion, replay recognition, owner-filtered selection, and test-row cleanup.

**Not yet verified:** the actual Affiliate Job API Worker HTTP routes, authenticated owner-token verification, worker-secret authentication, Cloudflare D1 binding from the full API Worker, Kaggle execution/callback, OAuth provider callbacks, encrypted token persistence, or production deployment.

The smoke Worker used during investigation was removed after its public HTTP endpoint could not be independently invoked from the available runtime. No Worker belonging to NOVA/MT5 was modified.

## CI evidence at verification time

Main SHA: `0dc2a0318ab4cf670a6cbe356950320e055e8aaf`.

- PR #37 exact head `f6ca354da779aeba0d1c4551c7d3dc11e4af49e3`: run #187 failed before any step; runner ID 0; no steps.
- PR #38 exact head `87983b13c4a463f90267521ee658277421476861`: run #200 failed before any step; runner ID 0; no steps.
- PR #39 exact head `70d68665a87df223e188fd808d9965c8347d8422`: run #197 failed before any step; runner ID 0; no steps.
- PR #40 exact head `68944b2ab2d5c645d7fe4deb63529fa7a968d4a2`: no workflow run; its base is the PR #39 feature branch while the current workflow only triggers pull requests targeting `main`.

The available GitHub integration did not expose the Actions job logs (the log artifact returned `BlobNotFound`) or branch protection settings (403). The pre-step failures establish that a runner did not start the job; they do not establish the account-level root cause. Check the repository/owner Actions settings, runner availability, and Actions usage/budget without enabling paid billing.

## Release gate

Do not merge or enable provider Connect buttons based only on this D1 SQL test. Keep PRs in review and keep the publishing guard disabled until the full API Worker, owner auth, worker auth, Kaggle synthetic round trip, four provider OAuth tests, and production URL checks have passed.
