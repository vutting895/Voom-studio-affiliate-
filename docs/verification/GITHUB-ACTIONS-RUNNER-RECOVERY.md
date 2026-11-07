# GitHub Actions runner provisioning recovery — Affiliate

**Scope:** `vutting895/Voom-studio-affiliate-` only. This runbook does not apply to NOVA.

## Evidence captured on 2026-11-07

Repository Main was `0dc2a0318ab4cf670a6cbe356950320e055e8aaf`.

| PR | Head SHA | Workflow run | Job IDs | Finding |
|---|---|---:|---|---|
| #39 | `00313678cf6f8f8e00ee6b5524d1761513ffbbc4` | #212 (`42379455865`) | `128424373789`, `128424375196` | Ubuntu 22.04 runner probe and Ubuntu latest build both failed before steps |
| #40 | `ad641e7fcae712962958fc3e82a9ec19973a32a4` | #213 (`42379481999`) | `128423889334`, `128423889574` | Both jobs failed before steps |

For all four jobs, the GitHub jobs API returned no step records. Fetching each job's log archive returned HTTP 404 with Azure `BlobNotFound`. The workflow included a minimal Ubuntu 22.04 probe (`echo`, runner metadata, `uname`, and `git --version`) as well as the application build job on `ubuntu-latest`; neither reached its first step.

This evidence is consistent with failure before runner execution/log creation. It does **not** establish that TypeScript, tests, Vite, Docker, or the application code passed or failed. `BlobNotFound` is the missing log object, not the underlying cause.

## Safe diagnostic command

From a trusted local checkout, use GitHub CLI to supply a short-lived, read-only token through the environment. Do not save the token in the repository, paste it into a chat, or pass it as a command-line argument.

Bash:

```bash
export GH_TOKEN="$(gh auth token)"
node scripts/diagnose-actions-runner.mjs \
  --repo vutting895/Voom-studio-affiliate- \
  --runs 42379455865,42379481999
unset GH_TOKEN
```

PowerShell:

```powershell
$env:GH_TOKEN = gh auth token
node .\scripts\diagnose-actions-runner.mjs --repo vutting895/Voom-studio-affiliate- --runs 42379455865,42379481999
Remove-Item Env:GH_TOKEN
```

The token needs read access to repository Actions data. The script is read-only: it gets run/job metadata and checks whether each log archive exists. It does not re-run, cancel, dispatch, mutate settings, or print token/log contents. It classifies jobs with no runner identity and no steps as `PRE_RUNNER_FAILURE`.

## Owner-side checks that repository code cannot perform

1. Open **Repository Settings → Actions → General** and confirm Actions are enabled and policy permits GitHub-hosted runners and the required actions.
2. Open **GitHub Settings → Billing and plans → Plans and usage → Actions**. Inspect included compute usage, current usage, budget/spending controls, and whether usage is blocked. The current billing model is plan-dependent; do not assume an old fixed minutes allowance.
3. Confirm there is no owner/account-level restriction or policy preventing hosted runner assignment. Compare against another already-existing repository owned by the same account only if it is safe to do so; do not make this repository public or enable paid usage to test.
4. If a new minimal run still has no `Set up job`, no runner identity, no steps, and no log archive, open GitHub Support. Repository workflow YAML cannot repair a hosted-runner control-plane failure before the runner starts.

## Support case text

> GitHub Actions jobs in the private repository `vutting895/Voom-studio-affiliate-` fail before any workflow step executes. On 2026-11-07, run #212 (`42379455865`) produced failed jobs `128424373789` and `128424375196`; run #213 (`42379481999`) produced failed jobs `128423889334` and `128423889574`. The jobs API returns empty step lists. Each job log endpoint returns HTTP 404 with Azure `BlobNotFound`. The failures reproduce across an Ubuntu 22.04 minimal runner-provisioning probe and an Ubuntu `latest` build job, including a retry of the probe. Please inspect hosted-runner assignment/provisioning and log-archive creation for these run/job IDs, and confirm whether any account-level restriction or service-side issue prevented runner allocation.

## Recovery policy

- Do not add more runner matrix entries, repeated retries, or paid runners as a workaround.
- Do not call the workflow green based on a successful queue event or an empty log response.
- Once owner-side settings or GitHub Support confirms the cause is resolved, trigger one fresh run on the current PR head. Require runner identity, `Set up job`, recorded steps, and successful lint/test/build steps before treating CI as passed.
- Keep PRs #37–#40 as Draft until exact-head CI and the required reviews are complete.
