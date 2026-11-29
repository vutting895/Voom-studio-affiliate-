# File Verification Record — Affiliate Firestore Guard

Verification timestamp: 2026-11-30T04:13:00+07:00
Tool/environment: GitHub repository connector for write/readback; Python SHA-256 calculation in isolated analysis runtime
Source revision: branch created from PR #73 head `c264ccc93ba23b245f776ae30bf4d0a893177d4b`
Branch: `feature/affiliate-firestore-deny-by-default-20261130`

| File | Size (bytes) | SHA-256 | Verification |
|---|---:|---|---|
| `firebase/affiliate.firestore.rules` | 510 | `e14479bc5e95cb269b4765b49d3dc5fd6a64cd7135e921ed44fa28b29c15232a` | GitHub write returned commit; readback pending |
| `docs/security/AFFILIATE-FIRESTORE-EMULATOR-TEST-PLAN.md` | 2683 | `b7b5768b5ce1f1fdd16741bad551446c1a9e3a8bb7eb2efffbd80ceb8b69ff8a` | GitHub write returned commit; readback pending |

## Scope and checks

- Created a separate Affiliate rules file; existing root `firestore.rules` was not changed.
- Rule policy is explicit default-deny for all client reads/writes because Supabase JWT is not Firebase Rules authentication.
- Added a test matrix covering unauthenticated, Firebase-authenticated, Supabase-JWT-only, unknown-path, and privileged-claim client cases.
- Documented separate backend authorization tests because Firebase Admin SDK bypasses Firestore Rules.
- No Firebase Emulator tests executed; Firebase CLI, emulator configuration, and rules-unit-testing dependency have not yet been established.
- No production database access, writes, rules deployment, billing changes, merge, or deploy performed.

## Result

Implementation artifacts created. Runtime validation is NOT RUN. Marking the security tests PASS is prohibited until isolated Emulator and backend tests execute successfully.
