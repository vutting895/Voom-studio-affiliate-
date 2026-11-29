# Affiliate Firestore Security Test Plan

Status: TEST SPECIFICATION — NOT EXECUTED
Date: 2026-11-30
Scope: `firebase/affiliate.firestore.rules`
Branch: `feature/affiliate-firestore-deny-by-default-20261130`

## Security model

- Supabase Auth remains the only Affiliate identity provider.
- A Supabase JWT does not populate Firebase Rules `request.auth`.
- Until a reviewed identity bridge exists, all Firestore client operations must be denied.
- A server using Firebase Admin SDK bypasses Firestore Rules. It must independently verify the Supabase JWT with the trusted Supabase Auth endpoint and derive owner/tenant identity from that verified result.
- Client-supplied ownerId, tenantId, role, and privilege claims must never be trusted.

## Emulator test cases

| ID | Context | Operation | Expected |
|---|---|---|---|
| AFF-FS-001 | Unauthenticated client | get/list any document | DENY |
| AFF-FS-002 | Firebase-authenticated client | get/list any Affiliate document | DENY |
| AFF-FS-003 | Firebase-authenticated client | create/update/delete any document | DENY |
| AFF-FS-004 | Client carrying only a Supabase JWT | any Firestore operation | DENY |
| AFF-FS-005 | Unknown collection/path | read/write | DENY |
| AFF-FS-006 | Admin-like client claims | read/write | DENY |

## Backend authorization tests (separate from Rules Emulator)

| ID | Context | Expected |
|---|---|---|
| AFF-API-001 | Missing/invalid/expired Supabase JWT | 401 |
| AFF-API-002 | Valid Supabase JWT | actor UUID derived from verified token |
| AFF-API-003 | Request body supplies a different ownerId | reject or ignore; never change actor scope |
| AFF-API-004 | Actor A accesses Actor B resource | 403/404; no data disclosure |
| AFF-API-005 | Tenant A accesses Tenant B resource | 403/404 |
| AFF-API-006 | Service-role/Admin SDK credential unavailable | fail closed; no fallback to client trust |

## Execution prerequisites

- Firebase CLI and `@firebase/rules-unit-testing` availability must be inspected.
- An isolated Emulator configuration must be created without pointing at a production project.
- Tests must run only against the Emulator; no deploy command is permitted.
- Backend tests must use mocked Supabase verification or isolated test credentials, never production tokens.
- Record exact command, toolchain versions, exit code, and test counts in `TEST_REPORT.md`.

## Acceptance

This document is not evidence that tests passed. Mark tests PASS only after execution against the isolated Emulator and backend test harness. Do not enable Firebase integration or change `FIREBASE_ENTITY_API_ENABLED=false` until all required tests pass and the identity/tenant model is reviewed.
