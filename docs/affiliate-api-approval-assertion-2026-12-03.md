# Affiliate API approval assertion — 2026-12-03

## Scope and provenance

The account owner reported in ChatGPT on 2026-12-03 that Shopee Affiliate and Lazada Affiliate accounts are both registered and that API access has now been approved ("ได้แล้ว") after being asked whether API access had been approved.

This is an owner-reported assertion. It is not yet independently verified against provider consoles, approval emails, issued credentials, API responses, or granted permission scopes. Do not represent either provider as connected on this basis alone.

## Current verified implementation state

- Repository: `vutting895/Voom-studio-affiliate-`.
- Safety baseline: PR #75, branch `fix/marketplace-fake-connected-state-20261201`, head `95951b2e2ba896d4a0d921256462ae04bfb8e687`.
- PR #75 remains Draft / Open / Unmerged at the time of this record.
- Exact-head Affiliate CI run `46786723529` completed successfully.
- Marketplace account defaults remain disconnected; Auto Pull remains disabled.
- Live Shopee/Lazada Affiliate API adapters and verified account authorization are not yet implemented.
- This record does not authorize merge, deployment, production mutation, automatic product pulls, or publishing.

## Required evidence before implementation can call a provider

For each platform separately, obtain through a secure owner-controlled channel:

1. Provider's written approval or console evidence showing the exact Affiliate API product/access entitlement.
2. The official API documentation/version and enabled endpoint/permission list for that entitlement.
3. Credential type and required signing/authentication protocol (record names and metadata only; never commit secret values).
4. A registered callback/redirect URI if the provider flow requires one.
5. The provider's test/sandbox availability, rate limits, pagination, and data freshness semantics.

Credentials must be entered directly into an approved backend secret store. Never paste secrets into ChatGPT, commit them to Git, expose them to browser code, or write them to logs.

## Implementation sequence

1. Implement a provider-neutral server-side adapter contract and explicit configuration/readiness checks.
2. Implement Shopee adapter only against the approved Affiliate API specification actually issued to this account.
3. Implement Lazada adapter only against the approved Affiliate API specification actually issued to this account; do not substitute Seller Open Platform APIs unless the Affiliate entitlement explicitly includes them.
4. Add mocked contract tests, signature/authentication tests, pagination/rate-limit tests, redaction tests, and negative authorization tests.
5. Verify account identity and at least one read-only API response per provider before persisting a connected state.
6. Keep product retrieval manual/one-shot until separately approved; keep Auto Pull and all publishing disabled.

## State vocabulary

- `approval_reported`: owner reports provider approval; no provider evidence reviewed yet.
- `credentials_configured`: credentials are present in the backend secret store; values remain undisclosed.
- `connected`: successful provider authentication plus verified account identity and required entitlement.
- `error` / `reauthorization_required`: only when based on an actual provider response.

Do not collapse approval, credentials configuration, and successful connection into one status.
