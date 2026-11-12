# VOOM Studio Affiliate — Independent AI Video Studio Architecture

**Status:** architecture proposal / implementation baseline; not a production-ready video engine  
**Project boundary:** VOOM Studio Affiliate only  
**Baseline:** `main` at `a3404d2bdd8df51fbc3e83eb5f7c7594605d2f2d`  
**Target:** Full AI Video Studio with a zero-cost-first operating policy  
**NOVA dependency:** none. Do not import, call, share credentials with, or depend on NOVA Video services.

## 1. Decision and non-goals

Build an Affiliate-owned video workflow with independently versioned API contracts, job state, asset handling, worker, rendering pipeline, tests, and deployment configuration.

The first reliable zero-cost capability is **deterministic video assembly** from assets the owner uploads or is authorized to use: image/video clips, audio/voiceover, captions, transitions, and product overlays. Use FFmpeg as the open-source rendering primitive. Do not describe this as generative text-to-video.

Generative capabilities (script assistance, image generation, text-to-video, image-to-video, speech synthesis) are adapters behind explicit provider interfaces. They remain unavailable unless a provider has been reviewed, explicitly enabled, and verified against its actual free quota, data policy, and output contract. No paid API, trial auto-upgrade, credit-card fallback, or surprise billing is allowed.

This architecture does not authorize social publishing, OAuth activation, scheduling execution, or Auto-Pilot. Publishing remains OFF and separate from rendering.

## 2. Current repository constraints

- Existing UI and API contain legacy video concepts and sample/demo records; these are not evidence of generated media.
- Existing main has returned sample stock-video URLs in legacy paths. A media URL must never be represented as an output generated for a job unless it is an actual artifact produced by that job.
- PR #57 is an open draft that removes synthetic success from `POST /api/ai/generate-video` and `POST /api/ai/chat`. Keep its fail-closed intent. This architecture PR must not reintroduce those success paths or edit the same route.
- Existing owner authentication is a critical boundary. Every job, asset, and artifact read/write must derive owner identity from verified request context, never request-body owner fields or a default tenant.
- Do not use in-memory state as durable job state.

## 3. Target architecture

```text
Affiliate Web UI
  | authenticated owner session
  v
Affiliate Video API (control plane)
  | validate request / authorize owner / persist job
  v
Affiliate-owned job store + asset metadata
  |
  | claim queued job (lease + heartbeat)
  v
Affiliate Video Worker (separate process/container)
  |-- Script / storyboard adapter (optional AI provider)
  |-- Asset preparation (probe, normalize, validate)
  |-- Voiceover adapter (optional local TTS or approved provider)
  |-- FFmpeg composition and subtitles
  |-- Output probe + checksum + provenance
  v
Private artifact storage
  |
  v
Owner-scoped preview / download

Social publishing: separate subsystem; disabled by default.
NOVA: no connection.
```

### Control plane

Responsibilities:
- Authenticate the owner and authorize every job/asset/artifact operation.
- Validate the request and enforce file, duration, resolution, and resource limits.
- Create durable jobs with idempotency keys.
- Expose job status and sanitized errors.
- Never perform long-running rendering inside an HTTP request.
- Never expose worker filesystem paths or provider credentials.

### Worker / data plane

Responsibilities:
- Run as an Affiliate-owned worker with a separately scoped runtime identity.
- Claim jobs using a lease; heartbeat while processing; recover expired leases safely.
- Process only assets registered to the same owner and job.
- Use bounded CPU, memory, disk, concurrency, and execution time.
- Produce artifacts in a private location and write metadata only after verification.
- Be restart-safe and idempotent. A retry must not create duplicate billable provider calls or publish content.

## 4. Feature scope — Full Studio

| Capability | Zero-cost-first implementation | Gate |
|---|---|---|
| Product brief to script | Template/rule-based local workflow; optional AI adapter | AI adapter disabled until approved |
| Storyboard / scene planning | Structured scene editor and JSON contract | Validate duration and scene order |
| Image-to-video | Assemble authorized uploaded images with motion effects | Label as rendered slideshow, not generated footage |
| Video editing | FFmpeg trim, concat, crop, scale, transitions, audio mix | Worker integration tests |
| Voiceover | Uploaded audio first; optional local TTS | Voice quality and licensing review |
| Captions / subtitles | Local subtitle generation from approved script/transcript | Thai font/render tests |
| Product overlays / CTA | Template-based overlays | Claims and platform-safe-area review |
| Formats | 9:16, 16:9, 1:1 presets | Output dimensions verified by ffprobe |
| Preview / export | Private owner-scoped MP4 artifacts | Checksum and playback validation |
| Text-to-video / image-to-video | Provider adapter interface only | Disabled until free quota and rights are verified |
| Social publishing | Not part of this engine | OFF; separate approval required |

