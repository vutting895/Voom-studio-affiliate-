# VOOM Affiliate Kaggle Compute

Notebook: `VOOM-Affiliate-AI-Compute-Pipeline.ipynb`

## Implemented slice

- Claims only `daily_data_prep` using the task-type filter from the Affiliate Backend Job API.
- Resolves opaque `input_ref` values through an explicit mapping to pre-mounted files under `/kaggle/input`.
- Profiles UTF-8 CSV files with bounded file size, row count, column count, and periodic lease heartbeats.
- Reports numeric quality metrics or bounded error codes to the Job API.
- Uses Kaggle Secrets for the HTTPS API origin and scoped worker token; never prints or persists secret values.
- Processes at most three jobs per notebook run by default and exits.

## Configure

1. Provision and verify the dedicated Affiliate Worker and D1 database first. The source PRs do not deploy these resources.
2. Add Kaggle Secrets:
   - `AFFILIATE_JOB_API_URL`: exact HTTPS Worker origin.
   - `AFFILIATE_JOB_WORKER_TOKEN`: scoped worker token configured as a Worker secret.
3. In the notebook, map each approved opaque `input_ref` to an actual CSV path under `/kaggle/input`.
4. Keep `RUN_WORKER = False` until a synthetic end-to-end job has passed; then explicitly enable the worker.
5. Use a private/sanitized Kaggle input dataset. Never put customer credentials, Supabase service-role keys, or social OAuth tokens in Kaggle.

## Not implemented / not claimed

- No model training or model evaluation handler yet.
- No product intelligence, content generation, or video analysis handler yet.
- No artifact upload or byte-level artifact verification. The current API accepts artifact metadata only.
- No persistent polling service, webhook receiver, or 24/7 runtime.
- No Kaggle account, secret, dataset, notebook version, schedule, or runtime has been configured by this PR.

Do not widen the task claim filter until a handler and tests exist for that task type. Unsupported jobs remain queued.
