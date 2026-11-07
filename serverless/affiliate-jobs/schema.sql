-- Affiliate-only Cloudflare D1 schema.
-- Apply only to a newly provisioned, dedicated Affiliate D1 database.
-- Never apply to the shared Supabase project or any NOVA/MT5 database.

CREATE TABLE IF NOT EXISTS affiliate_jobs (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  task_type TEXT NOT NULL CHECK (task_type IN (
    'daily_data_prep',
    'product_intelligence',
    'content_batch',
    'video_analysis',
    'model_training',
    'model_evaluation'
  )),
  status TEXT NOT NULL CHECK (status IN ('queued', 'claimed', 'completed', 'failed')),
  input_ref TEXT NOT NULL,
  dataset_version TEXT,
  model_version TEXT,
  idempotency_key TEXT NOT NULL,
  request_fingerprint TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts INTEGER NOT NULL DEFAULT 3 CHECK (max_attempts BETWEEN 1 AND 5),
  lease_token_hash TEXT,
  lease_expires_at TEXT,
  lease_deadline_at TEXT,
  claimed_at TEXT,
  result_lease_token_hash TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  completed_at TEXT,
  error_code TEXT,
  result_json TEXT,
  result_checksum TEXT,
  UNIQUE(owner_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_affiliate_jobs_claim
  ON affiliate_jobs(status, created_at, lease_expires_at, attempts);

CREATE INDEX IF NOT EXISTS idx_affiliate_jobs_owner
  ON affiliate_jobs(owner_id, created_at DESC);
