# Affiliate Firebase Isolation — Architecture Decision

Date: 2026-11-30
Status: DESIGN / IMPLEMENTATION GATE CLOSED
Base revision: `a3404d2bdd8df51fbc3e83eb5f7c7594605d2f2d`
Branch: `feature/affiliate-firebase-isolation-20261130`

## 1. Verified current repository behavior

The current `src/services/firebase.ts` is NOVA-oriented, not an Affiliate Firebase adapter:

- It imports `../../firebase-applet-config.json`.
- That config points to Firebase project `gen-lang-client-0303086234` and named database `ai-studio-voomautomarketin-f85ba1f8-eb64-4a18-8c88-b4b9c209355b`.
- The service initializes Firebase Auth and Firestore, performs a startup read against `test/connection`, and writes to `users/{uid}` and `nova_creations/{id}`.
- The checked-in `firestore.rules` contains rules for `users`, `nova_creations`, `admins`, and the connection probe. These are not Affiliate collection rules.
- The Affiliate UI/API already has a separate Supabase Auth flow: `src/services/supabaseAuth.ts` stores Supabase sessions; `src/services/apiClient.ts` sends its access token; `server/supabaseAuth.ts` verifies it through Supabase Auth `/user`.
- `server/affiliatePersistence.ts` currently persists Affiliate state/entities through Supabase REST using server-only service-role credentials.

Conclusion: Do not repoint the existing NOVA Firebase config or replace the existing Firebase service. Doing so would couple Affiliate changes to NOVA data and identity behavior.

## 2. Target Firebase project discovery

Owner-provided web-app configuration identifies project `vooaffililet` (project number `547920833342`).

A read-only Firebase CLI metadata lookup on 2026-11-29 found:
- Database ID: `ai-studio-novabackendhubap-437dd1af-f447-4a95-bc28-a471261bdb6d`
- Edition: `ENTERPRISE`
- Type: `FIRESTORE_NATIVE`
- Location: `us-west1`
- `freeTier: true`
- `freeTierLimited: true`

This proves only the metadata flag. It does not prove no billing account is linked, no usage can incur charges, or that the database belongs to Affiliate. The database identifier appears to reference a separate AI Studio/NovaBackendHub workload. Data ownership and client dependencies are unverified.

Decision: candidate only; do not set it as Affiliate Core and do not read/export existing documents.

## 3. Identity and data boundaries

For the current Affiliate application:
- Supabase Auth remains the sole user identity provider.
- Express continues verifying Supabase access tokens server-side.
- Firebase Auth must not be initialized by the Affiliate frontend as a second identity provider.
- Any future Firestore server access must map the verified Supabase user UUID to an explicit owner/tenant field. Never trust owner or tenant IDs supplied by the browser.
- Do not expose Firebase Admin credentials or Supabase service-role credentials in browser code.
- NOVA Firebase project/config, collections, rules and runtime remain untouched.

## 4. Safe implementation sequence

1. Keep the NOVA Firebase adapter and its config unchanged.
2. If Firebase is later approved for Affiliate, add a distinct server-side adapter with explicit environment variables and a server-only Admin SDK credential strategy; do not reuse `firebase-applet-config.json`.
3. Keep the Affiliate database ID unset until ownership, billing, region, and Auth boundaries are approved.
4. Design Affiliate-only collections with immutable `ownerId` / tenant ownership and audit metadata.
5. Add emulator tests for unauthenticated denial, owner access, cross-owner denial, immutable ownership, and server-only privileged operations.
6. Validate cost controls and data residency before any production integration.
7. Migrate data only after a documented backup, rollback, source-of-truth decision, and reconciliation plan.

## 5. Initial Affiliate collection proposal (not deployed)

- `affiliate_users/{uid}`
- `affiliate_video_projects/{projectId}`
- `affiliate_scheduled_posts/{postId}`
- `affiliate_social_accounts/{accountId}` (credential references only; no raw tokens)
- `affiliate_media_assets/{assetId}`
- `affiliate_ai_jobs/{jobId}`
- `affiliate_audit_logs/{eventId}`

Every tenant-owned document must include a server-validated `ownerId`. OAuth tokens, refresh tokens, API keys, client secrets and raw credentials must never be stored in Firestore documents.

## 6. Explicit non-actions

This design change does not:
- modify `main`;
- change NOVA Firebase configuration or rules;
- select or create a Firestore database;
- read or export existing Firestore documents;
- enable Firebase Entity API;
- change Firebase Auth providers, billing, Hosting, Cloud Run, or Secrets;
- deploy rules, functions, hosting, or backend;
- migrate or write production data.

## 7. Acceptance gates

Before enabling Affiliate Firebase:
- [ ] Existing database owner and dependent applications verified.
- [ ] Billing linkage and project plan verified; budget/alerts and hard usage controls understood.
- [ ] Region decision documented for Thailand users and backend compute.
- [ ] Identity mapping from verified Supabase UUID documented and tested.
- [ ] Affiliate-only security rules pass Firestore Emulator tests.
- [ ] No cross-tenant reads/writes in negative tests.
- [ ] Backup/rollback and migration plan approved.
- [ ] Runtime feature flag remains off until all gates pass.
