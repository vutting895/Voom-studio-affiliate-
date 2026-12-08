# Affiliate Domain Persistence & Shared Identity Alignment

**Specification:** v1.2  
**Date:** 2026-12-08  
**Status:** Draft — architecture and Dev/Test contract only  
**Repository:** `vutting895/Voom-studio-affiliate-`  
**Baseline:** `main` at `fb525660d0b75f6eba84e50fd5373d247e6d3435`

> This document records an architecture decision and acceptance contract. It does not authorize production changes, database migrations, deployment, credentials, provider integrations, or paid resources.

## 1. Decision summary

- Keep Affiliate as independent BU-03 and retain its repository boundary.
- Preserve Zero-Cost First and Single-owner First.
- Reuse canonical identity and authorization contracts; do not create a duplicate ecosystem Identity Registry or RBAC service.
- Derive owner identity from authenticated server context. Never trust caller-supplied owner, tenant, BU, role, scope, or capability fields.
- Do not treat process-local queues as cross-instance concurrency control.
- Do not report a mutation as successful until its durable write has been acknowledged.
- Do not migrate until the canonical Affiliate database project and environment are explicitly verified.

## 2. Ownership boundaries

| Capability | Accountable owner | Affiliate responsibility |
|---|---|---|
| Human identity integration and Gateway | NOVA | Consume trusted identity context; never validate caller metadata as grants |
| Shared Auth/RBAC, tenant/BU membership and grants | WS-06 Shared Services | Consume verified decisions; no duplicate membership/grant store |
| AI orchestration | VOOM Core Brain | Consume only scoped, trusted context |
| Canonical schemas and compatibility rules | VOOM Shared Contracts | Follow versioned contracts |
| Affiliate domain data and workflows | Affiliate BU | Own campaigns, missions, evidence metadata, attribution, commissions and payout lifecycle |
| Cross-repository governance | VOOM Ecosystem | Follow approved work orders and evidence requirements |

**Dependency status:** The Shared Contracts ownership work order assigns Shared Auth/RBAC and Service Registry to WS-06, but the current read-only inventory did not verify an active WS-06 repository/runtime or authoritative membership/grant store. Therefore Affiliate must not claim shared authorization is live. Keep this dependency blocked until source, owner, contract version and runtime evidence are verified.

## 3. Initial authorization mode — Single-owner First

1. Authenticate using the approved Supabase Auth integration.
2. Treat the verified subject as a human identity only; it is not proof of tenant membership or BU permission.
3. Resolve the configured owner from trusted server configuration and compare it to the authenticated subject.
4. Ignore or reject caller-supplied `owner_id`, `created_by_id`, tenant, BU, role, scope and capability fields as authorization evidence.
5. Missing/invalid authentication must deny access; missing mandatory security configuration must fail closed.
6. Do not activate multi-tenant access until WS-06 membership/grant resolution and cross-tenant isolation are implemented and tested.

Suggested response semantics: 401 invalid/missing authentication; 403 authenticated but unauthorized; 503 mandatory auth/authorization configuration unavailable. Exact route behavior must be verified against implementation and host configuration.

## 4. Persistence contract

### 4.1 Current blockers

The inspected implementation contains a legacy snapshot model keyed by `state_key`, with no owner-scoped version/CAS contract. The in-process write queue does not serialize writes across multiple server instances. A state-save callback that is not awaited cannot serve as durable acknowledgement.

The canonical Affiliate database target is not yet established by this review. Do not assume the Core/NOVA Supabase project or another project is approved for Affiliate.

### 4.2 Required behavior

A future implementation must provide:

- Owner-scoped records and server-derived ownership.
- Atomic version comparison and update at the database boundary.
- Explicit stale-write conflict results.
- Durable acknowledgement before successful mutation responses.
- Idempotent retries for retriable operations.
- Fail-closed behavior on persistence errors.
- No silent fallback to unscoped legacy snapshots or process memory in production.
- Auditable success, conflict, rejection and failure outcomes.

Proposed logical key: `(owner_id, state_key)`.

Proposed operation: `expected_version → atomic compare-and-swap → durable write → version + 1`.

Results: `saved`, `conflict`, or `failed`. An ordinary `ON CONFLICT DO UPDATE` without an atomic expected-version condition is not sufficient CAS.

### 4.3 Domain data

Affiliate owns campaigns, missions, product references, source evidence, clicks, leads, orders, attribution, commission calculations, disputes, chargebacks, payout liabilities and publishing records.

Clicks, leads, registrations and unverified order events are activity metrics, not verified revenue.

Commission lifecycle: `Pending → Verified → Approved → Paid`, with `Rejected`, `On Hold` and `Disputed` states. Each transition requires source evidence, actor, timestamp, contract/terms version and calculation trace as applicable.

## 5. Evidence and publishing boundaries

- Evidence metadata and evidence-file storage are separate capabilities. Metadata records do not prove that a file was uploaded, retained, owner-isolated or verified by a provider.
- Do not claim campaign eligibility, mission qualification, commission, revenue or payout without the corresponding authoritative evidence.
- Keep publishing disabled by default. Missing product/media/caption data must block publishing; never substitute demo or stock assets as if they were approved campaign content.
- Provider OAuth/API, public publishing, attribution and payout remain separately gated by verified terms, credentials, scopes and Owner Approval.

## 6. Integration sequence

1. Verify the canonical Affiliate database project, environment, owner and migration history.
2. Inspect and fix server-side owner derivation and caller-supplied owner override paths.
3. Define and test the durable persistence/CAS contract in isolated Dev/Test.
4. Verify route-level authentication and authorization coverage.
5. Complete WS-06 reuse/extend/integrate preflight and obtain its verified contract/runtime details.
6. Integrate shared authorization only after the dependency is real and testable.
7. Conduct independent security review and exact-head CI/runtime verification before any production gate.

## 7. Acceptance criteria

- Invalid or expired identity is rejected.
- Missing mandatory auth configuration fails closed.
- Non-owner access is denied.
- Caller-supplied owner identity cannot override authenticated identity.
- Cross-owner reads and writes are denied.
- Unscoped legacy snapshots are not silently adopted.
- Successful writes survive process restart.
- A failed durable write cannot return mutation success.
- Concurrent stale writes return conflict rather than overwriting newer data.
- Idempotent retries do not duplicate domain records.
- Evidence access is owner-scoped and storage policies are verified.
- Publishing remains disabled until provider and content eligibility gates pass.
- Runtime claims are tied to exact deployed commit and environment evidence.

## 8. Scope and approval boundary

**Permitted in isolated Dev/Test:** documentation, contract fixtures, unit/integration tests, local test databases, security regression tests and feature-branch implementation after the relevant work item is accepted.

**Not authorized by this document:** Main merge, production database/schema/RLS changes, deployment, new paid services, new credentials, OAuth activation, public publishing, payout execution, or creation of a WS-06 repository/runtime.

## 9. Current status

Architecture direction is documented; implementation and production readiness are not established. PR #88/#90 and existing issue records must be reviewed at their current exact heads before merge decisions. Passing a subset of CI checks is not equivalent to security approval or production readiness.

Related records:
- [Affiliate Production Readiness Issue #18](https://github.com/vutting895/Voom-studio-affiliate-/issues/18)
- [Affiliate Mission Pilot Issue #82](https://github.com/vutting895/Voom-studio-affiliate-/issues/82)
- [Shared Identity Ownership Work Order](https://github.com/vutting895/voom-shared-contracts/blob/main/work-orders/WO-2026-12-05-002-identity-governance-ownership-contract-devtest.md)
