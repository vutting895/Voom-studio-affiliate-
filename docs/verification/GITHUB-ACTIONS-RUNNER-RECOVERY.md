# GitHub Actions runner provisioning recovery — Affiliate

**Scope:** `vutting895/Voom-studio-affiliate-` only. This runbook does not apply to NOVA.

## Evidence captured on 2026-11-07

Repository Main was `0dc2a0318ab4cf670a6cbe356950320e055e8aaf`.

| PR | Head SHA | Workflow run | Job IDs | Finding |
|---|---|---:|---|---|
| #39 | `00313678cf6f8f8e00ee6b5524d1761513ffbbc4` | #212 (`42379455865`) | `128424373789`, `128424375196` | Ubuntu 22.04 runner probe and Ubuntu latest build both failed before steps |
| #40 | `ad641e7fcae712962958fc3e82a9ec19973a32a4` | #213 (`42379481999`) | `128423889334`, `128423889574` | Both jobs failed before steps |
| #41 | `d1ab9053e6bfb553b4a689436e7b3d6366fd1e78` | #214 (`42380908648`) | `128428125581` | Build job failed at 14:17:35 UTC; no step records and log archive returned `BlobNotFound`; its Check Run reported 2 annotations |
| #41 | `dfd011e223012bc86e343b8f75c6b842a490a1b3` | #218 (`42382537808`) | `128433001892` | Same pre-step failure; Check Run again reported 2 annotations |

For all four jobs, the GitHub jobs API returned no step records. Fetching each job's log archive returned HTTP 404 with Azure `BlobNotFound`. The workflow included a minimal Ubuntu 22.04 probe (`echo`, runner metadata, `uname`, and `git --version`) as well as the application build job on `ubuntu-latest`; neither reached its first step.

This evidence is consistent with failure before workflow-step execution/log creation. It does **not** establish that TypeScript, tests, Vite, Docker, or the application code passed or failed. `BlobNotFound` is the missing log object, not the underlying cause.

The public GitHub Status page was checked on 2026-11-07: it showed all systems operational and no incident reported for that date. Actions incidents on Nov 5 and Nov 6 were marked resolved before Runs #212–#214 started (Nov 7, 14:02–14:17 UTC). The public status page therefore does not currently explain these specific failures. This does not rule out an account-specific or unreported provisioning issue. See [GitHub Status](https://www.githubstatus.com/).

Runs #214 and #218 each report `annotations_count: 2` in check-run metadata. The attached annotation text was not available through the connected read interface. The diagnostic script now queries the Check Runs annotations API locally to expose any runner-side reason. It redacts common credential formats before printing annotation text.

## Safe diagnostic command

From a trusted local checkout, use GitHub CLI to supply a short-lived, read-only token through the environment. Do not save the token in the repository, paste it into a chat, or pass it as a command-line argument.

Bash:

```bash
export GH_TOKEN="$(gh auth token)"
node scripts/diagnose-actions-runner.mjs \
  --repo vutting895/Voom-studio-affiliate- \
  --runs 42379455865,42379481999,42380908648,42382537808
unset GH_TOKEN
```

PowerShell:

```powershell
$env:GH_TOKEN = gh auth token
node .\scripts\diagnose-actions-runner.mjs --repo vutting895/Voom-studio-affiliate- --runs 42379455865,42379481999
Remove-Item Env:GH_TOKEN
```

The token needs read access to repository Actions and Checks data (fine-grained token permissions: Actions: Read, Checks: Read). The script is read-only: it gets run/job metadata, checks whether each log archive exists, and reads up to 50 annotations per job. It does not re-run, cancel, dispatch, mutate settings, or print token/log contents. Annotation text is length-limited and common credential patterns are redacted before display. It classifies jobs with no runner identity and no steps as `PRE_RUNNER_FAILURE`.

## Owner-side checks that repository code cannot perform

1. Open **Repository Settings → Actions → General** and confirm Actions are enabled and policy permits GitHub-hosted runners and the required actions.
2. Open **GitHub Settings → Billing and plans → Plans and usage → Actions**. Inspect included compute usage, current usage, budget/spending controls, and whether usage is blocked. Current included usage depends on account plan; do not assume an old fixed minutes allowance. GitHub also documents that Actions is unavailable for private repositories owned by accounts on legacy per-repository plans. Confirm the account is on a current supported plan before testing. Do not set a budget or enable paid overage as a diagnostic step.
3. Confirm there is no owner/account-level restriction or policy preventing hosted runner assignment. Compare against another already-existing repository owned by the same account only if it is safe to do so; do not make this repository public or enable paid usage to test.
4. If a new minimal run still has no `Set up job`, no runner identity, no steps, and no log archive, open GitHub Support. Repository workflow YAML cannot repair a hosted-runner control-plane failure before the runner starts.

## Support case text

> GitHub Actions jobs in the private repository `vutting895/Voom-studio-affiliate-` fail before any workflow step executes. On 2026-11-07, run #212 (`42379455865`) produced failed jobs `128424373789` and `128424375196`; run #213 (`42379481999`) produced failed jobs `128423889334` and `128423889574`; run #214 (`42380908648`) produced failed job `128428125581`; a later PR #41 head check, run #218 (`42382537808`), also failed in job `128433001892`. The jobs API returns empty step lists. Each job log endpoint returns HTTP 404 with Azure `BlobNotFound`. Failures reproduce across an Ubuntu 22.04 minimal runner-provisioning probe and an Ubuntu `latest` build job. The latest run's Check Run metadata includes two annotations. The public GitHub Status page showed no active incident and no incident reported on Nov 7; the prior Nov 5–6 Actions incidents were resolved before these runs started. Please inspect the Check Run annotations, hosted-runner assignment/provisioning, and log-archive creation for these run/job IDs, and confirm whether an account-level restriction or service-side issue prevented runner allocation.

## Recovery policy

- Do not add more runner matrix entries, repeated retries, or paid runners as a workaround.
- Do not call the workflow green based on a successful queue event or an empty log response.
- Once owner-side settings or GitHub Support confirms the cause is resolved, trigger one fresh run on the current PR head. Require runner identity, `Set up job`, recorded steps, and successful lint/test/build steps before treating CI as passed.
- Keep PRs #37–#41 as Draft until exact-head CI and the required reviews are complete.
