# Affiliate Provider Backend Boundary

## Product boundary

- **Shopee Affiliate** and **Lazada Affiliate** are the only product, tracking-link, order and commission sources.
- **TikTok** is a marketing and content-publishing channel only.
- **TikTok Shop Affiliate is explicitly excluded**. Do not add its API, product catalog, tracking links, commission reports or credentials.
- Provider credentials and OAuth tokens must remain server-side. Never accept secrets or tokens from request bodies, browser storage, logs or chat.

## Current implementation state

The initial backend boundary in `server/affiliateIntegrations/providerStatus.ts` is deliberately fail-closed. It reports capabilities without claiming that any provider is connected.

| Provider | Role | Current safe mode | Blocked until verified |
|---|---|---|---|
| Shopee | Affiliate products and commissions | Manual link entry + portal report import | Product search API, tracking-link API, live commission sync |
| Lazada | Affiliate products and commissions | Manual link entry + portal report import | Product search API, tracking-link API, live commission sync |
| TikTok | Marketing and publishing | Manual export | OAuth, Direct Post, scheduled Direct Post |

A configuration flag or secret reference is not proof of provider access. API access must be verified with provider-issued credentials, documented scopes, an authenticated read-only request, and an auditable response. No provider calls are made by this boundary module.

## TikTok Content Posting release gates

Before any Direct Post implementation is enabled:

1. Register a TikTok Developer App and add the Content Posting API product.
2. Obtain approval for `video.publish` and creator authorization for that scope.
3. Implement one-time OAuth state validation, authorization-code exchange, refresh/revoke handling, and owner-bound identity checks.
4. Store tokens in an encrypted server-side vault; never in browser-visible tables.
5. Implement the required creator-info UX, creator-selected privacy, editable caption, content preview, commercial-content disclosure, explicit consent, and post-status polling/webhooks.
6. Pass TikTok's API client audit before enabling public Direct Post. Unaudited clients are restricted to private posting.
7. Confirm the intended app use is eligible under TikTok's Content Sharing Guidelines. Those guidelines disallow apps designed only for internal use or for uploading content to accounts managed by the app owner/team; this may prevent a private, single-owner automation app from receiving Direct Post approval.

Until all gates are verified, use manual export and require the account owner to finish publishing in TikTok.

## Marketplace API release gates

### Shopee

Shopee Affiliate Open API access is subject to program eligibility and approval. The Thailand Help Center currently lists a monthly order threshold and content/reach criteria. Do not assume that ordinary affiliate account approval grants Open API access. Keep portal-based link creation and report import available.

### Lazada

Lazada Affiliate Portal reporting and campaign links are separate from Seller Center/Open Platform APIs. Do not use seller APIs as a substitute for publisher/affiliate APIs. Enable a technical adapter only after Lazada provides the relevant affiliate API access and documentation for this publisher account.

## Data and attribution rules

- Persist source marketplace, product ID/URL, tracking-link ID, sub-ID, event timestamp, order state, commission amount/currency, cancellation/refund state, and provider evidence.
- Do not infer TikTok views/clicks caused Shopee/Lazada orders unless a valid attribution mechanism explicitly supports that conclusion.
- Do not fabricate product prices, commission rates, order counts, clicks, or revenue.
- Preserve provider exports as evidence and reconcile corrections/refunds before reporting net commission.
- Owner identity must come from the verified server-side Supabase session, never request-body owner fields.

## Next implementation phases

1. Resolve the current owner-auth and persistence security PRs against current `main`; do not activate external integrations on the existing development owner bypass.
2. Add authenticated, owner-scoped marketplace connection metadata and encrypted secret storage after schema/RLS and restore review.
3. Implement Shopee and Lazada adapters only against provider-issued affiliate API documentation and credentials; retain CSV import as a supported fallback.
4. Implement TikTok OAuth and Content Posting UX only after confirming app eligibility, developer access, approved scope and audit requirements.
5. Run exact-head Linux CI, provider contract tests using sandbox/test credentials, owner-vs-foreign-owner integration tests, and a manual end-to-end test before deployment.

No migration, secret, OAuth activation, external API call, scheduled job, Direct Post or production deployment is performed by this PR.
