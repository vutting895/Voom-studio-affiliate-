# Affiliate Social OAuth — Developer App Setup

Scope: vutting895/Voom-studio-affiliate- only. No NOVA app, database, secrets, or deployment is shared.

Status: Setup guide and Dashboard links only. No provider Developer App has been created, no client credentials have been issued, no callback endpoint is active, and no social account is connected by this change.

## Important distinction

The VOOM Dashboard is the control panel for initiating OAuth and displaying connection status. It is not a substitute for provider-owned Developer App registration. Each provider requires a developer app/client in its own developer console, approved products/scopes, an HTTPS redirect URI, and owner consent. The browser must never receive a provider client secret or long-lived token.

The new Dashboard shows callback URIs only when `VITE_OAUTH_CALLBACK_ORIGIN` is explicitly configured to the verified API origin. It never derives OAuth callbacks from `window.location.origin`, because the frontend host may not route `/api/oauth/*` to the backend. These are the proposed callback paths:

| Provider | Proposed callback path |
|---|---|
| TikTok | /api/oauth/tiktok/callback |
| Instagram | /api/oauth/instagram/callback |
| YouTube | /api/oauth/youtube/callback |
| Facebook Page | /api/oauth/facebook/callback |

These paths are not implemented or active yet. Leave `VITE_OAUTH_CALLBACK_ORIGIN` unset until the backend callback routes are implemented, deployed, and verified. Do not register them in a production Developer Console until the backend callback routes are implemented, deployed, and verified on the configured API origin (or a reviewed reverse proxy is in place). The correct full URI is https://<verified-api-origin><callback-path>; never use the Netlify frontend origin if its /api path does not route to the backend.

## TikTok

1. Sign in to https://developers.tiktok.com/apps/ using the owner's developer account.
2. Create an app under the correct owner/organization.
3. Add Login Kit and configure Web.
4. Register the exact HTTPS callback from the VOOM Dashboard after the backend route is live.
5. Start with user.info.basic. Request Content Posting API products/scopes only after deciding the publishing workflow and reviewing eligibility/app-review requirements.
6. Keep the client secret server-side. Validate state, exchange authorization codes server-side, refresh/revoke tokens, and never log token values.

Official references:
- https://developers.tiktok.com/docs/en/getting-started-create-an-app
- https://developers.tiktok.com/docs/en/login-kit-web
- https://developers.tiktok.com/docs/en/login-kit-overview

## Instagram

1. Sign in to https://developers.facebook.com/apps/.
2. Create a Meta app owned by the operator/organization.
3. Choose the Instagram API login product that matches the actual account type and intended use. Determine whether the account is a professional account and whether Instagram Login or Facebook Login is the correct route.
4. Register the exact HTTPS callback after the backend route is live.
5. Request only the identity/insight/publishing permissions needed for the confirmed use case. Submit required app review/business verification where Meta requires it.
6. Keep all app secrets and access tokens on the server. Verify the returned Instagram account identity and ownership before enabling publishing.

Official entry points:
- https://developers.facebook.com/apps/
- https://developers.facebook.com/docs/instagram-platform/

## YouTube

1. Open https://console.cloud.google.com/apis/credentials using the account that will own the project.
2. Create/select a Google Cloud project and enable YouTube Data API v3.
3. Configure the OAuth consent screen and branding, then create an OAuth 2.0 Client ID of type Web application.
4. Add the exact HTTPS callback as an Authorized redirect URI. Scheme, host, path and trailing slash must exactly match the request.
5. Start with the least necessary account identity scopes. Request https://www.googleapis.com/auth/youtube.upload only when upload is explicitly enabled. Complete Google verification requirements for sensitive scopes and production use.
6. Store the client secret and refresh token only in the backend secret store. Support token revocation and re-consent.

Official references:
- https://developers.google.com/youtube/data/guides/authentication
- https://developers.google.com/identity/protocols/oauth2/web-server
- https://developers.google.com/identity/protocols/oauth2/production-readiness/policy-compliance

## Facebook Page

1. Sign in to https://developers.facebook.com/apps/.
2. Create/choose a Meta app owned by the operator/organization and configure the appropriate Facebook Login product.
3. Decide which Facebook Page(s) the owner will administer. Personal login does not by itself prove Page ownership or publishing permission.
4. Register the exact HTTPS callback after the backend route is live.
5. Request Page discovery, read, and publishing permissions only as required by the selected product/API path. Complete App Review and Business Verification where required.
6. Validate Page identity and granted permissions before enabling Page publishing.

Official entry points:
- https://developers.facebook.com/apps/
- https://developers.facebook.com/docs/facebook-login/

## Release gates before enabling any Connect button

- The actual production API origin is confirmed and routes the callback path to the backend.
- A random one-time state is bound to the authenticated VOOM owner/session and verified on callback.
- OAuth authorization codes are exchanged only on the backend over HTTPS.
- Provider client secrets, access tokens and refresh tokens are encrypted at rest and never sent to the browser, logs, Git, notebook outputs, or CI artifacts.
- Token expiry, refresh, revoke, reconnect, deletion, least-privilege scopes and account ownership are tested.
- The data store is explicitly Affiliate-owned and has reviewed access controls. The currently shared Supabase project must not be assumed isolated from NOVA/MT5.
- Provider app review/verification is completed for the requested products and permissions.
- Real account end-to-end tests pass; account status is derived from server verification, never from a UI toggle or client-supplied value.
- Social publishing remains OFF until a separate explicit release approval after actual provider publish tests.

## Safe setup workflow

1. Owner opens each provider Developer Console from the Dashboard.
2. Owner creates the app/client and provides only non-secret identifiers when requested for configuration.
3. Owner configures the exact redirect URI after the backend deployment is proven.
4. Owner places client secrets directly in the approved backend secret manager; do not paste them into ChatGPT, issues, pull requests, source code, or Kaggle.
5. VOOM verifies OAuth, token storage, account identity and scopes before enabling Connect.