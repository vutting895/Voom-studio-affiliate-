# Collaboration Policy — Gemini AI Studio + ChatGPT

**Applies to:** VOOM Studio Affiliate repository only. This policy does not authorize changes to NOVA, MT5, or any shared infrastructure.

## Responsibilities

### Google Gemini AI Studio — implementation partner
Gemini is authorized to:
- Create and edit source code in the Affiliate repository.
- Implement features and make frontend/backend code changes within the approved Affiliate scope.
- Run available local checks and report exact commands, results, and unresolved failures.
- Commit or push work to a dedicated feature branch, never directly to `main`.

### ChatGPT — technical review and backend lead
ChatGPT is responsible for:
- Reviewing Gemini-authored changes for correctness, maintainability, architecture, and security.
- Developing or modifying code where needed and fixing bugs.
- Managing Affiliate backend integration, API contracts, database integration, authentication/authorization boundaries, infrastructure, CI/CD, and deployment preparation.
- Checking test evidence, runtime behavior, tenant isolation, persistence, and release readiness.
- Reporting blockers and evidence gaps without claiming unverified success.

## Shared workflow
1. Work only in `vutting895/Voom-studio-affiliate-` for Affiliate tasks.
2. Gemini implements on a feature branch and provides a concise change summary, touched paths, commit SHA, and test evidence.
3. ChatGPT independently inspects the exact branch/head, reviews the diff, runs or verifies relevant checks, fixes defects where appropriate, and validates backend integration.
4. Keep changes isolated and submit them through a pull request targeting `main`.
5. Use the project's Development Mode — Batch Release approach: accumulate validated changes, then release as a batch only after required gates pass.
6. Do not edit `main` directly, bypass review, force-push, or merge/deploy merely because code was generated.

## Affiliate-specific safety and release gates
- Preserve strict separation from NOVA and MT5 repositories, data, credentials, databases, and infrastructure.
- Never expose secrets in source, logs, prompts, or frontend bundles.
- Do not claim authentication, tenant isolation, durable persistence, provider connectivity, AI execution, publishing, or production readiness without inspectable evidence.
- Keep social OAuth, publishing, Auto-Pilot, paid services, and production mutations disabled until their individual approval and verification gates pass.
- Database migrations, schema/grant/RLS changes, secret changes, and production deployment require explicit scope review and must not affect NOVA/MT5 objects.
- Verify exact PR head SHA, base SHA, changed files, merge base/ahead-behind, review state, and exact-head CI. A missing runner, empty step list, inaccessible logs, or stale CI result is not a pass.
- Release only after required CI and independent security review are inspectably successful, and verify the deployed artifact/runtime SHA after deployment.

## Status reporting
Use **DONE / IN PROGRESS / BLOCKED / STALE-OBSOLETE**. For each completed engineering or release claim, include the relevant branch/PR, SHA, CI run/job, and evidence URL. Explicitly distinguish source implementation from tested behavior and deployed runtime behavior.
