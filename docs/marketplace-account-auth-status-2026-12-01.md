# Marketplace account connection status — 2026-12-01

## Scope

This repository is the isolated VOOM Studio Affiliate application. This document does not authorize changes to NOVA, shared Firebase resources, or any shared Supabase project.

## Verified state

- YouTube OAuth: not connected; provider OAuth endpoint/callback is currently disabled.
- Shopee Affiliate: not connected; provider OAuth/API endpoint is currently disabled.
- Lazada Affiliate: not connected; provider OAuth/API endpoint is currently disabled.
- Live product retrieval: not implemented.
- Social publishing: fail-closed / queue-only; publishing remains disabled.

The previous runtime defaults and `/api/system/connect-apis` endpoint could return fabricated connected states, IDs, emails, commission tiers, and sync timestamps without provider authorization. This patch removes those false positives and makes the legacy endpoint fail closed.

## Provider prerequisites

Before implementing each live adapter, obtain the provider-approved application credentials and confirm the applicable program/API access for the account owner:

- YouTube: Google Cloud OAuth client configuration and approved YouTube Data API scopes.
- Shopee: approved Shopee Affiliate/Open Platform application access and the current official signing/token protocol for the applicable Thailand program.
- Lazada: approved Lazada Open Platform/LazAffiliate application access and the current official authorization/token protocol for the applicable Thailand program.

Secrets must be stored only in the isolated Affiliate deployment's secret store. Never commit client secrets, access tokens, refresh tokens, signing keys, or raw account passwords.

## Required implementation gates

1. Implement one provider adapter at a time from current official provider documentation.
2. Use cryptographically random one-time OAuth state, server-side state binding, exact redirect URI allowlists, expiry, replay protection, and PKCE where the provider supports/requires it.
3. Exchange authorization codes only on the server; encrypt tokens at rest; scope records to the verified Supabase owner UUID; never trust client-supplied owner IDs.
4. Verify provider identity and required scopes before setting an account to connected.
5. Expose status as disconnected, authorization_pending, connected, reauthorization_required, or error based on persisted verified evidence.
6. Add mocked protocol tests and callback security tests before any live provider credential is used.
7. Keep product pulls read-only. Keep publishing/auto-post disabled until separately approved and independently tested.

## Current blocker

No provider application credentials, redirect URI registration evidence, or account-owner consent event is available in this repository session. A user must complete provider consent in the official authorization page after the application is configured. Do not ask the user to send passwords or OTP codes in chat.

## Validation status

This change removes fabricated state only. It does not implement live OAuth, live product retrieval, or publishing. Build, lint, and tests must run on the exact branch head before merge. No deployment or production mutation is authorized by this document.
