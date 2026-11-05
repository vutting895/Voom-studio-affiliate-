# Affiliate → NOVA Video API adapter

## Separate identity boundary
- Affiliate requests pass the existing Affiliate Supabase bearer authentication and configured-owner gate first.
- The user separately signs in to the NOVA Supabase Auth project from the Affiliate UI.
- The NOVA access/refresh tokens live in JavaScript module memory only. They are not placed in localStorage, cookies, Affiliate Supabase, server logs, or an Affiliate service-role context.
- The browser sends the NOVA token to the same-origin Affiliate proxy using X-NOVA-Access-Token. The proxy forwards it only as Authorization: Bearer to the fixed NOVA_VIDEO_API_BASE_URL.
- The NOVA Worker independently verifies the token and uses the same user JWT plus publishable key for PostgREST/RLS. No service-role key is shared.

## Configuration
Frontend build-time public variables:
- VITE_NOVA_SUPABASE_URL
- VITE_NOVA_SUPABASE_PUBLISHABLE_KEY

Affiliate server runtime variable:
- NOVA_VIDEO_API_BASE_URL — HTTPS Worker origin only; no path, username, password, query or fragment. HTTP is allowed only for loopback test/dev.

Do not configure the URL until NOVA PR #215 is independently reviewed, approved, deployed, and its deployed SHA/URL is verified. Do not use https://voomsystem.netlify.app as the Worker API URL. The Affiliate proxy calls Worker server-to-server, so its browser-origin CORS allowlist must not be broadened for this integration.

## Capability boundary
The adapter supports read-only skills, project listing/creation and blocked job request recording. Current NOVA Video is metadata-only: video_generation is blocked_no_free_gpu, analysis/edit/export are blocked_worker_unavailable, executionEnabled=false and estimatedCost=0. No media upload/Image-to-Video, worker dispatch, generation, analysis, editing or export is available. A 202 response means request recorded, not video generated.

## Verification still required
- Run the Affiliate typecheck, unit/safety tests and build on this PR head.
- Verify NOVA exact-head Worker CI on PR #215.
- Obtain independent security review and isolated two-user NOVA Supabase staging proof.
- Deploy the NOVA Worker only through its separately approved release path and verify exact deployed SHA before setting NOVA_VIDEO_API_BASE_URL.
- No secret, production setting, database migration, deployment, paid resource or billing change is made by this adapter PR.
