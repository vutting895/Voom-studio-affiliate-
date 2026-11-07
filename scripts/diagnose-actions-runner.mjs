#!/usr/bin/env node
/**
 * Read-only GitHub Actions runner diagnostic.
 * Uses only Node built-ins and the GitHub REST API; never retries or mutates runs.
 */
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const API_ROOT = 'https://api.github.com';
const API_VERSION = '2022-11-28';

export function classifyJob(job) {
  const steps = Array.isArray(job?.steps) ? job.steps : [];
  const runnerAssigned =
    (Number.isInteger(job?.runner_id) && job.runner_id > 0) ||
    (typeof job?.runner_name === 'string' && job.runner_name.trim().length > 0);

  if (!runnerAssigned && steps.length === 0) return 'PRE_RUNNER_FAILURE';
  if (runnerAssigned && steps.length === 0) return 'RUNNER_NO_STEPS';
  return 'WORKFLOW_STEPS_RECORDED';
}

export function classifyLogArchive(status, body = '') {
  if (status >= 200 && status < 300) return 'AVAILABLE';
  if (status === 404 && /<Code>BlobNotFound<\/Code>|BlobNotFound/i.test(body)) {
    return 'BLOB_NOT_FOUND';
  }
  if (status === 404) return 'HTTP_404';
  return `HTTP_${status}`;
}

export function extractCheckRunId(checkRunUrl, repository) {
  if (typeof checkRunUrl !== 'string' || typeof repository !== 'string') return null;
  try {
    const parsed = new URL(checkRunUrl);
    if (
      parsed.origin !== API_ROOT ||
      parsed.username ||
      parsed.password ||
      parsed.search ||
      parsed.hash
    ) return null;
    const prefix = `/repos/${repository}/check-runs/`;
    if (!parsed.pathname.startsWith(prefix)) return null;
    const id = parsed.pathname.slice(prefix.length);
    return /^\\d+$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

export function sanitizeAnnotationText(value) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/\b(?:gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/gi, '[REDACTED]')
    .replace(/\bBearer\s+[A-Za-z0-9._~+\/-]+=*/gi, 'Bearer [REDACTED]')
    .replace(/((?:token|secret|password|api[_ -]?key|authorization)\s*[:=]\s*)[^\s,;]+/gi, '$1[REDACTED]')
    .slice(0, 500);
}

export function parseArgs(argv) {
  const result = { repo: '', runs: [], json: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--repo') result.repo = argv[++i] ?? '';
    else if (arg === '--runs') {
      result.runs = (argv[++i] ?? '').split(',').map((v) => v.trim()).filter(Boolean);
    } else if (arg === '--json') result.json = true;
    else if (arg === '--help' || arg === '-h') result.help = true;
    else throw new Error(`Unknown argument: ${arg}`);
  }
  if (!result.help) {
    if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(result.repo)) {
      throw new Error('Pass --repo OWNER/REPOSITORY.');
    }
    if (result.runs.length === 0 || result.runs.some((v) => !/^\d+$/.test(v))) {
      throw new Error('Pass one or more numeric run IDs with --runs ID,ID.');
    }
  }
  return result;
}

async function githubJson(path, token) {
  const response = await fetch(`${API_ROOT}${path}`, {
    method: 'GET',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': API_VERSION,
      'User-Agent': 'voom-affiliate-actions-runner-diagnostic',
    },
  });
  if (!response.ok) throw new Error(`GitHub API ${response.status} for ${path}`);
  return response.json();
}

async function inspectLogArchive(repo, jobId, token) {
  const path = `/repos/${repo}/actions/jobs/${jobId}/logs`;
  const response = await fetch(`${API_ROOT}${path}`, {
    method: 'GET',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': API_VERSION,
      'User-Agent': 'voom-affiliate-actions-runner-diagnostic',
    },
    redirect: 'follow',
  });
  if (response.ok) {
    // Do not download or print log contents. Only the archive availability matters.
    await response.body?.cancel();
    return 'AVAILABLE';
  }
  const body = await response.text().catch(() => '');
  return classifyLogArchive(response.status, body);
}

async function inspectCheckRunAnnotations(repo, checkRunId, token) {
  const path = `/repos/${repo}/check-runs/${checkRunId}/annotations?per_page=50`;
  const response = await fetch(`${API_ROOT}${path}`, {
    method: 'GET',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': API_VERSION,
      'User-Agent': 'voom-affiliate-actions-runner-diagnostic',
    },
  });
  if (!response.ok) {
    await response.body?.cancel();
    return { status: `HTTP_${response.status}`, count: null, items: [] };
  }
  const annotations = await response.json();
  const items = (Array.isArray(annotations) ? annotations : []).map((item) => ({
    level: item.annotation_level ?? null,
    title: sanitizeAnnotationText(item.title),
    message: sanitizeAnnotationText(item.message),
    path: item.path ?? null,
    start_line: item.start_line ?? null,
    end_line: item.end_line ?? null,
  }));
  return { status: 'AVAILABLE', count: items.length, items };
}

