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
| #41 | `561f235c0b2057623f564e755486b8208a15b8a2` | #219 (`42382770999`) | `128433704198` | Build job failed in 2 seconds; no step records, log archive `BlobNotFound`, and Check Run reported 2 annotations |
| #41 | `f73cc88017108f94e70bd65558959a42f1c4b8e1` | #220 (`42383065219`) | `128434590489` | Latest documentation update also failed before steps; runner identity empty and log archive `BlobNotFound` |
| #41 | `79db8e3b5a7ac191d2099fb00bac77c4a9069ec6` | #223 (`42383149457`) | `128434842694` | Build job failed; no step records and log archive `BlobNotFound` |
| #41 | `4881b00c9877e59ab06bd3c71cdbcc3e10b4f8f2` | #228 (`42384242374`) | `128438166351` | Latest API-version/docs update also failed before steps; runner identity absent, steps empty, and log archive `BlobNotFound` |
| #41 | `4881b00c9877e59ab06bd3c71cdbcc3e10b4f8f2` | #228 (`42384242374`) | `128438166351` | Failed before first step; runner identity absent, steps empty, and log archive `BlobNotFound` |
| #41 | `8ed9644d43d2ba5a68a8a211c0f09d94c899f589` | #232 (`42384588486`) | `128439192023` | Failed before first step; runner identity absent, steps empty, and log archive `BlobNotFound` |
| #41 | `e236c767f77c3fd173a6e6d9b531ce8b84ff4c72` | #233 (`42384670820`) | `128439428638` | Latest observed current-Head run; failed with `runner_id=0`, empty runner name, zero steps, and log archive `BlobNotFound` |

Across the PR #39–#41 runs listed above, the GitHub jobs API returned no step records. The corresponding job log archive requests returned HTTP 404 with Azure `BlobNotFound`. The PR #39 workflow included a minimal Ubuntu 22.04 probe (`echo`, runner metadata, `uname`, and `git --version`) as well as the application build job on `ubuntu-latest`; neither reached its first step.

This evidence is consistent with failure before workflow-step execution/log creation. It does **not** establish that TypeScript, tests, Vite, Docker, or the application code passed or failed. `BlobNotFound` is the missing log object, not the underlying cause.

The public GitHub Status page was checked on 2026-11-07: it showed all systems operational and no incident reported for that date. Actions incidents on Nov 5 and Nov 6 were marked resolved before Runs #212–#233 started (Nov 7, 14:02–14:41 UTC). The public status page therefore does not currently explain these specific failures. This does not rule out an account-specific or unreported provisioning issue. See [GitHub Status](https://www.githubstatus.com/).

Runs #214, #218, and #219 each report `annotations_count: 2` in check-run metadata. Run #233 is the latest observed failure on the current PR #41 Head: the connected Job response reports `runner_id=0`, an empty runner name, an empty step list, and its log archive returns `BlobNotFound`. The connected reader does not expose the `check_run_url`, so actual annotations still require the local diagnostic/CLI. The connected GitHub reader cannot fetch the annotations subresource, so the actual failure reason is still unknown. The diagnostic script now resolves the Check Run ID from the Job API's trusted `check_run_url`, validates that URL's origin and repository path, then queries the Check Runs annotations API. It redacts common credential formats before printing annotation text. Similar reports from other GitHub users show that the annotation can contain the actionable reason even when no log archive exists; this is corroborating context, not proof of this repository's cause.

## Safe diagnostic command

From a trusted local checkout, use GitHub CLI to supply a short-lived, read-only token through the environment. Do not save the token in the repository, paste it into a chat, or pass it as a command-line argument.

Bash:

```bash
export GH_TOKEN="$(gh auth token)"
node scripts/diagnose-actions-runner.mjs \
  --repo vutting895/Voom-studio-affiliate- \
  --runs 42379455865,42379481999,42380908648,42382537808,42382770999,42383065219,42383149457,42384242374,42384588486,42384670820
unset GH_TOKEN
```

PowerShell:

```powershell
$env:GH_TOKEN = gh auth token
node .\scripts\diagnose-actions-runner.mjs --repo vutting895/Voom-studio-affiliate- --runs 42379455865,42379481999,42380908648,42382537808,42382770999,42383065219,42383149457,42384242374,42384588486,42384670820
Remove-Item Env:GH_TOKEN
```

The diagnostic uses GitHub REST API version `2026-03-10` and requires read access to repository Actions and Checks data (fine-grained token permissions: Actions: Read, Checks: Read). The script is read-only: it gets run/job metadata, checks whether each log archive exists, and reads up to 50 annotations per job. It does not re-run, cancel, dispatch, mutate settings, or print token/log contents. Annotation text is length-limited and common credential patterns are redacted before display. It classifies jobs with no runner identity and no steps as `PRE_RUNNER_FAILURE`.

### Direct GitHub CLI fallback — inspect the actual failure reason