## 5. API contract (proposed; versioned and Affiliate-only)

Base path: `/api/affiliate-video/v1`

- `POST /jobs` — create a render/generation job; requires authenticated owner context and an idempotency key.
- `GET /jobs/:jobId` — retrieve owner-scoped status and progress.
- `POST /jobs/:jobId/cancel` — request cancellation; worker confirms terminal state.
- `GET /jobs/:jobId/artifacts` — list verified artifacts for the owner.
- `POST /assets` — register an uploaded asset after size/type/hash validation.
- `GET /assets/:assetId` — retrieve owner-scoped metadata.
- `GET /artifacts/:artifactId/download` — authorize and stream a private artifact.

No endpoint may accept an authoritative `owner_id` from the client. If a client includes one, reject it or ignore it in favor of verified auth context. Do not expose arbitrary URL fetch/import endpoints in the first release (SSRF risk).

### Job request shape

```json
{
  "mode": "assemble",
  "project_id": "owner-scoped-project-id",
  "profile": "vertical_9_16",
  "timeline": {
    "scenes": [
      {
        "asset_ids": ["owner-scoped-asset-id"],
        "duration_ms": 4000,
        "caption": "Product benefit",
        "voiceover_asset_id": null
      }
    ]
  },
  "export": {
    "container": "mp4",
    "video_codec": "h264",
    "audio_codec": "aac"
  }
}
```

This is a proposed contract, not a deployed API. Server-side schema validation must reject unsupported codecs, invalid durations, unknown assets, cross-owner references, excessive timelines, and unsupported profiles.

### Job states

```text
queued -> validating -> processing -> verifying -> completed
   |          |             |            |
   +----------+-------------+------------+-> failed
   +--------------------------------------> cancelled
```

Only `completed` may expose a downloadable artifact, and only after the worker verifies:
- output file exists and is non-empty;
- ffprobe can parse it;
- codec, duration, dimensions, and audio streams match the requested profile;
- SHA-256 is calculated;
- artifact metadata and owner association are durably committed.

Never infer completion from a queued task, provider acceptance, a placeholder URL, or a successful HTTP response alone.

## 6. Zero-cost policy

1. Default provider registry is empty/disabled.
2. No paid provider is called by default. No automatic provider fallback.
3. A free-tier adapter must declare provider, model/version, free quota source, quota limits, data retention/training policy, output rights, and a kill switch.
4. Local FFmpeg rendering is the initial baseline. Compute, disk, bandwidth, and hosting still have operational costs; “zero-cost” means no newly authorized paid API/service and must not be advertised as literally cost-free infrastructure.
5. If local worker resources are unavailable, return a truthful unavailable/queued state; do not silently route to a paid service.
6. Enforce maximum duration, resolution, concurrent jobs, storage use, and per-owner daily limits.
7. Never store provider secrets in source control, logs, client bundles, job payloads, or artifact metadata.

## 7. Security and media safety requirements

- Reuse the Affiliate verified-owner gate; do not create a second weaker authentication path.
- Every database query and storage key must be owner-scoped.
- Validate MIME by file signature/probe, not extension alone; cap upload bytes and decoded dimensions.
- Reject path traversal, symlinks, shell metacharacter injection, and arbitrary filesystem paths.
- Invoke FFmpeg with argument arrays (never concatenate user text into a shell command).
- Treat filenames, captions, prompts, metadata, and imported media as untrusted input.
- Do not fetch arbitrary user-supplied URLs in the first version.
- Store uploads and outputs privately; use short-lived, owner-authorized download responses.
- Sanitize logs and errors; do not expose local paths, tokens, stack traces, or provider payloads.
- Verify licensing/consent for music, voice, likeness, and all source footage.
- Add retention/deletion policy and cleanup tests before production storage is enabled.

## 8. Persistence model (proposed)

- `affiliate_video_jobs`: id, owner_id, project_id, idempotency_key, mode, profile, state, progress, request_json, error_code, created_at, updated_at, lease_expires_at, attempt_count.
- `affiliate_video_assets`: id, owner_id, project_id, storage_key, media_type, byte_size, sha256, duration_ms, width, height, status, created_at.
- `affiliate_video_artifacts`: id, owner_id, job_id, storage_key, media_type, byte_size, sha256, duration_ms, width, height, codec_metadata, provenance_json, created_at.

