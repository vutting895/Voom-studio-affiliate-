# Affiliate → NOVA Video API adapter

## Identity and request boundary
- Browser requests to the Affiliate proxy use the existing Affiliate Supabase bearer session.
- The existing `ownerApiGate` in `server.ts` verifies the Affiliate session through Supabase Auth and restricts the workspace to its configured owner before the bounded 6 KB proxy JSON parser runs.
- The user separately signs in to the NOVA Supabase Auth project from the Affiliate UI.
- NOVA access/refresh tokens remain in JavaScript module memory only. They are not written to localStorage, cookies, Affiliate Supabase, logs, or the Affiliate service-role context.
- The browser sends the NOVA token to the same-origin Affiliate proxy using `X-NOVA-Access-Token`; the proxy forwards it only as `Authorization: Bearer` to the fixed `NOVA_VIDEO_API_BASE_URL`.
- The NOVA Worker independently verifies the NOVA token and applies NOVA-side owner/RLS controls. Affiliate owner authentication and NOVA identity are separate boundaries.

## Configuration
Public browser values (must be provided at image build time, never service-role keys):
- `VITE_NOVA_SUPABASE_URL`
- `VITE_NOVA_SUPABASE_PUBLISHABLE_KEY`

Server-only runtime value:
- `NOVA_VIDEO_API_BASE_URL` — HTTPS Worker origin only; no path, username, password, query or fragment. HTTP is accepted only for loopback tests/development.
- Keep it blank until NOVA PR #215 is independently reviewed, approved, deployed, and its deployed SHA/origin are verified. Do not use the Netlify trading UI URL as a Worker API origin.

The Dockerfile declares only public `VITE_NOVA_*` build arguments. This PR does not set Fly build args, Fly secrets, host variables, or deploy the app.

## Capability boundary
The adapter supports metadata-only skills, project listing/creation and blocked job request recording. Current NOVA Video is metadata-only:
- `video_generation` is `blocked_no_free_gpu`
- `video_analysis` and `video_edit_export` remain unavailable until a verified worker exists
- `executionEnabled=false`
- `estimatedCost=0`
- Image-to-Video is disabled because media upload/storage has not been implemented

A successful HTTP 202 means the request was recorded, not that a video was rendered. No GPU job, provider/model call, image upload, social publishing, or paid resource is invoked by this adapter. The legacy Affiliate `/api/ai/generate-video` route now returns HTTP 503 with `VIDEO_GENERATION_DISABLED`; both video entry points use the NOVA metadata panel and no longer show a stock video as generated output.

## Verification before activation
- Exact-head Affiliate CI (typecheck, safety tests and frontend build).
- Exact-head NOVA PR #215 CI and independent security review.
- Two distinct authenticated test users on staging; verify Affiliate owner denial and NOVA tenant/RLS denial independently.
- Deploy NOVA Worker only through its approved release path; verify deployed SHA before setting the server-only NOVA Worker origin.
- Add the two public NOVA Supabase build arguments through the normal reviewed build configuration before releasing the Affiliate UI.
- No production database migration, Fly secret change, host configuration mutation or deployment is performed by this PR.
