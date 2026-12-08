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

## CI and runner diagnostics

Main SHA: `0dc2a0318ab4cf670a6cbe356950320e055e8aaf`.

The repository is private. The workflow trigger was broadened to `pull_request` without a base-branch filter so stacked PR #40 can receive its own CI run. This fixed the missing-trigger condition, but it did not fix runner assignment.

- PR #39 at head `2a9d3b272ce8709a50d0905a004edee23118568a`: run #204 created two jobs: the normal `ubuntu-latest` build and a temporary minimal `ubuntu-22.04` runner-provisioning probe. Both jobs failed before any step ran.
- PR #40 at head `e5ee77c48978281061ad610c957ce5c1e2611e1c`: run #205 created the same two jobs; both failed before any step ran.
- Earlier PR #40 run #203 had a raw GitHub job record with `runner_id = 0`, empty runner name, and `steps = []`; its log archive returned `BlobNotFound`.
- The runner probe is deliberately minimal (runner metadata, `uname`, and `git --version`); it does not install dependencies or use secrets.

GitHub Status reported Actions operational and no incident on 2026-11-07 when checked. It listed resolved Actions incidents on Nov 5–6, so a general active outage was not indicated at that time: https://www.githubstatus.com/ .

The available GitHub integration cannot read account billing/usage or the restricted Actions settings endpoints. The repository is private, so included compute allowance, spending/budget settings, and owner-level Actions policies remain unverified. Do not enable paid billing or make the repository public as a workaround. The runner failures across both `ubuntu-latest` and `ubuntu-22.04` point away from a single runner image label, but do not by themselves prove whether the cause is quota, account policy, or runner orchestration.

The job logs are unavailable (`BlobNotFound`), so the exact pre-run failure message remains unconfirmed. The owner must inspect GitHub Settings → Billing and licensing / Plans and usage → Actions, and Repository Settings → Actions → General. Confirm available included compute, Actions enabled/allowed policies, and any runner restrictions without increasing spending limits.

## Release gate

Do not merge or enable provider Connect buttons based only on this D1 SQL test. Keep PRs in review and keep the publishing guard disabled until the full API Worker, owner auth, worker auth, Kaggle synthetic round trip, four provider OAuth tests, and production URL checks have passed.
