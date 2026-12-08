# Marketplace account connection status — 2026-12-01

## Scope

This repository is the isolated VOOM Studio Affiliate application. This document does not authorize changes to NOVA, shared Firebase resources, or any shared Supabase project.

## Verified state

- YouTube OAuth: not connected; provider OAuth endpoint/callback is currently disabled.
- Shopee Affiliate: not connected; provider OAuth/API endpoint is currently disabled.
- Lazada: not connected; no Lazada app credentials, redirect URI registration, or account consent evidence is available.
- Live marketplace product retrieval: not implemented.
- Social publishing: fail-closed / queue-only; publishing remains disabled.

The previous runtime defaults and `/api/system/connect-apis` endpoint could return fabricated connected states, IDs, emails, commission tiers, and sync timestamps without provider authorization. This patch removes those false positives and makes the legacy endpoint fail closed.

## Provider-specific facts and prerequisites

### YouTube

Google's official YouTube Data API documentation requires OAuth 2.0 for private channel data and upload/management operations. Public metadata alone can use an API key. For VOOM to access the user's channel or upload videos, the owner must consent through Google's authorization server, and the application needs a configured Google Cloud OAuth client, enabled YouTube Data API v3, exact authorized redirect URI, and only the required scopes.

Official references:
- https://developers.google.com/youtube/data/guides/authentication
- https://developers.google.com/identity/protocols/oauth2/web-server

### Shopee Thailand Affiliate

Shopee Thailand's Help Center states that Affiliate Open API access is not automatic. Applicants must submit the Affiliate Open API form and pass Shopee's review. The published criteria include more than 1,000 affiliate orders per month, evidence of a substantial website/social audience (traffic/reach/engagement), and high-quality content. Approval is at Shopee's discretion.

This is an API-access application gate, not a generic account-password login. The user must first have an approved Shopee Affiliate account and then obtain written/API-console approval and the current credentials/protocol issued for that account. Do not assume ordinary Shopee seller Open Platform credentials are interchangeable with Affiliate Open API credentials.

Official references:
- https://help.shopee.co.th/portal/4/article/198622
- https://help.shopee.co.th/portal/10/article/123889

### Lazada Thailand

Lazada Open Platform's official documentation describes seller-data authorization as OAuth 2.0, with the seller logging in to Lazada and authorizing the application. The app must first be created in Lazada Open Platform, the callback URL must match the registered URL, and the required API permission groups must be active. The authorization endpoint is documented for Thailand as part of the supported country group.

This documents seller Open Platform authorization; it does not by itself prove that the user's Lazada Affiliate reporting/commission APIs are included. The exact affiliate product/report API entitlement must be confirmed in the user's app console or Lazada Affiliate program before implementing those endpoints.

Official references:
- https://open.lazada.com/apps/doc/doc?docId=108260&nodeId=10533
- https://open.lazada.com/apps/doc/api
- https://open.lazada.com/apps/doc/doc?docId=108131&nodeId=10533

## Required implementation gates

1. Implement one provider adapter at a time from the current official documentation and the exact app category/permissions granted to the user's account.
2. Use cryptographically random one-time OAuth state, server-side state binding, exact redirect URI allowlists, expiry, replay protection, and PKCE where the provider supports/requires it.
3. Exchange authorization codes only on the server; encrypt tokens at rest; scope records to the verified Supabase owner UUID; never trust client-supplied owner IDs.
4. Verify provider identity and required scopes/entitlements before setting an account to connected.
5. Expose status as disconnected, authorization_pending, connected, reauthorization_required, or error based on persisted verified evidence.
6. Add mocked protocol tests and callback security tests before any live provider credential is used.
7. Keep product pulls read-only. Keep publishing/auto-post disabled until separately approved and independently tested.

## Current blockers

- No Google Cloud OAuth client ID/secret or registered redirect URI is available in this session.
- No Shopee Thailand Affiliate Open API approval or app credentials are available; approval is subject to Shopee's published eligibility review.
- No Lazada Open Platform app credentials, registered redirect URI, or confirmed affiliate-report API entitlement are available.
- The account owner must complete provider consent in the official authorization page after the app is configured. Do not send passwords or OTP codes in chat.

## Validation status

This change removes fabricated state only. It does not implement live OAuth, live product retrieval, or publishing. Build, lint, and tests must run on the exact branch head before merge. No deployment or production mutation is authorized by this document.
