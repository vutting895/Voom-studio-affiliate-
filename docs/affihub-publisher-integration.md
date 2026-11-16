# AffiHub Publisher Plugin Integration (Branch Proposal)

## Status and safety

This integration is isolated on `feature/affihub-publisher-plugin-integration`, based on main SHA `a3404d2bdd8df51fbc3e83eb5f7c7594605d2f2d`. Production `main` is unchanged.

Current repository behavior is intentionally fail-closed:
- `functions/publishDuePosts.ts` delegates to `socialPublishingDisabled`.
- `functions/socialPublishingGuard.ts` denies provider publishing and keeps OAuth disabled.
- `functions/socialPublishingRouteGuards.ts` rejects publish routes.
- No provider credentials or verified OAuth connections were found in this review.

Do not remove these guards until the release gates below are implemented and independently verified.

## Capability separation

Commerce/product acquisition credentials must not be reused for social publishing:
- Shopee Partner/Open Platform: eligible product data and affiliate-link operations only.
- Lazada Open Platform: product data; its Video Media API uploads seller video assets into Seller Media Center and can attach a VideoID to product listings. This is not a generic social/Reels posting API.
- TikTok Content Posting API, Meta Graph API, and YouTube Data API are independent social publishing integrations with their own OAuth grants.

## Provider contracts

| Platform | Adapter | Publish mode | Required capability |
|---|---|---|---|
| TikTok | `TikTokContentPublisher` | Direct Post | `video.publish`; creator-info query; direct-post approval/audit; privacy selection |
| TikTok | `TikTokDraftUploader` | Draft upload | `video.upload`; user completes publishing in TikTok |
| Facebook Reels | `FacebookPageReelsPublisher` | Page Reels | Page token; `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`; Page Reels upload phases |
| Instagram Reels | `InstagramReelsPublisher` | Container + publish | Professional account; `instagram_basic`, `instagram_content_publish`, linked Page and relevant Page scopes under Facebook Login |
| Shopee Video | `ShopeeManualHandoff` | Manual | Build ready-to-post package; do not claim creator auto-publishing without official API evidence |
| Lazada | `LazadaProductMediaAdapter` | Seller product media | Video Media API can create seller media assets and attach VideoID to product listing; not social posting |
| YouTube Shorts | `YouTubeVideoPublisher` | Video upload | YouTube Data API v3, `youtube.upload`; Shorts eligibility is not a separate upload endpoint |

## Required queue state machine

`draft -> queued -> publishing -> processing -> posted`

Additional terminal/action states:
- `needs_connection`
- `manual_action_required`
- `retryable_failed`
- `permanent_failed`

A TikTok `publish_id`, Instagram container ID, Facebook upload/video ID, or YouTube upload response is not by itself proof that publication completed. Poll provider processing/status where supported and record the provider-confirmed post identifier and URL before marking `posted`.

## Server-side security requirements

1. OAuth callback must validate state, exact redirect URI, tenant/user binding, and provider response.
2. Store access/refresh tokens only in encrypted server-side tenant-scoped storage.
3. Never return tokens to browser clients; redact credentials from logs and error messages.
4. Refresh tokens server-side and handle expiry/revocation/reauthorization.
5. Check tenant ownership on every account, queue, status, and publish operation.
6. Use idempotency keys and worker leases to prevent duplicate posts on retries or concurrent workers.
7. Record explicit user consent for account, video, caption, visibility/privacy, and publish action.
8. Keep production publishing feature flags OFF until provider-specific tests and approval evidence pass.

## Release gates

- [ ] TikTok app configured; `video.publish` / `video.upload` approval and user grant verified separately; direct-post audit state recorded.
- [ ] Meta app configured; Facebook Page token and permissions verified; Page Reels upload flow tested.
- [ ] Instagram Professional account linked and publishing scopes approved; container processing and publish tested.
- [ ] Shopee manual handoff tested in the app.
- [ ] Lazada seller-media upload and product attachment tested separately from social posting.
- [ ] YouTube OAuth grant and upload processing tested.
- [ ] Encrypted token vault, tenant isolation, refresh/revocation, redaction, idempotency, rate limits, and audit logs tested.
- [ ] Provider contract tests cover success, missing scope, expired token, rate limit, timeout, duplicate retry, and provider-side processing failure.
- [ ] Independent code review and staging evidence approved before any production flag change.

## Next implementation boundary

The current branch documents the integration contract only. It does not implement OAuth callbacks, token storage, provider adapters, or live posting. Do not configure secrets or enable production posting as part of this documentation change.