A Workflow Job provides a separate `check_run_url`; do **not** assume its Job ID equals the Check Run ID. This command reads each Job object, accepts only the expected GitHub API/repository prefix, validates a numeric Check Run ID, then retrieves the annotations. It prints only annotation level, title, message, and location. Review locally first and redact anything sensitive before sharing the result.

```bash
repo='vutting895/Voom-studio-affiliate-'
expected_prefix="https://api.github.com/repos/$repo/check-runs/"
for job in 128424373789 128424375196 128423889334 128423889574 128428125581 128433001892 128433704198 128434590489 128434842694 128438166351 128439192023 128439428638; do
  echo "=== job $job ==="
  check_url="$(gh api "repos/$repo/actions/jobs/$job" --jq '.check_run_url // empty')"
  case "$check_url" in
    "$expected_prefix"*)
      check_id="${check_url#"$expected_prefix"}"
      if [[ "$check_id" =~ ^[0-9]+$ ]]; then
        gh api "repos/$repo/check-runs/$check_id/annotations" \
          --jq '.[] | {annotation_level, title, message, path, start_line, end_line}'
      else
        echo "The returned Check Run ID is not numeric"
      fi
      ;;
    *)
      echo "No trusted check_run_url returned for this job"
      ;;
  esac
done
```

To verify the raw job metadata without relying on the log archive:

```bash
gh api "repos/vutting895/Voom-studio-affiliate-/actions/jobs/128439428638" \
  --jq '{id, name, conclusion, runner_id, runner_name, check_run_url, started_at, completed_at, steps}'
```

Expected permissions for a fine-grained token are **Actions: Read** and **Checks: Read**. With GitHub CLI, `gh auth status` can confirm the active host/account and scopes; never paste its token output. If annotation API returns HTTP 403, correct the local token permissions; if it returns an empty array despite `annotations_count: 2`, capture the HTTP status and ask GitHub Support to inspect the Check Run record.

## Owner-side checks that repository code cannot perform

1. Open **Repository Settings → Actions → General** and confirm Actions are enabled and policy permits GitHub-hosted runners and the required actions.
2. Open **GitHub Settings → Billing and plans → Plans and usage → Actions**. Inspect included compute usage, current usage, budget/spending controls, and whether usage is blocked. Current included usage depends on account plan; do not assume an old fixed minutes allowance. GitHub also documents that Actions is unavailable for private repositories owned by accounts on legacy per-repository plans. Confirm the account is on a current supported plan before testing. Do not set a budget or enable paid overage as a diagnostic step.
3. Confirm there is no owner/account-level restriction or policy preventing hosted runner assignment. Compare against another already-existing repository owned by the same account only if it is safe to do so; do not make this repository public or enable paid usage to test.
4. If a new minimal run still has no `Set up job`, no runner identity, no steps, and no log archive, open GitHub Support. Repository workflow YAML cannot repair a hosted-runner control-plane failure before the runner starts.

## Support case text

> GitHub Actions jobs in the private repository `vutting895/Voom-studio-affiliate-` fail before any workflow step executes. On 2026-11-07, run #212 (`42379455865`) produced failed jobs `128424373789` and `128424375196`; run #213 (`42379481999`) produced failed jobs `128423889334` and `128423889574`; run #214 (`42380908648`) produced failed job `128428125581`; PR #41 run #218 (`42382537808`) failed in job `128433001892`; and run #219 (`42382770999`) failed in job `128433704198`; and run #220 (`42383065219`) failed in job `128434590489`; PR #41 run #223 (`42383149457`) failed in job `128434842694`; run #228 (`42384242374`) failed in job `128438166351`; run #232 (`42384588486`) failed in job `128439192023`; and latest run #233 (`42384670820`) failed in job `128439428638`. The jobs API returns empty step lists. Each job log endpoint returns HTTP 404 with Azure `BlobNotFound`. Failures reproduce across an Ubuntu 22.04 minimal runner-provisioning probe and an Ubuntu `latest` build job. Earlier Check Runs #214, #218, and #219 report two annotations each; the latest run #233 annotation contents have not yet been retrieved. The public GitHub Status page showed no active incident and no incident reported on Nov 7; the prior Nov 5–6 Actions incidents were resolved before these runs started. Please inspect the Check Run annotations, hosted-runner assignment/provisioning, and log-archive creation for these run/job IDs, and confirm whether an account-level restriction or service-side issue prevented runner allocation.

## Recovery policy

- Do not add more runner matrix entries, repeated retries, or paid runners as a workaround.
- Do not call the workflow green based on a successful queue event or an empty log response.
- Once owner-side settings or GitHub Support confirms the cause is resolved, trigger one fresh run on the current PR head. Require runner identity, `Set up job`, recorded steps, and successful lint/test/build steps before treating CI as passed.
- Keep PRs #37–#41 as Draft until exact-head CI and the required reviews are complete.