async function inspectRun(repo, runId, token) {
  const [run, jobData] = await Promise.all([
    githubJson(`/repos/${repo}/actions/runs/${runId}`, token),
    githubJson(`/repos/${repo}/actions/runs/${runId}/jobs?per_page=100`, token),
  ]);
  const jobs = Array.isArray(jobData.jobs) ? jobData.jobs : [];
  const jobReports = await Promise.all(jobs.map(async (job) => {
    const checkRunId = extractCheckRunId(job.check_run_url, repo);
    return {
      id: job.id,
      name: job.name,
      status: job.status,
      conclusion: job.conclusion,
      runner_id: Number.isInteger(job.runner_id) ? job.runner_id : null,
      runner_name: job.runner_name ?? null,
      runner_group_name: job.runner_group_name ?? null,
      labels: Array.isArray(job.labels) ? job.labels : [],
      started_at: job.started_at ?? null,
      completed_at: job.completed_at ?? null,
      step_count: Array.isArray(job.steps) ? job.steps.length : 0,
      classification: classifyJob(job),
      log_archive: await inspectLogArchive(repo, job.id, token),
      check_run_id: checkRunId,
      check_annotations: checkRunId
        ? await inspectCheckRunAnnotations(repo, checkRunId, token)
        : { status: 'CHECK_RUN_URL_MISSING_OR_INVALID', count: null, items: [] },
    };
  }));

  return {
    run_id: run.id,
    run_number: run.run_number,
    workflow: run.name,
    event: run.event,
    status: run.status,
    conclusion: run.conclusion,
    head_branch: run.head_branch,
    head_sha: run.head_sha,
    created_at: run.created_at,
    run_started_at: run.run_started_at ?? null,
    html_url: run.html_url,
    job_count: jobs.length,
    jobs: jobReports,
  };
}

function printHelp() {
  process.stdout.write(
    'Read-only GitHub Actions runner diagnostic\n' +
    'Usage: GH_TOKEN=<read-only-token> node scripts/diagnose-actions-runner.mjs --repo OWNER/REPO --runs RUN_ID[,RUN_ID...] [--json]\n' +
    'Required token access: repository Actions read and Checks read. This command never reruns or changes workflows.\n',
  );
}

async function main() {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 2;
    return;
  }
  if (args.help) return printHelp();

  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
  if (!token) {
    process.stderr.write('Set GH_TOKEN or GITHUB_TOKEN in your local shell; do not put a token in a file or command argument.\n');
    process.exitCode = 2;
    return;
  }

  try {
    const reports = [];
    for (const runId of args.runs) reports.push(await inspectRun(args.repo, runId, token));
    if (args.json) {
      process.stdout.write(`${JSON.stringify(reports, null, 2)}\n`);
      return;
    }
    for (const report of reports) {
      process.stdout.write(`\nRun #${report.run_number} (${report.run_id}) — ${report.workflow}\n`);
      process.stdout.write(`  ${report.status}/${report.conclusion} | ${report.event} | ${report.head_sha}\n`);
      process.stdout.write(`  ${report.html_url}\n`);
      for (const job of report.jobs) {
        process.stdout.write(
          `  Job ${job.id} ${job.name}: ${job.conclusion}; ${job.classification}; ` +
          `runner=${job.runner_name ?? 'none'} (#${job.runner_id ?? 0}); ` +
          `steps=${job.step_count}; logs=${job.log_archive}; ` +
          `annotations=${job.check_annotations.status}(${job.check_annotations.count ?? 'unknown'})\n`,
        );
        for (const annotation of job.check_annotations.items) {
          process.stdout.write(
            `    [${annotation.level ?? 'notice'}] ${annotation.path ?? '(workflow)'}:${annotation.start_line ?? '?'} ` +
            `${annotation.title || annotation.message || '(no annotation text)'}\n`,
          );
        }
      }
    }
    process.stdout.write('\nInterpretation: PRE_RUNNER_FAILURE means no runner identity and no recorded steps. ' +
      'BLOB_NOT_FOUND means no log archive is available; it is not a source-code test result. ' +
      'HTTP_403 for annotations usually means the token lacks Checks read permission.\n');
  } catch (error) {
    process.stderr.write(`Diagnostic request failed: ${error.message}\n`);
    process.exitCode = 1;
  }
}

const invokedPath = process.argv[1] ? pathToFileURL(resolve(process.argv[1])).href : '';
if (import.meta.url === invokedPath) await main();
