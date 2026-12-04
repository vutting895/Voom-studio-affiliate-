# Zernio Provider Contract Mapping Plan

**Repository:** `vutting895/Voom-studio-affiliate-`  
**Baseline:** `main` at `fb525660d0b75f6eba84e50fd5373d247e6d3435`  
**Adapter dependency:** PR #84 head `35e484828d5ef093abde4be5cb766695cc1e08b8`  
**Contract reference:** PR #83, `docs/ZERNIO_SOCIAL_PROVIDER_CONTRACT.md`  
**Status:** Design/evidence only. No runtime wiring, OAuth, publishing, credentials, production DB changes, or deployment.

## 1. Purpose

Specify how the existing low-level GET-only Zernio client can be adapted to the provider-neutral interface in PR #83. This plan intentionally separates verified upstream schema facts from unresolved assumptions. It is not evidence of a working integration.

## 2. Verified upstream response models

The official generated Zernio Rust SDK currently documents:

- `GET /v1/accounts`: `AccountsListResponse` with `accounts`, `hasAnalyticsAccess`, optional `pagination`, and optional warning/status metadata.
- `ListedAccount`: `_id`, `platform`, `profile_id`, optional `username`, `display_name`, `profile_url`, `is_active`, optional `needs_reconnection`, optional `capabilities`, and other provider fields.
- `GET /v1/posts`: `PostsListResponse` with optional `posts` and optional `pagination`.
- `Post`: optional `_id`, `content`, `status`, `platforms`, `created_at`, `updated_at`, and other optional fields.
- `PlatformTarget`: optional `platform`, `account_id`, `custom_content`, `status`, `platform_post_id`, `platform_post_url`, and `published_at`.
- Posts list supports `accountId`, `profileId`, `cursor`, `limit`, and `view=summary`; cursor is opaque and must be passed back unchanged with the same filters and sort order.
- `GET /v1/analytics`: paginated list/single-post response. The list response includes optional `posts`, `pagination`, `overview`, `accounts`, and `hasAnalyticsAccess`. Each analytics post may contain a `PostAnalytics` object with nullable metric fields.
- Analytics requires the Zernio Analytics add-on. Date range maximum is 366 days; the documented default is 90 days when omitted.

Official schema references:
- https://github.com/zernio-dev/zernio-rust/blob/main/docs/AccountsListResponse.md
- https://github.com/zernio-dev/zernio-rust/blob/main/docs/ListedAccount.md
- https://github.com/zernio-dev/zernio-rust/blob/main/docs/PostsListResponse.md
- https://github.com/zernio-dev/zernio-rust/blob/main/docs/Post.md
- https://github.com/zernio-dev/zernio-rust/blob/main/docs/PlatformTarget.md
- https://github.com/zernio-dev/zernio-rust/blob/main/docs/AnalyticsListResponse.md
- https://github.com/zernio-dev/zernio-rust/blob/main/docs/AnalyticsListResponsePostsInner.md
- https://github.com/zernio-dev/zernio-rust/blob/main/docs/PostAnalytics.md
- https://github.com/zernio-dev/zernio-rust/blob/main/docs/AnalyticsApi.md

## 3. Contract mapping matrix

| VOOM contract | Upstream source | Proposed mapping | Confidence / gate |
|---|---|---|---|
| `providerAccountId` | `ListedAccount._id` | Exact string | Verified |
| `platform` | `ListedAccount.platform` | Allow only contract enum: TikTok, Instagram, Facebook, YouTube. Other Zernio platforms must be excluded or represented through a separately approved contract expansion; never cast blindly. | Verified enum mismatch |
| `handle` | `username` | Copy only when string | Verified |
| `displayName` | `display_name` / JSON camelCase `displayName` | Normalize generated snake_case model to documented JSON camelCase after fixture confirmation | Schema documented; wire naming needs fixture |
| `profileUrl` | `profile_url` / JSON camelCase `profileUrl` | Copy only when valid string | Schema documented; wire naming needs fixture |
| `connectionStatus` | `needs_reconnection`, `is_active` | `reauthorization_required` only when `needsReconnection === true`; otherwise keep `unknown` until semantics for `isActive` are verified. Do not equate disabled/hidden with disconnected. | Partial; no inferred state |
| `capabilities.readProfile` | Account listing fields | Do not claim profile-read capability until endpoint/permission semantics are established. | Blocked |
| `capabilities.readPosts` | GET posts endpoint + read key | True only after read-only permission and profile scope are confirmed in integration evidence. | Integration gate |
| `capabilities.readAnalytics` | `hasAnalyticsAccess` and analytics endpoint | True only when entitlement is explicitly true and read request is authorized; otherwise false. | Schema verified; entitlement fixture needed |
| `capabilities.publish` | VOOM release gate | Always false in this phase | Required safety invariant |
| `capabilities.manageComments`, `manageMessages` | Not part of this adapter | Always false | Required safety invariant |
| `getAccount(accountId)` | GET accounts list | Resolve only within configured profile; page through account cursor if needed, then match exact `_id`. | Requires cursor implementation |
| `getAccountHealth` | GET `/accounts/{id}/health` | Do not normalize until exact response schema is obtained and fixture-backed. Invalid/unknown shape must fail closed. | Blocked: response schema not documented in checked model set |
| `listPosts(accountId,cursor)` | GET posts with `accountId`, fixed `profileId`, `cursor`, `limit`, `view=summary` | Validate account belongs to configured profile first; pass cursor unchanged; map only posts and platform target matching account. | Schema verified; integration fixture needed |
| `providerPostId` | `Post._id` | Exact string; reject missing ID | Verified |
| `permalink` | Matching `PlatformTarget.platformPostUrl` | Copy only valid public URL for requested account target | Verified field |
| `caption` | Matching `PlatformTarget.customContent`, else `Post.content` | Prefer account-specific content override, then top-level content; omit if not retained/null | Verified fields |
| `publishedAt` | Matching target `publishedAt` | Use target timestamp; omit for non-published/no timestamp | Verified field |
| `nextCursor` | `PostsListResponse.pagination.nextCursor` | Return unchanged when non-empty; omit/null on final page | Verified |
| `metrics` | GET analytics list response `posts[].analytics` | Optional. Only include finite numeric metrics. Never turn null/missing into zero. Avoid one analytics request per post. | Schema verified; aggregation and pagination tests needed |
| `getAnalytics` | Analytics list response | Aggregate numeric metrics across all pages for exact account/profile/date filter only after pagination is complete; preserve requested range. | Needs explicit aggregation semantics and tests |

