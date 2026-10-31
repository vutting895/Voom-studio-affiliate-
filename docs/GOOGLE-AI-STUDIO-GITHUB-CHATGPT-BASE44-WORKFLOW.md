# Google AI Studio → GitHub → ChatGPT → Base44 Workflow

## Current repository

- Repository: `vutting895/Voom-studio-affiliate-`
- Default branch: `main`
- Baseline inspected: `d93f21a31368fec5fbe6e13c27ff3c0f51cf9fae`
- Application stack: React, Vite, TypeScript, Express, Google GenAI SDK, Base44 SDK.
- Dependency lockfile: `bun.lock`.

## Required change flow

1. **Google AI Studio — author changes**
   - Work from the repository imported/linked in AI Studio.
   - Do not push feature work directly to `main`.
   - Before editing, pull the latest approved `main` changes into the AI Studio workspace.
   - Push work to a named feature branch. If the AI Studio GitHub integration cannot select a branch safely, export/download the project and use GitHub branch/PR workflow instead.
   - Never commit `.env`, access tokens, OAuth client secrets, API keys, or generated credential files.

2. **GitHub — source of truth**
   - `main` contains only reviewed and approved code.
   - Every change is isolated on a branch and submitted as a Pull Request.
   - CI must pass before review/merge.
   - Avoid simultaneous pushes from AI Studio and ChatGPT to the same branch. One editor owns a branch at a time.

3. **ChatGPT — review and implementation**
   - Inspect the current `main` SHA and the complete PR diff before editing.
   - Review security, API contracts, tenant isolation, secret handling, and regressions.
   - Make fixes only on the PR branch; do not bypass review or write directly to `main`.
   - Report test evidence and unresolved risks. A workflow run without inspectable successful steps is not a pass.

4. **Merge and sync**
   - Merge only after CI is green and the PR has been reviewed and approved.
   - Pull the merged `main` back into Google AI Studio before starting the next task.
   - Do not deploy from an unreviewed branch.

5. **Base44 — deployment gate**
   - Confirmed target: **Voom Studio AI** (`voom-studio-ai.base44.app`, App ID `6ae5de7da764c8825610ef62`).
   - This PR aligns the repository's Base44 app ID and API URL with that target; it does not prove that the Base44 app has been exported, linked, or deployed.
   - Before any deployment, export/backup the existing Base44 app and inspect entities, functions, auth, connectors, and data compatibility.
   - Keep access tokens and OAuth/API credentials in secure environment variables or Base44 secrets; never commit them.

## CI added by this PR

The workflow `.github/workflows/ci.yml` runs on Pull Requests targeting `main` and on pushes to `main`:

- `bun install --frozen-lockfile`
- `bun run lint` (TypeScript check)
- `bun run build` (Vite production build)

This is a validation pipeline, not a deployment pipeline. It does not call Base44, publish social posts, invoke paid AI APIs, or change production data.

## API access safety gate

- The server now blocks `/api`, `/entities`, `/oauth`, and `/auth` with HTTP 503 before parsing request bodies.
- This deliberately disables entity CRUD, Gemini/API proxy routes, scheduled publishing controls, and the current mock OAuth login/callback flow. It prevents unauthenticated access to in-memory customer data and prevents the server-side Base44/Gemini credentials from being exercised through these public routes.
- The static frontend may still render, but features that depend on these APIs will not work. This is a security containment state, not a completed production application.
- Do not remove the guard or enable API routes until a real authentication provider is selected, bearer/session tokens are verified server-side, every record is scoped to an authenticated tenant, authorization and input validation are enforced, and automated cross-tenant access tests pass.

## Publishing safety gate

- Social publishing is fail-closed in this branch: both server publishing entry points return `needs_connection` before calling TikTok, YouTube, Instagram, or Facebook.
- AutoPilot and the scheduled publishing workflow default to disabled; their public execution/control endpoints return HTTP 503 until authentication, tenant authorization, and explicit approval controls are implemented.
- This prevents the current mock Fleet state or placeholder OAuth data from being treated as a real successful publication.
- Do not remove this guard until authenticated user identity, tenant ownership, explicit per-post approval, platform-specific authorization, verified provider response IDs/URLs, and audit logging have been implemented and reviewed.
- A connected-looking demo channel or a generated URL is not evidence that a real account is connected or a post was published.

## Base44 live-app audit (read-only)

