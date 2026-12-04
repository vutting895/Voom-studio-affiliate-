# Zernio Social Provider Contract

**Repository:** `vutting895/Voom-studio-affiliate-`  
**Base:** `main` at `fb525660d0b75f6eba84e50fd5373d247e6d3435`  
**Development branch:** `feature/zernio-social-provider-contract-20261205`  
**Date:** 2026-12-05  
**Status:** Contract proposal only — no provider runtime, OAuth flow, publishing, deployment, or production credential changes are authorized by this document.

## 1. Objective

Define a provider-neutral boundary for VOOM Studio Affiliate to consume social account capabilities through Zernio, without coupling affiliate attribution, commission calculation, product catalog, or campaign ownership to Zernio.

Initial rollout is read-only. Publishing remains fail-closed.

## 2. Provider boundary

The application backend owns authorization, tenant isolation, approval state, audit records, and business rules. A Zernio adapter may translate application requests into Zernio operations, but must not become the source of truth for VOOM campaign, affiliate, or commission data.

Proposed application interface:

```ts
type SocialPlatform = "tiktok" | "instagram" | "facebook" | "youtube";

type SocialAccount = {
  provider: "zernio";
  providerAccountId: string;
  platform: SocialPlatform;
  handle?: string;
  displayName?: string;
  profileUrl?: string;
  connectionStatus: "connected" | "disconnected" | "reauthorization_required" | "unknown";
  capabilities: {
    readProfile: boolean;
    readPosts: boolean;
    readAnalytics: boolean;
    publish: boolean;
    manageComments: boolean;
    manageMessages: boolean;
  };
  checkedAt: string;
};

interface SocialProvider {
  listAccounts(platform?: SocialPlatform): Promise<SocialAccount[]>;
  getAccount(accountId: string): Promise<SocialAccount>;
  getAccountHealth(accountId: string): Promise<{
    healthy: boolean;
    checkedAt: string;
    issues: string[];
  }>;
  listPosts(accountId: string, cursor?: string): Promise<{
    items: Array<{
      providerPostId: string;
      permalink?: string;
      caption?: string;
      publishedAt?: string;
      metrics?: Record<string, number>;
    }>;
    nextCursor?: string;
  }>;
  getAnalytics(accountId: string, range: { from: string; to: string }): Promise<{
    metrics: Record<string, number>;
    range: { from: string; to: string };
  }>;
}
```

This is a proposed contract, not existing compiled code. Platform-specific capabilities must be reported from provider evidence; do not infer permissions from a connected status.

## 3. Security and tenant isolation

- Zernio credentials and provider tokens must remain server-side in an approved secret store; never expose them to browser code, logs, analytics payloads, or client-visible errors.
- Every request must pass the existing Supabase authentication and owner/tenant authorization boundary.
- Resolve provider account IDs from server-side tenant-owned mappings. Never accept an arbitrary account ID from a client as sufficient authorization.
- Enforce least privilege. Initial integration must request/read only account, profile, posts, health, and analytics data.
- Redact credentials, authorization headers, refresh tokens, and private message content from logs.
- Apply request timeouts, bounded retries, rate-limit handling, schema validation, and idempotent read behavior.
- Record audit events for actor, tenant, provider account, operation, result, and timestamp without recording secrets.

## 4. Publishing release gate

Publishing is explicitly out of scope for this phase. The adapter must not expose an enabled publish path until all of the following are separately implemented, tested, and approved:

1. Verified provider authorization and account-to-tenant ownership.
2. Server-side secret storage and rotation/revocation handling.
3. Content validation, platform-specific media constraints, and permission checks.
4. VOOM owner approval with immutable approval evidence.
5. Idempotency keys, duplicate-post prevention, retry policy, and reconciliation.
6. Audit trail and a tested kill switch.
7. Separate explicit approval to enable publishing.

Until then, all manual and scheduled publish endpoints remain fail-closed. A queued item is not a published item; never fabricate a permalink or success state.

## 5. Affiliate and business-data boundary

Zernio is a distribution/measurement provider only. VOOM remains authoritative for:
- Product and marketplace records.
- Affiliate links, sub-ID, and campaign attribution.
- Commission rates, earned commission, and settlement evidence.
- Content approval, campaign ownership, and business reporting.

Provider analytics must be stored with source, account, metric, period, retrieval time, and freshness metadata. Do not equate platform views/engagement with affiliate clicks, orders, or commission.

## 6. Implementation sequence

**Phase A — Read-only discovery**
- Verify connected accounts and provider health.
- Map account IDs to the authenticated VOOM tenant.
- Read profile, posts, and analytics; persist only approved non-secret fields.
- Display last-sync time and stale/error states.

**Phase B — Read-only validation**
- Unit tests for response mapping, missing fields, pagination, timeouts, rate limits, tenant isolation, and secret redaction.
- Integration tests using non-production credentials and read-only operations.
- Verify no publishing callback or external publish endpoint can be invoked.

**Phase C — Publishing proposal**
- Produce a separate threat model, permission matrix, approval UX, idempotency/reconciliation design, and test evidence.
- Request explicit authorization before any publishing implementation or activation.

## 7. Acceptance criteria for this contract phase

- [ ] Contract is reviewed and merged through a pull request; no direct main changes.
- [ ] No credentials or tokens are committed.
- [ ] No production deployment or database mutation.
- [ ] Existing publishing guards remain unchanged and fail-closed.
- [ ] Read-only implementation is proposed separately with tests and evidence.
- [ ] TikTok, Instagram, Facebook, and YouTube capabilities are verified independently rather than assumed equivalent.

## 8. Known repository constraints at baseline

At the recorded main SHA, `functions/socialPublishingGuard.ts` and `functions/socialPublishingRouteGuards.ts` explicitly disable social publishing and OAuth until secure provider authorization and tenant-scoped token storage exist. Existing tests assert that provider publish callbacks are not invoked. These guards must not be bypassed as part of read-only integration.

## 9. Non-goals

This document does not connect Zernio to the application runtime, create OAuth credentials, enable auto-publishing, publish/schedule content, change Meta/TikTok account settings, alter affiliate commission logic, deploy services, or modify production data.
