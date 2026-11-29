# File Verification Record — Affiliate Firestore Guard

Verification timestamp: 2026-11-30T04:13:00+07:00
Tool/environment: GitHub repository connector for write/readback; Python SHA-256 calculation in isolated analysis runtime
Source revision: branch created from PR #73 head `c264ccc93ba23b245f776ae30bf4d0a893177d4b`
Branch: `feature/affiliate-firestore-deny-by-default-20261130`

| File | Size (bytes) | SHA-256 | Git blob SHA | Verification |
|---|---:|---|---|---|
| `firebase/affiliate.firestore.rules` | 510 | `e14479bc5e95cb269b4765b49d3dc5fd6a64cd7135e921ed44fa28b29c15232a` | `49c7df027ab72ae0e0590d814fed54416f78a1de` | Readback content matched authored content |
| `docs/security/AFFILIATE-FIRESTORE-EMULATOR-TEST-PLAN.md` | 2683 | `b7b5768b5ce1f1fdd16741bad551446c1a9e3a8bb7eb2efffbd80ceb8b69ff8a` | `15aa20c48705f3f12b13a74bd7949bf3dd8619cd` | Readback content matched authored content |
| `docs/security/AFFILIATE-TENANT-ISOLATION-AUDIT.md` | 3629 | `705878f7a545ede6d6b6f6bfc07a2e2d996a01ff5be94008be8d27470c0aaec` | `59430fce1ef220e5b131b6c7cd08fbce9ac3dbb8` | Readback content matched authored content |

## Scope and checks

- Created a separate Affiliate rules file; existing root `firestore.rules` was not changed.
- Rule policy is explicit default-deny for all client reads/writes because Supabase JWT is not Firebase Rules authentication.
- Added a test matrix covering unauthenticated, Firebase-authenticated, Supabase-JWT-only, unknown-path, and privileged-claim client cases.
- Audited Supabase token verification, owner resolution, route-level owner gates, legacy sentinel owner defaults, and process-global in-memory state.
- Documented separate backend authorization tests because Firebase Admin SDK bypasses Firestore Rules.
- No Firebase Emulator or Node test suite executed; Firebase CLI, emulator configuration, and rules-unit-testing dependency have not yet been established.
- No production database access, writes, rules deployment, billing changes, merge, or deploy performed.

## Result

All three created files were read back from GitHub and matched the authored content. Runtime validation is NOT RUN. Marking the security tests PASS is prohibited until isolated Emulator and backend tests execute successfully.
