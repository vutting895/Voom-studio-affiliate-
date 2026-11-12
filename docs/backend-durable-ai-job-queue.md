# Durable AI Job Queue — Backend Contract

Status: implementation branch / draft migration. Nothing has been applied to Supabase.

## Scope

This migration introduces the durable database contract for Affiliate AI jobs:
- tenant ownership is bound to `auth.users(id)`;
- one idempotency key per owner prevents duplicate submissions;
- bounded retry attempts and retry scheduling;
- worker leases allow recovery after a worker crash;
- PostgreSQL `FOR UPDATE SKIP LOCKED` atomically assigns jobs to concurrent workers;
- browser users can only access their own rows through RLS;
- only the server's Supabase service role can claim jobs.

## Job lifecycle

`queued -> running -> succeeded`

`running -> retrying -> running` when a retry is scheduled

`running -> failed` when the retry limit is exhausted or a lease expires after the maximum attempts.

A worker must update a claimed row only when both `id` and its current `locked_by` value match. A stale worker must not overwrite a job reclaimed by another worker.

## Required application integration (not included in this migration)

1. Replace the in-memory `aiJobsById` and idempotency maps in `server/v2DomainRoutes.ts` with owner-scoped database operations.
2. Require the verified Supabase Auth user ID for every enqueue/read/update operation. Never accept `owner_id` from the request body.
3. Persist a caller-provided idempotency key; reject missing or malformed keys for mutating requests rather than generating a new random key on every retry.
4. Implement worker completion/failure updates with `id + locked_by` compare-and-set semantics.
5. Redact credentials and sensitive values from `input_payload`, `output_payload`, and errors.
6. Add integration tests using a dedicated Affiliate Supabase project, including two-owner isolation, duplicate enqueue, concurrent claim, worker crash/reclaim, retry exhaustion, and RLS checks.

## Safety and deployment gates

- Do not apply this SQL to NOVA, MT5, or any shared project.
- Do not enable the worker or scheduler until the dedicated Affiliate Supabase project is confirmed, migration backup/rollback is prepared, and the application integration/tests pass.
- Keep social publishing, TikTok OAuth/Direct Post, and automatic publication disabled.
- This migration is not proof of production readiness; CI and live Supabase integration evidence are still required.
