# Google AI Studio Frontend Handoff — VOOM Studio Affiliate

## Purpose
Google AI Studio Build Mode is used to design and implement the frontend. GitHub is the source of truth. Backend/API ownership stays with the maintainer.

## Work area
- Frontend application: `src/`, `index.html`, and presentation assets/styles.
- UI work includes React components, layout, styling, responsive behavior, accessibility and presentation-only state.
- Keep changes inside the frontend work area unless a maintainer explicitly approves a cross-boundary change.

## Backend boundary — do not modify
- `server.ts`, `functions/`, persistence/data-store code, OAuth handlers, social-platform integrations, Docker/Fly configuration, deployment workflows and environment files.
- Do not change authentication, authorization, OAuth state handling, CORS, token storage, user roles, API routes, server-side Gemini calls or publishing behavior.
- Do not add, expose or commit API keys, tokens, OAuth credentials or customer data.
- Do not claim that a social account is connected, a video is rendered, or a post was published unless the backend returns verified success.

## API integration rules
- Use the existing frontend API client and the current server routes.
- Do not call Base44 services or reintroduce the Base44 SDK.
- Do not invent endpoints, payload fields, response schemas or mock success states.
- If a UI feature needs a missing endpoint or schema, write a TODO/API-contract proposal and report it for backend implementation; do not implement the backend.
- The Base44-to-self-hosted API migration is tracked separately in PR #7 and is not yet merged. Avoid depending on unmerged interfaces unless the maintainer explicitly asks you to work against that branch.

## Git workflow
1. Work only on `chore/google-ai-studio-frontend-handoff` or a new feature branch created from the latest reviewed base.
2. Never push directly to `main`, force-push, merge a PR or deploy.
3. Before syncing, pull the latest branch and inspect the diff. Never overwrite newer GitHub commits to resolve divergence.
4. Keep commits focused on frontend files. Open a PR for review.
5. Report changed files, screenshots/preview, build and typecheck results, and any unverified behavior. Do not claim checks passed unless they ran successfully.

## Project runtime
- Frontend: React 19 / TypeScript / Vite.
- Backend: Express / Node.js in `server.ts`.
- Gemini API calls must remain server-side.
- Production hosting/runtime configuration is maintainer-owned; do not deploy from AI Studio or alter Fly resources.