## 4. Important contract defects / decisions required

1. **Platform enum is narrower than Zernio.** Upstream supports many more platforms. The adapter must allow-list the four contract platforms rather than cast arbitrary provider strings to `SocialPlatform`.
2. **Capabilities are not all inferable.** A connected account does not prove publish, comments, messages, or profile scopes. Publishing/comments/messages remain false. Profile-read must remain false/unknown until the relevant read surface is proven.
3. **Connection state is ambiguous.** `needsReconnection` is a clear signal for reauthorization. The meaning of `isActive` must be verified before using it to infer connected/disconnected.
4. **Health payload lacks a verified schema in the checked official model set.** Do not synthesize `healthy` or `issues` from undocumented fields.
5. **Posts and analytics are separate resources.** The posts list does not itself guarantee metrics. Metrics are nullable and analytics add-on gated; the VOOM contract should mark metrics optional and define aggregation semantics.
6. **Account pagination matters.** Zernio can return a capped account list with a cursor. A single page cannot safely be treated as the complete account inventory.
7. **Analytics pagination and range limits matter.** All pages must be collected before aggregate totals are claimed. Enforce the 366-day maximum and avoid silently accepting the provider's 90-day default.

## 5. Recommended implementation sequence

### Slice A — Harden low-level adapter (separate from PR #84)
- Add explicit `platform`, `accountId`, `cursor`, `limit`, and `view=summary` query support with strict allow-listing.
- Preserve typed pagination envelopes for accounts and posts.
- Add account cursor traversal with a maximum page/record budget to prevent unbounded loops.
- Add tests for cursor pass-through, filter stability, malformed pagination, missing IDs, duplicate IDs, and profile scoping.

### Slice B — Provider-neutral mapper
- Create a separate mapper module with runtime schema guards.
- Normalize only fields supported by verified fixtures.
- Use conservative capability flags; `publish`, comments, and messages remain false.
- Make metrics optional and never coerce null/missing values to zero.
- Fail closed for unknown health response shapes.

### Slice C — Integration evidence
- Use a non-production Zernio API key with read permission and one profile scope, provisioned only in an approved server-side secret store.
- Capture redacted fixtures for accounts, health, posts, and analytics.
- Verify analytics entitlement and all pagination behavior.
- Add tenant-mapping and authorization tests before any HTTP route is exposed.

## 6. Explicit non-goals / safety

- No OAuth connection flow.
- No Zernio API key in source control, chat, browser code, or logs.
- No publishing, scheduling, retries, edits, deletes, or write endpoints.
- No runtime route wiring or frontend exposure.
- No production database mutation or deployment.
- Do not change the existing social publishing/OAuth guards.
- Keep dependent PRs Draft until schema mapping, tests, and security review are complete.

## 7. Acceptance checklist for implementation

- [ ] All account and post list envelopes validated.
- [ ] Pagination metadata retained and cursors passed through unchanged.
- [ ] Account IDs always verified against configured profile before account-specific reads.
- [ ] Contract platform enum enforced with explicit allow-list.
- [ ] Connection status and capabilities use only evidence-backed mappings.
- [ ] Health response schema backed by official documentation or redacted integration fixture.
- [ ] Analytics add-on state handled; null metrics remain null/omitted.
- [ ] Aggregation and full pagination tested.
- [ ] Timeout, abort, rate-limit, malformed JSON, error redaction, and secret redaction tested.
- [ ] No write method, runtime route, OAuth, production DB, or deployment introduced.