Target app verified: **Voom studio ai**, App ID `6ae5de7da764c8825610ef62`; app status is `ready`, published URL is `https://voom-studio-ai.base44.app`, and its only Base44 branch is `main`. The Base44 GitHub connection reports `connected: false`, so no automatic or manual GitHub sync is configured. No Base44 source export was obtained in this audit.

The read-only Base44 security scan completed with these findings:
- **High: ownership checks missing in privileged functions.** `base44/functions/publishPost/entry.ts` can act on caller-supplied post IDs or all globally queued posts without checking ownership. `base44/functions/renderProjectVideo/entry.ts` accepts caller-supplied project IDs and uses service-role access without verifying project ownership. This can let one signed-in user trigger publishing or paid rendering for another user's records.
- **High: dependency advisory.** Base44 reports `zod@3.25.76` below the fixed `4.6.6` version (major upgrade required).
- **Vite advisories:** Base44 reports `vite@8.2.0` with six advisories (one high, four medium, one low); safe fixed version reported as `8.3.3`.
- No hardcoded secrets were found by this scan. Static code analysis is disabled (`static_code_enabled: false`), so an empty static finding list is not a clean static-analysis result.
- The live `VideoProject` sample still has `auto_post: true`; the schema default is also `true`. No `ScheduledPost` records were returned. This conflicts with the GitHub branch's intended AutoPost-off posture.
- Base44 app headers currently block iframe embedding; browser-feature restrictions are not enabled.

These findings were **not changed in Base44 main**. The Base44 app has only a main branch and is not connected to the GitHub repo, so editing it directly would bypass the required PR-only workflow. Do not enable publishing or deploy further changes until a safe Base44 branch/GitHub link is established and the ownership checks, AutoPost default/data, dependency upgrades, and static analysis are addressed and re-scanned.

## NOVA CODE AI integration contract

The intended central AI service is the separate canonical repository `vutting895/VOOM_SYSTEM-NOVA-AI`, not a local model embedded in this affiliate app.

- NOVA implementation candidate: [PR #182](https://github.com/vutting895/VOOM_SYSTEM-NOVA-AI/pull/182), branch `feat/nova-code-ai-api-20261031`, head `038a7dff93523e2d60a660d1487f4a2c0814cfb1`. It remains Draft/open and is not merged to NOVA `main`.
- Candidate Preview: https://deploy-preview-182--voomsystem.netlify.app (Netlify reported the preview ready for the exact PR head; this is not production activation).
- Discovery API: `GET https://voomsystem.netlify.app/api/code/agents` and `GET https://voomsystem.netlify.app/api/code/skills`. The exact Base44 origin `https://voom-studio-ai.base44.app` is allowed by the NOVA PR's CORS helper.
- Registry contains six NOVA CODE AI agents and 46 skills. Discovery is metadata-only; it does not execute a model, access repositories, or run tools.
- Request API: `POST /api/code/requests` currently requires a verified Supabase Bearer JWT and returns `503 nova_code_agent_runtime_not_enabled` after validation. No task is queued or executed.
- A Base44 access token is **not** a Supabase JWT. The integration must use a reviewed service-to-service identity mapped to this Base44 app/tenant, or a verified Supabase user session. Do not pass a Base44 token as a Supabase token, expose shared secrets in browser code, or embed service credentials in the frontend.
- The required service identity, tenant mapping, durable job store, agent runtime, approval controls, and production deployment are not yet provisioned or verified. Thus this is an API integration candidate, not an active end-to-end connection.

### Base44 implementation constraint

The Base44 account reports only a `main` branch and no GitHub repository connection. Direct sandbox file access is unavailable on the current workspace plan (the Base44 tool reports that sandbox-bridge requires Builder plan or above); the Builder edit path consumes credits. No Builder edit, Base44 source change, secret provisioning, or deployment was performed. Do not bypass the PR-only workflow by editing Base44 `main` directly. First establish a reviewed branch/GitHub integration path or a user-approved no-cost code-editing route.

## Current known blockers / follow-up gates

- Verify the Voom Studio AI app export/backup and resource compatibility before any deployment.
- Inspect whether the existing Base44 app can be exported/linked through the CLI on the current plan.
- Add a deployment workflow only after target app identity, credentials, preview/staging behavior, and rollback procedure are verified.
- The repository currently has no existing `.github/workflows` workflow; the new CI is the first automated validation gate.
- The current `server.ts` includes public Express API routes. Before production exposure, perform a dedicated authentication/authorization and tenant-isolation review; CORS alone is not access control.
