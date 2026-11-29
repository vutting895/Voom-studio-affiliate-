# Affiliate Tenant Isolation — Source Audit

Date: 2026-11-30
Source inspected: `main` at `a3404d2bdd8df51fbc3e83eb5f7c7594605d2f2d`
Status: STATIC SOURCE REVIEW — RUNTIME TESTS NOT RUN

## Verified controls

- `server/supabaseAuth.ts` verifies bearer access tokens through Supabase Auth `/auth/v1/user`; it does not trust locally decoded JWT claims.
- `requireSupabaseAuth` assigns `req.authUser` and `req.tenantId` from the verified Supabase user UUID.
- `server/authenticatedOwner.ts` accepts only a UUID-shaped `req.tenantId`; headers, query parameters, and request bodies are not identity sources.
- `server/apiAccessPolicy.ts` compares the verified user UUID with `SUPABASE_OWNER_USER_ID`.
- `server.ts` applies an API owner gate and denies production API access when the configured workspace owner is missing.

## Risks and limitations

1. **Single-owner, not proven multi-tenant runtime:** `server.ts` describes a transitional single-owner boundary and denies users other than `SUPABASE_OWNER_USER_ID`. This is not evidence of production-ready multi-tenant isolation. A multi-tenant release requires tenant-scoped persistence and authorization on every route.
2. **Legacy sentinel defaults:** `server/affiliatePersistence.ts` uses `ownerId = "usr_01"` defaults in `sanitizeEntityRowForPersistence` and `upsertAffiliateEntityRow`; `getSupabaseStorageObjectUrl` also has a sentinel fallback. `server/v2DomainRoutes.ts` has `buildSecretConnectionsMetadata(ownerId = "usr_01")`. Current inspected route call sites generally resolve a verified owner and pass it explicitly, but the function defaults remain unsafe for future/direct callers and must be removed or changed to fail closed before multi-tenant acceptance.
3. **Global in-memory state:** `server.ts` documents process-global in-memory workspace state. Until all handlers and persistence are tenant-scoped, do not claim multi-tenant readiness.
4. **Rules/Admin SDK boundary:** Firestore Rules do not protect Firebase Admin SDK operations. Every Admin SDK route must independently verify Supabase identity and enforce tenant ownership.

## Existing test evidence (source inspection only)

- `tests/authenticatedOwner.test.ts` contains checks that verified `tenantId` wins over spoofed owner headers/query/body and that missing or malformed tenant context is rejected.
- `tests/ownerGate.test.ts` contains checks for missing, valid, and malformed tenant context.
- `tests/affiliatePersistence.test.ts` exists, but the inspected portion does not establish that missing owner IDs fail closed.
- These tests have not been executed in this task; source presence is not a passing test result.

## Required remediation before multi-tenant acceptance

- Remove sentinel owner defaults from persistence and storage helpers; require an explicit verified owner UUID and reject missing/invalid values.
- Audit every call site and route, including read paths, writes, jobs, media, scheduler, secrets metadata, and audit logs.
- Replace process-global in-memory state with tenant-keyed state or durable tenant-scoped persistence before enabling multiple users.
- Add tests for missing owner arguments, forged owner IDs, cross-owner reads/writes, and concurrent requests from two tenants.
- Execute the existing Node test suite and isolated Firestore Emulator tests; retain logs and exact exit codes.

## Decision

The Supabase authentication foundation has useful fail-closed controls, but the current code does not establish multi-tenant production readiness. Keep Firebase integration disabled and do not enable multi-tenant access until the remediation and test gates pass.
