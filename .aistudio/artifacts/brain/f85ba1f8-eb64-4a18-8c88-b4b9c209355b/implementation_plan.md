# Implementation Plan - Sync Core Database State with Git Repository

This plan outlines the steps to synchronize the core database state of VOOM Studio with the Git repository, initialize version control, establish git-tracked core state snapshots, and provide git sync capabilities.

## User Request & Context
- **User Request**: "อัพเดทข้อมูลจากgit" / "Sync core database state with git repository"
- **Context**: The user wants to integrate core database entities (video projects, scheduled posts, users) with git version control so that core database state can be tracked, saved, and synchronized with the git repository.

---

## Proposed Changes

### 1. Git Initialization & Version Control
- Initialize a local git repository (`git init`) if not already present.
- Configure git user identity (e.g. `VOOM Studio Engine <engine@voom.studio>`).
- Add all project files (`src`, `server`, `supabase`, `tests`, configuration files) and create an initial commit.

### 2. Git-Tracked Core State Snapshot Persistence
- Create a local JSON state snapshot file at `server/data/core_state.json` initialized with current default seed data.
- Update `/server/affiliatePersistence.ts` to support a local file-system fallback / git-tracked snapshot mode when Supabase is unconfigured or unavailable, storing core entities in `server/data/core_state.json`.
- Track `server/data/core_state.json` in git so database state updates can be committed and synchronized.

### 3. Git Sync API & Management Endpoints
- Add backend API endpoints in `server.ts`:
  - `GET /api/git/status`: Check git repository status, uncommitted changes, and last commit info.
  - `POST /api/git/sync-state`: Export current in-memory core database state to `server/data/core_state.json` and commit changes to the git repository.
  - `POST /api/git/pull-state`: Load core database state from `server/data/core_state.json` into memory.

### 4. Frontend UI Integration for Git Sync
- Add a Git & Database Synchronization panel in VOOM Studio settings or header (showing git status, last sync time, "Export & Commit State to Git" button, and "Reload State from Git" button).

---

## Verification Plan

### Automated Tests
- Run `npm test` to ensure existing 18 test suites pass successfully.
- Add new test cases in `tests/affiliatePersistence.test.ts` or a new `tests/gitSync.test.ts` verifying local state snapshot reading, writing, and git sync actions.

### Manual Verification
- Compile applet with `compile_applet`.
- Verify Git status and sync endpoints work correctly via API / UI.
