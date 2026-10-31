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
   - Do not run `base44 deploy` until the target app is explicitly confirmed.
   - The repository currently hardcodes Base44 App ID `6ae5cbb4b622045a0030a6b8` and `urban-auto-clip-flow.base44.app`.
   - The separately inspected Voom Studio AI app has App ID `6ae5de7da764c8825610ef62` and URL `voom-studio-ai.base44.app`.
   - These identifiers do not match. Treat this as a blocking target-environment mismatch; do not change IDs or deploy until the owner confirms whether this repository should remain attached to Urban Auto Clip Flow or be migrated to Voom Studio AI.
   - Use Base44 CLI only after target confirmation and a reviewed export/backup. Keep app IDs and credentials in ignored local config or secure environment variables, never in source files.

## CI added by this PR

The workflow `.github/workflows/ci.yml` runs on Pull Requests targeting `main` and on pushes to `main`:

- `bun install --frozen-lockfile`
- `bun run lint` (TypeScript check)
- `bun run build` (Vite production build)

This is a validation pipeline, not a deployment pipeline. It does not call Base44, publish social posts, invoke paid AI APIs, or change production data.

## Current known blockers / follow-up gates

- Confirm the intended Base44 target app (the two App IDs above differ).
- Inspect whether the existing Base44 app can be exported/linked through the CLI on the current plan.
- Add a deployment workflow only after target app identity, credentials, preview/staging behavior, and rollback procedure are verified.
- The repository currently has no existing `.github/workflows` workflow; the new CI is the first automated validation gate.
- The current `server.ts` includes public Express API routes. Before production exposure, perform a dedicated authentication/authorization and tenant-isolation review; CORS alone is not access control.
