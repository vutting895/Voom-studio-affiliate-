import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyJob, classifyLogArchive, extractCheckRunId, parseArgs, sanitizeAnnotationText } from './diagnose-actions-runner.mjs';

test('classifies empty job without runner identity as pre-runner failure', () => {
  assert.equal(classifyJob({ runner_id: 0, runner_name: null, steps: [] }), 'PRE_RUNNER_FAILURE');
});

test('does not classify a runner-assigned job with no steps as a source test failure', () => {
  assert.equal(classifyJob({ runner_id: 123, runner_name: 'GitHub Actions 42', steps: [] }), 'RUNNER_NO_STEPS');
});

test('classifies jobs with recorded steps as workflow execution', () => {
  assert.equal(classifyJob({ runner_id: 123, steps: [{ name: 'Checkout' }] }), 'WORKFLOW_STEPS_RECORDED');
});

test('distinguishes missing Azure log blob from other HTTP failures', () => {
  assert.equal(classifyLogArchive(404, '<Error><Code>BlobNotFound</Code></Error>'), 'BLOB_NOT_FOUND');
  assert.equal(classifyLogArchive(404, '{"message":"Not Found"}'), 'HTTP_404');
  assert.equal(classifyLogArchive(200), 'AVAILABLE');
});

test('parses a repository and multiple run IDs', () => {
  assert.deepEqual(parseArgs(['--repo', 'vutting895/Voom-studio-affiliate-', '--runs', '123,456']), {
    repo: 'vutting895/Voom-studio-affiliate-',
    runs: ['123', '456'],
    json: false,
  });
});

test('rejects missing or non-numeric run IDs', () => {
  assert.throws(() => parseArgs(['--repo', 'owner/repo']), /numeric run IDs/);
  assert.throws(() => parseArgs(['--repo', 'owner/repo', '--runs', '12,abc']), /numeric run IDs/);
});

test('redacts credentials and caps annotation text before display', () => {
  const value = sanitizeAnnotationText('Authorization: secret=supersecret Bearer ghp_abcdefghijklmnopqrstuvwxyz123456');
  assert.doesNotMatch(value, /supersecret|ghp_abcdefghijklmnopqrstuvwxyz123456/);
  assert.match(value, /\[REDACTED\]/);
  assert.equal(sanitizeAnnotationText('x'.repeat(700)).length, 500);
});

test('does not expose arbitrary non-string annotation values', () => {
  assert.equal(sanitizeAnnotationText({ secret: 'hidden' }), '');
});

test('extracts the Check Run ID from the trusted check_run_url, not the Job ID', () => {
  assert.equal(
    extractCheckRunId(
      'https://api.github.com/repos/vutting895/Voom-studio-affiliate-/check-runs/998877',
      'vutting895/Voom-studio-affiliate-',
    ),
    '998877',
  );
});

test('rejects check_run_url values outside the trusted GitHub repository origin/path', () => {
  const repo = 'vutting895/Voom-studio-affiliate-';
  assert.equal(extractCheckRunId('https://attacker.example/repos/vutting895/Voom-studio-affiliate-/check-runs/123', repo), null);
  assert.equal(extractCheckRunId('https://api.github.com/repos/other/repo/check-runs/123', repo), null);
  assert.equal(extractCheckRunId('https://api.github.com@attacker.example/repos/vutting895/Voom-studio-affiliate-/check-runs/123', repo), null);
  assert.equal(extractCheckRunId('https://api.github.com/repos/vutting895/Voom-studio-affiliate-/check-runs/not-a-number', repo), null);
  assert.equal(extractCheckRunId('https://api.github.com/repos/vutting895/Voom-studio-affiliate-/check-runs/123?redirect=https://evil.example', repo), null);
});