Required constraints:
- Unique idempotency key per owner.
- Foreign keys and owner-scoped access policies.
- No public bucket/object access.
- Worker service access limited to required job/asset/artifact operations.
- Migrations require independent review and a backup/restore plan. This PR does not apply any migration.

## 9. Delivery phases and acceptance gates

### Phase 0 — Architecture and safety contract (this PR)
- Document ownership boundary, API/job contracts, cost policy, security controls, and acceptance gates.
- No runtime route changes, database changes, secrets, provider calls, or deployment.

### Phase 1 — Offline render core (initial slice added to this PR)
- Added pure timeline validation and FFmpeg command planning for uploaded image/video scenes.
- Added shell-free FFmpeg process execution with timeout, abort, and bounded stderr capture.
- Added duration normalization for short video inputs using clone-frame padding before trim.
- Added post-render artifact verification using ffprobe, managed output-root resolution, dimensions/duration checks, and SHA-256.
- Added a real MP4 fixture integration test (conditionally skipped when FFmpeg/ffprobe are unavailable) and configured GitHub Actions to install FFmpeg.
- Still required: a successful exact-head Linux CI run and inspectable logs; no successful execution is claimed yet.
- No database, cloud storage, or external AI provider dependency is introduced in this slice.

### Phase 2 — Durable job queue and private assets
- Add reviewed Affiliate-only migrations and owner-scoped RLS.
- Add worker leases, retries, cancellation, and restart recovery.
- Test cross-owner denial and persistence across process restart.
- Backup and isolated restore verification required before production rollout.

### Phase 3 — Studio UI integration
- Connect the existing Video Studio UI to the versioned API.
- Display real job states, progress, errors, preview, and export.
- Remove demo/seed media from active user paths.
- UI must not show “generated” until artifact verification passes.

### Phase 4 — Optional AI adapters
- Review one provider at a time for actual no-charge quota and policy.
- Add adapter contract tests, timeout handling, quota accounting, and kill switch.
- Provider unavailability must fail closed; no stock-video or fabricated-result fallback.

### Phase 5 — Production readiness
- Independent security review, exact-head CI, Linux worker tests, owner-isolation tests, backup/restore evidence, storage retention review, and deployed-SHA verification.
- Publishing remains OFF unless separately authorized and independently gated.

## 10. Acceptance checklist

- [ ] No dependency on NOVA repository, API, database, secrets, or runtime.
- [ ] No paid provider or surprise billing path.
- [ ] Job state survives API/worker restart.
- [ ] Idempotent job creation and safe retry behavior.
- [ ] Cross-owner job, asset, and artifact access is denied.
- [x] FFmpeg invocation uses argument arrays with shell disabled.
- [x] Artifact verification function checks ffprobe metadata and calculates SHA-256.
- [ ] A successful Linux integration run proves the verifier against a real MP4 before completion is enabled.
- [ ] Preview/download is private and owner-authorized.
- [ ] UI shows truthful queued/processing/failed/completed states.
- [ ] No placeholder/stock URL can be mistaken for generated output.
- [ ] Linux CI and worker integration tests pass on the exact PR head.
- [ ] Independent security review completed.
- [ ] No migration/deployment/publishing without separate approval.

## 11. Current status

This PR contains the architecture contract, an offline FFmpeg render core, an ffprobe/SHA-256 verification function, and a real MP4 integration test intended for Linux CI. Exact-head CI is currently failing without retrievable job logs/steps, so actual rendering and test execution remain unverified. A durable worker queue, API integration, database schema, UI integration, AI provider, and production deployment do not exist in this PR.

## Render job queue contract (PR implementation)

The `render_video` path is intentionally different from the legacy demo job behavior:

- The API accepts only a whitelisted payload: profile, optional project ID, scene asset IDs and durations, optional voiceover asset ID, and `auto_post: false`.
- Client filesystem paths and public URLs are rejected. The future worker must resolve each asset ID against `media_assets` using the authenticated `owner_id`, then verify storage bucket/path, file metadata, and checksum before staging.
- Scene limits are 1–12 scenes, 1–15 seconds per scene, and 60 seconds total.
- The API writes an `ai_jobs` row with `job_type=render_video`, `status=queued`, and `attempts=0` before returning HTTP 202. If persistence is not configured or the write cannot be confirmed, it returns HTTP 503.
- Render idempotency keys are namespaced by owner and job type because the existing `ai_jobs.idempotency_key` column is globally unique.
- Job list/detail reads refresh from the persisted table; retry returns to `queued` and never claims rendering completed.
- The API currently returns `worker_started: false`. No worker is deployed or started by this PR.
- Voiceover/audio asset references are rejected by the current job contract until audio mixing is implemented; the renderer currently emits silent video (`-an`) and must not silently discard requested audio.

