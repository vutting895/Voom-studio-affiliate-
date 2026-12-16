# Cloudflare Full-Stack Migration Work Order — VOOM Studio Affiliate

**Status:** IN PROGRESS — Phase 0 / migration design only  
**Repository:** `vutting895/Voom-studio-affiliate-`  
**Base branch:** `main`  
**Base SHA:** `a3404d2bdd8df51fbc3e83eb5f7c7594605d2f2d`  
**Development branch:** `migration/cloudflare-full-stack-20261126`  
**Cutover:** PROHIBITED until all Acceptance Criteria are evidenced and a separate explicit cutover approval is granted.

## 1. Approved scope

Migrate the Affiliate application only, including its current dependencies on:

- Supabase PostgreSQL, Supabase Auth, Supabase Storage and Affiliate-specific Edge/API behavior, if any.
- Firebase Authentication and Firestore records used by the Affiliate media/creation UI.
- Fly.io Express application hosting and runtime.
- Frontend static delivery, API routes, scheduled/background jobs, media/object storage, observability and runtime secrets.

This repository and its Cloudflare resources must remain isolated from NOVA and MT5. Do not reuse, modify, rename, or deploy into existing NOVA/MT5 Workers, D1 databases, KV namespaces, routes, domains, secrets, queues or production deployments.

## 2. Change-control boundaries

Allowed in this work order:

- Read-only inspection of source repositories and current provider resources.
- Documentation, architecture, schemas, migration scripts, tests and Worker code on the development branch.
- Isolated Cloudflare development resources only after their names, bindings, data scope and cost have been reviewed.

Not allowed without a separate approval:

- Any writes to Supabase, Firebase or Fly.io production resources.
- Creating paid Cloudflare resources or enabling billable services.
- Copying production data, media, OAuth credentials, refresh tokens or other secrets.
- Changing DNS, custom domains, routing, production environment variables, secrets, OAuth callbacks or provider webhooks.
- Deploying to production, shifting traffic, disabling or deleting Supabase/Firebase/Fly.io.
- Enabling social publishing, auto-publishing, marketplace actions or AI job execution that can cause external side effects.
- Merging this branch or changing `main`.

## 3. Baseline evidence (2026-11-26)

### Git repository

- Current `main` SHA was verified as `a3404d2bdd8df51fbc3e83eb5f7c7594605d2f2d`.
- Development branch was created from that exact SHA.
- Application uses React 19 + Vite, Express 4, Node.js/TypeScript, Firebase SDK and Google GenAI SDK.
- `fly.toml` declares app `voom-studio-affiliate`, region `sin`, Docker build and an Express process on port 3000.
- No `wrangler.toml`, `wrangler.json`, or `wrangler.jsonc` was present on `main`.
- Supabase migrations define ten Affiliate entity tables plus a private `affiliate_state_snapshots` table.
- Supabase Storage bucket referenced by source/migration is `voom-media`.
- Firebase client code uses Firebase Auth (Google popup) and Firestore collections `users`, `nova_creations`, and `admins` (the latter appears in the blueprint; runtime usage still needs inventory).
- Current server source on `main` includes legacy in-memory seed data. This must not be treated as authoritative customer data. A separate open PR #51 proposes removing fabricated startup data; review its current head and dependency status before reusing any of that code.
- The current Supabase migration includes a legacy `owner_id` default of `usr_01`. This is not acceptable as a migration identity mapping. Never infer ownership from this default.

### Cloudflare account (read-only inventory)

