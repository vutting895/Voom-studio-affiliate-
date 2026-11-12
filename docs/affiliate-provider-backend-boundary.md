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


## Commission CSV preview contract

The backend includes a **read-only preview parser** for canonicalized Shopee and Lazada affiliate commission exports. It does not call either provider, write to Supabase, or infer a connection state.

### Canonical CSV columns

Required headers (exact names after trimming and lowercasing):

- `order_id`
- `order_status`
- `ordered_at`
- `currency`
- `commission_amount`

Optional headers:

- `product_id`
- `product_name`
- `tracking_id`
- `sub_id`
- `updated_at`
- `refund_amount`

Example:

```csv
order_id,order_status,ordered_at,currency,commission_amount,product_id,tracking_id,refund_amount
ORD-1001,settled,2026-11-11T12:30:00+07:00,THB,25.50,SKU-9,sub-a,0
```

This is a **canonical mapping template**, not a claim that either provider exports these exact header names. Provider-specific source files must be mapped to the canonical headers after the source report format has been inspected. Preserve the original export as evidence.

### Validation and safety

- Shopee and Lazada are the only accepted marketplace identifiers; TikTok Shop Affiliate is rejected.
- Maximum input size: 5 MB; maximum data rows: 10,000; maximum columns: 32; maximum field length: 2,048 characters.
- Strict quoted-field parsing; duplicate/unknown headers and inconsistent row widths are rejected.
- Timestamps require ISO 8601 with an explicit timezone.
- Currency must be a three-letter code; amounts allow at most two decimal places.
- Duplicate order/product/tracking keys are rejected from the preview to avoid double counting.
- Invalid rows are reported with row numbers and error codes.
- Partial previews are not marked `ok`; all rejected rows require reconciliation.

### Deliberate non-features

- No provider API calls, OAuth, token handling, scraping or automatic report downloads.
- No database writes, commission settlement, payout calculation or attribution inference.
- No automatic mapping from an uninspected provider export format.
- No TikTok views/clicks-to-marketplace-order attribution is inferred.

The preview function is ready for unit validation, but it is not yet exposed as an HTTP route. Route exposure requires the owner-authentication and durable owner-scoped persistence security gates to be merged and verified.
