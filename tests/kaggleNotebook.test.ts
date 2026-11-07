import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const notebookPath = resolve(repoRoot, "kaggle/VOOM-Affiliate-AI-Compute-Pipeline.ipynb");
const notebook = JSON.parse(readFileSync(notebookPath, "utf8"));
const code = notebook.cells
  .filter((cell: { cell_type: string }) => cell.cell_type === "code")
  .map((cell: { source: string[] }) => cell.source.join(""))
  .join("\n");
const markdown = notebook.cells
  .filter((cell: { cell_type: string }) => cell.cell_type === "markdown")
  .map((cell: { source: string[] }) => cell.source.join(""))
  .join("\n");

test("Kaggle notebook is valid nbformat 4 with empty outputs", () => {
  assert.equal(notebook.nbformat, 4);
  assert.ok(notebook.cells.length >= 5);
  for (const cell of notebook.cells) {
    if (cell.cell_type === "code") {
      assert.equal(cell.execution_count, null);
      assert.deepEqual(cell.outputs, []);
    }
  }
});

test("worker claims only the task type implemented by this notebook", () => {
  assert.match(code, /SUPPORTED_TASK_TYPE\s*=\s*["']daily_data_prep["']/);
  assert.match(code, /urlencode\(\{["']task_type["']:\s*SUPPORTED_TASK_TYPE\}\)/);
  assert.match(markdown, /Other task types remain queued/);
});

test("dataset resolver confines inputs to Kaggle input mount", () => {
  assert.match(code, /Path\(["']\/kaggle\/input["']\)\.resolve\(\)/);
  assert.match(code, /candidate\.relative_to\(input_root\)/);
  assert.match(code, /MAX_INPUT_BYTES\s*=\s*512\s*\*\s*1024\s*\*\s*1024/);
  assert.match(code, /MAX_ROWS\s*=\s*1_000_000/);
  assert.match(code, /DATASET_ROW_SCHEMA_INVALID/);
});

test("worker is disabled by default and uses Kaggle Secrets", () => {
  assert.match(code, /RUN_WORKER\s*=\s*False/);
  assert.match(code, /UserSecretsClient\(\)/);
  assert.match(code, /AFFILIATE_JOB_API_URL/);
  assert.match(code, /AFFILIATE_JOB_WORKER_TOKEN/);
  assert.match(code, /X-Job-Lease/);
  assert.doesNotMatch(code, /print\(\s*WORKER_TOKEN/);
});

test("notebook does not claim to train models or publish social posts", () => {
  assert.match(markdown, /does not train models/);
  assert.match(markdown, /does not accept customer\/provider credentials/);
  assert.match(markdown, /does not upload artifacts/);
});