- Existing Workers include NOVA/VOOM/MT5 services; no Worker was identified as Affiliate-owned. Do not reuse them.
- Existing D1 database `voom-affiliate-jobs` is documented in an existing Affiliate-only candidate (PR #39) as provisioned in APAC, with `affiliate_jobs` and two indexes already applied and verified through the D1 API. Current account-list metadata still reports `num_tables: 0`, while a direct database detail/query exposes the table; retain this API metadata discrepancy as a verification note. This D1 is for the job subsystem only, not the complete Affiliate application data model. Do not create a duplicate job database or reapply its schema.
- One KV namespace exists but its ownership/purpose is not established; do not bind it to Affiliate.
- No Cloudflare Queues were returned.
- R2 listing returned HTTP 403 / error 10042 because R2 has not been enabled on the account. Do not enable it or incur charges without review and approval.
- No Cloudflare resources were created or changed during this inventory.

## 4. Target architecture (proposed; validate before implementation)

| Concern | Target | Required design |
|---|---|---|
| Frontend | Workers Static Assets | Serve Vite build as SPA; API routes handled by Worker; preserve deep-link routing |
| Backend/API | Cloudflare Workers | Replace Express-specific middleware, Node APIs and `child_process` usage with Workers-compatible handlers/adapters |
| Relational data | Dedicated Affiliate D1 database | SQLite schema; explicit tenant/owner scoping; migrations; no shared NOVA/MT5 database |
| Auth/session | Worker-owned auth boundary backed by D1, or a separately selected OIDC provider | Cloudflare Access is not a drop-in consumer identity provider; design password/OIDC migration, session rotation, CSRF and account recovery before coding |
| Google sign-in | Google OIDC authorization-code flow handled server-side | Validate issuer, audience, nonce, state and PKCE; never trust browser-supplied identity claims |
| Object/media storage | Dedicated R2 bucket | Private-by-default objects, owner-scoped keys, signed upload/download or authenticated Worker proxy; checksum and metadata verification |
| Async work | Queues for at-least-once jobs; Workflows only for durable multi-step processes | Idempotent consumers, bounded retries, dead-letter handling, per-owner quotas and explicit disabled state for external publishing |
| Secrets | Worker secrets / approved secret store | No secrets in Git, D1, KV, frontend bundles, logs or migration artifacts |
| Scheduling | Cron Triggers + Queues/Workflows | Scheduler remains disabled until separately approved and tested |
| Observability | Workers Logs + Traces | Structured logs, correlation IDs, redaction and alerting |

D1 is SQLite, not PostgreSQL. PostgreSQL features such as JSONB, Postgres-specific SQL, RLS policies, triggers, functions and Supabase REST semantics require deliberate redesign. Do not mechanically translate SQL or assume parity.

## 5. Migration workstreams and gates

### Phase 0 — discovery and source-of-truth mapping (current)

- [x] Verify current `main` SHA and create a dedicated development branch.
- [x] Inventory current application stack and provider references.
- [x] Read Cloudflare account resource inventory without mutation.
- [x] Identify key open PR dependencies: PR #39 contains the Affiliate D1 job API candidate; PR #51 contains a fabricated-seed removal candidate. Both are Draft and require independent review; neither is merged into current Main.
- [ ] Review all remaining open PRs that affect persistence, auth, media, jobs and runtime; record merge-base/dependency requirements.
- [ ] Inventory all Supabase tables, row counts, RLS policies, triggers, functions, buckets, object counts, auth providers and Edge Functions using read-only access.
- [ ] Inventory Firebase Auth providers/users and Firestore collections/documents/indexes/rules/storage references using read-only access.
- [ ] Inventory Fly app runtime, health checks, environment variable NAMES (never values), volumes, machine state and deployment SHA using read-only access.
- [ ] Establish resource ownership and data boundaries. In particular, confirm whether Supabase project `rovhmjeowracayicbqij` and Firebase project/database contain NOVA-owned data. Migrate Affiliate-owned records only.
- [ ] Produce a signed-off source-to-target table/collection/object map and data-volume manifest.

**Exit:** No schema or runtime implementation until provider inventory and ownership boundaries are evidenced.

### Phase 1 — isolated Cloudflare development foundation

- [ ] Confirm account plan, D1/R2/Queues/Workflows limits and pricing; preserve zero-cost preference unless user explicitly approves a cost.
- [x] Reuse assessment: the existing dedicated Affiliate D1 `voom-affiliate-jobs` is reserved for job records; do not create a duplicate. It is not the full application database.
- [ ] Create any additional uniquely named Affiliate development resources only after cost and ownership approval.
- [ ] Add Worker configuration and bindings for the Affiliate dev environment.
- [ ] Create D1 migrations for Affiliate entities and auth/session records.
- [ ] Define R2 object layout and access controls.
- [ ] Add queue/workflow contracts without enabling production side effects.
- [ ] Configure dev-only secrets through the provider secret mechanism; never commit values.

**Exit:** Isolated resources, bindings, migrations and security controls verified; no production data copied.

### Phase 2 — API and persistence migration

- [ ] Port Express routes to Workers handlers with explicit route/method/body limits.
- [ ] Replace Supabase REST persistence and state snapshot writes with transactional D1 repositories.
- [ ] Replace Firestore reads/writes/subscriptions with authenticated D1 APIs and polling/revalidation or another explicitly selected realtime mechanism.
- [ ] Enforce owner/tenant identity at every read and write; reject missing/invalid identity by default.
- [ ] Remove legacy `usr_01` ownership defaults and all fabricated startup data from the active runtime.
- [ ] Preserve audit history, soft deletes, idempotency and retry semantics.
- [ ] Keep social publishing, auto-publishing and marketplace mutations disabled.

### Phase 3 — identity and media migration

- [ ] Design migration for Supabase email/password users. Password hashes may not be exportable in a directly reusable form; if not, require verified password reset/re-authentication rather than weakening password security.
- [ ] Migrate Firebase Google identities with a verified OIDC flow and explicit UID-to-new-user mapping; never assume Firebase UID equals a new identity ID.
- [ ] Support account linking only after proof of control of both identities.
- [ ] Migrate only Affiliate-owned Firestore documents and Supabase objects.
- [ ] Copy objects with checksums, metadata and owner mapping; verify private access and signed URL expiry.
- [ ] Preserve an immutable mapping manifest for source IDs to target IDs.

### Phase 4 — jobs and frontend

- [ ] Port supported AI/background job APIs to Queues/Workflows.
- [ ] Make all consumers idempotent and safe under duplicate delivery.
- [ ] Keep scheduler disabled and social publishing blocked by default.
- [ ] Move Vite build to Workers Static Assets.
- [ ] Add CSP, security headers, CORS allowlist, CSRF controls, rate limits and request-size limits.
- [ ] Add health/readiness endpoints that report actual dependency status, not hardcoded success.

### Phase 5 — verification (no cutover)

- [ ] Unit tests for repositories, auth, route policies, queue idempotency and object access.
- [ ] Integration tests against local D1/R2/Queues/Workflow emulators where supported.
- [ ] Schema and data parity checks with counts, deterministic checksums and per-owner reconciliation.
- [ ] Auth E2E: sign-up/sign-in, Google OIDC, refresh, logout, expiry, revoked sessions, account recovery and account linking.
- [ ] Security tests: cross-owner access denial, IDOR, CSRF, XSS/CSP, secret redaction, upload abuse, path traversal, replay and rate limits.
- [ ] Frontend build, TypeScript, lint, unit/integration tests and Worker runtime tests on the exact branch head.
- [ ] Preview deployment only after explicit approval for isolated dev resources; no production routes or DNS.
- [ ] Document rollback and restore rehearsal using a non-production dataset.

## 6. Acceptance Criteria — all mandatory

Cutover remains blocked until every item has attached evidence:

1. **Scope and isolation:** Affiliate resources are demonstrably separate from NOVA/MT5; no shared production Worker, D1, KV, R2 bucket, queue, secret or hostname.
2. **Data completeness:** 100% of in-scope rows/documents/objects are mapped; source/target counts reconcile; deterministic checksums pass for all migrated objects; exceptions are listed and approved.
3. **Ownership integrity:** Every migrated record has a verified owner mapping. No default `usr_01`, guessed UID, or cross-owner leakage.
4. **Authentication:** All supported account recovery and sign-in flows pass; no password downgrade; Google OIDC state/nonce/PKCE validation passes; sessions are secure, revocable and expire correctly.
5. **Authorization:** Automated tests prove cross-owner reads/writes are denied across every API and object path.
6. **Functional parity:** Every currently supported Affiliate workflow has an explicit test and verified result; unsupported features remain visibly disabled rather than returning fabricated success.
7. **Background reliability:** Idempotency, retries, duplicate delivery, dead-letter behavior, replay and scheduler-disabled state are tested.
8. **Media integrity:** Upload/download permissions, content type, size bounds, checksum and owner scoping pass.
9. **Security:** No secrets in source/client/logs; security review has no unresolved Critical/High findings; audit logging and incident/rollback procedures are ready.
10. **Operations:** Observability, alerting, backup/export and restore rehearsal are proven; quotas and costs are documented.
11. **Release evidence:** Exact-head CI, TypeScript, tests, build and Worker runtime tests pass; independent code/security review is complete.
12. **Cutover authorization:** A separate explicit user approval is recorded after all above evidence is reviewed.

Passing a preview smoke test alone does not satisfy acceptance.

## 7. Rollback requirements

- Keep Supabase, Firebase and Fly.io unchanged and available during development and verification.
- Before any future data copy, create encrypted source exports and SHA-256 manifests; store backups outside the target account where possible.
- Any future migration must be repeatable, idempotent and restartable from a checkpoint.
- Do not dual-write production until consistency and conflict resolution are designed and tested.
- Cutover must include a defined read-only/freeze window, final delta sync, validation, reversible routing switch and rollback owner.
- Rollback means routing back to the unchanged legacy stack; never delete the source systems as part of cutover.
- Source shutdown/deletion requires a separate approval after an agreed observation and retention period.

## 8. Current status

**IN PROGRESS:** Development branch and this work order exist. Initial source and Cloudflare account inventories are recorded.

**BLOCKED:** Complete source data inventory, resource ownership mapping, auth migration design, Cloudflare R2 enablement/cost decision, and current PR dependency review.

**NOT DONE:** No runtime code port, schema creation in Cloudflare, data export/import, secret changes, provider writes, deployment, DNS change, cutover, or source-system shutdown has occurred.

**Next action:** Complete Phase 0 read-only inventory and review existing Affiliate persistence/auth PR dependencies before implementing the first isolated Worker/D1 vertical slice.