### Worker lease migration

`20261112070000_affiliate_video_render_worker_lease.sql` adds `locked_by`, `lease_expires_at`, and `worker_heartbeat_at`, plus service-role-only RPCs:

- `claim_affiliate_video_render_jobs` uses `FOR UPDATE SKIP LOCKED` to atomically claim queued/retryable jobs and reclaim expired leases.
- `renew_affiliate_video_render_lease` extends a lease only for the current worker holding a running job.
- The claim RPC is restricted to the Supabase `service_role`; browser/authenticated clients cannot claim jobs.

The migration is committed to this PR only. It has **not** been applied to Supabase. A worker implementation must still stage immutable owner-scoped assets, heartbeat its lease, run FFmpeg/FFprobe, upload verified output, and conditionally finalize or retry the row using both job ID and worker lease ownership.



---

## Render Worker implementation update (2026-11-12)

The PR now includes an executable, one-batch render worker at
`server/affiliateVideo/worker.ts`, invoked with `npm run worker:affiliate-video`.
It is deliberately not started by the API server and is not deployed or scheduled
by this change.

### Worker processing path

1. Claim only `render_video` rows through the service-role-only atomic claim RPC.
2. Validate the persisted job payload again at the worker boundary.
3. Resolve each `media_assets` row using both `asset_id` and the claimed job's
   `owner_id`; require `status=ready`, the fixed `voom-media` bucket, an
   allowed MIME/type pair, bounded declared size, and a matching file signature.
4. Download only owner-prefixed Storage paths. Client-provided filesystem paths,
   URLs, bucket names, and Storage paths are never accepted.
5. Stage files in a unique job-scoped temporary directory with restrictive
   directory/file permissions, then resolve regular files through the existing
   managed-path boundary before FFmpeg.
6. Render with FFmpeg, verify the resulting MP4 with FFprobe, and calculate
   SHA-256. Input files are capped at 100 MiB each / 400 MiB total; output is
   capped at 100 MiB.
7. Upload the output to an owner-scoped path and create a ready
   `media_assets` record. The job is marked succeeded only after the database
   confirms the current worker still owns a live lease.
8. Retry with bounded exponential backoff; exhausted jobs become failed.
   Temporary files are removed after processing. If lease ownership is lost,
   the worker aborts and does not claim success.

### Lease and Storage controls

- The migration adds a database-clock finalization RPC so worker machine clock
  drift cannot authorize stale completion.
- The `voom-media` bucket is created as private only when it does not already
  exist. Existing bucket settings are intentionally not overwritten; inspect
  them before rollout.
- Worker RPCs and Storage access use `SUPABASE_SERVICE_ROLE_KEY` only in the
  worker environment. Never expose it to the browser or frontend build.
- Auto-Publishing remains disabled. The worker only produces a media artifact;
  it does not create scheduled posts, connect social accounts, or publish.

### Not yet proven / rollout blockers

- The proposed SQL migration has not been applied or executed against the
  Affiliate Supabase project.
- The Storage bucket's live configuration and existing object layout have not
  been inspected against production data.
- No real owner session, Supabase Storage download/upload, cross-owner denial,
  worker restart, or lease-expiry integration test has been run.
- GitHub Actions runner availability and full repository CI remain blocked.
- Do not start the worker, apply the migration, or deploy this process until
  database backup/restore, migration review, Storage policy review, and a
  Linux worker runtime are available and verified.


### Supabase connection preflight (2026-11-12)

Before claiming any queue item, the worker now performs read-only checks against
its configured Supabase endpoint:

- Confirms the Data API exposes `ai_jobs`, `media_assets`, and `video_projects`
  with the exact columns required by the worker.
- Confirms `voom-media` exists and is private.
- Rejects a bucket whose file-size limit is below the worker's 100 MiB cap or
  whose explicit MIME allowlist excludes a supported input/output type.
- A failed preflight stops the process before the queue claim RPC is called.
- Artifact cleanup filters by both asset ID and owner ID.
- Worker processes one job per invocation so a later job cannot lose its lease
  while waiting behind an earlier job in a sequential batch.

Storage bucket creation and object management must use Supabase Storage APIs;
the migration deliberately does not write directly to `storage.buckets` or
`storage.objects`.

The repository's configured Supabase project must be a dedicated Affiliate
project. A project with NOVA/MT5 migration history is not an acceptable target.
