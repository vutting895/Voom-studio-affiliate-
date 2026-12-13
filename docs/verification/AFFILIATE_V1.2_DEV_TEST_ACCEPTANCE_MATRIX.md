# Affiliate v1.2 — Dev/Test Acceptance Matrix

**Date:** 2026-12-08  
**Status:** Proposed test contract; no test execution claimed  
**Related specification:** [AFFILIATE_DOMAIN_PERSISTENCE_SHARED_IDENTITY_V1.2.md](../architecture/AFFILIATE_DOMAIN_PERSISTENCE_SHARED_IDENTITY_V1.2.md)

| ID | Test scenario | Expected result | Evidence required | Current status |
|---|---|---|---|---|
| AUTH-01 | Missing/invalid/expired bearer token | 401; no protected data | Exact-head route test | Partial source/CI evidence; runtime unverified |
| AUTH-02 | Mandatory auth config missing | Fail closed, normally 503 | Host config fixture + route test | Must verify |
| AUTH-03 | Authenticated non-owner | 403 | Exact-head integration test | Must verify |
| AUTH-04 | Client spoofs owner_id/created_by_id | Server identity wins; spoof rejected/ignored | Regression test for every write route | Known source risk; must verify fix |
| AUTH-05 | Caller spoofs tenant/BU/role/capability | No privilege elevation | Contract and route tests | Shared WS-06 runtime unavailable/unverified |
| TENANT-01 | Cross-owner read | Denied; no row leakage | Two-owner DB integration test | Not proven |
| TENANT-02 | Cross-owner write/update/delete | Denied; no mutation | Two-owner DB integration test | Not proven |
| PERSIST-01 | Durable save then process restart | Data survives restart | Isolated DB integration evidence | Not proven |
| PERSIST-02 | Persistence failure during mutation | API must not report success | Fault-injection test | Fire-and-forget path identified; must fix |
| PERSIST-03 | Two concurrent writes with same expected version | One succeeds; stale writer gets conflict | Multi-connection concurrency test | Not proven |
| PERSIST-04 | Retry same idempotency key | One logical operation | Retry/replay integration test | Partial PR coverage; exact head must be checked |
| PERSIST-05 | Legacy unscoped snapshot present | Explicitly reject/quarantine; no silent adoption | Migration/compatibility test | Not proven |
| EVID-01 | Owner requests another owner's evidence | Denied | Storage policy + signed URL test | File storage not implemented/proven |
| EVID-02 | Evidence metadata without actual file/provider proof | Must not be labelled verified | Domain lifecycle test | Metadata only; provider verification absent |
| REV-01 | Click/lead/registration without verified order | Not counted as verified revenue | Ledger/reporting test | Must verify |
| COMM-01 | Commission transition lacks source evidence/terms version | Reject or hold | Lifecycle transition test | Must verify |
| PUB-01 | Missing product/media/caption or unapproved asset | Publishing blocked | Scheduler/dispatch test | Demo fallback risk identified; must verify |
| WS06-01 | Membership/grant resolver absent or unavailable | Deny/unavailable; no local fallback grants | Resolver contract fixture | Dependency blocked |
| WS06-02 | Wrong subject/tenant/BU/action/resource/audience/request binding | Deny | Signed-context contract tests | Runtime not implemented/proven |
| OPS-01 | Production readiness claim | Requires exact deployed SHA, environment, test and security evidence | Release evidence record | Not ready |

## Release gate

Do not merge or deploy based only on this matrix. Every applicable test must pass on the exact proposed commit. Production readiness additionally requires verified database ownership, reviewed migration/RLS policies, security review, rollback plan, and Owner Approval.

## Evidence format

For every test run record: repository, branch, commit SHA, workflow/run URL, environment, test command, result, timestamp, and relevant artifact/log reference. Mark a test **PASS** only when that evidence exists. Use **NOT RUN**, **BLOCKED**, or **FAIL** otherwise.
