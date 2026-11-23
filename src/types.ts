export type MarketplaceType = 'shopee' | 'lazada';

export type ProjectStatus = 'analyzing' | 'script_ready' | 'rendering' | 'ready' | 'failed';

export type PlatformType = 'tiktok' | 'youtube' | 'instagram' | 'facebook';

export type PostStatus = 'queued' | 'posting' | 'posted' | 'failed' | 'needs_connection';

export type UserRole = 'admin' | 'user';

export interface ScriptScene {
  scene_number: number;
  duration_seconds: number;
  time?: string;
  visual?: string;
  voiceover?: string;
  visual_description: string;
  voiceover_line: string;
  on_screen_text: string;
}

export interface VideoProject {
  id: string;
  owner_id?: string;
  idempotency_key?: string;
  product_link: string;
  marketplace?: MarketplaceType;
  product_name?: string;
  brand?: string;
  price?: string;
  currency?: string;
  product_image_url?: string;
  key_benefits?: string[];
  target_audience?: string;
  tone?: string;
  angle?: string;
  hook?: string;
  voiceover_text?: string;
  video_prompt?: string;
  script_scenes?: ScriptScene[];
  caption_tiktok?: string;
  caption_youtube?: string;
  caption_instagram?: string;
  caption_facebook?: string;
  hashtags?: string[];
  video_url?: string;
  thumbnail_url?: string;
  duration?: number;
  channels?: PlatformType[];
  auto_post?: boolean;
  status: ProjectStatus;
  error?: string;
  created_date: string;
  updated_date: string;
  created_by_id?: string;
}

export interface ScheduledPost {
  id: string;
  owner_id?: string;
  idempotency_key?: string;
  project_id: string;
  project_name?: string;
  product_name?: string;
  platform: PlatformType;
  caption?: string;
  video_url?: string;
  scheduled_at?: string;
  status: PostStatus;
  published_url?: string;
  error?: string;
  attempts?: number;
  max_attempts?: number;
  next_retry_at?: string;
  created_date: string;
  updated_date: string;
  created_by_id?: string;
}

export interface UserRecord {
  id: string;
  owner_id?: string;
  email: string;
  full_name: string;
  role: UserRole;
  created_date: string;
  updated_date: string;
  created_by_id?: string;
}

export interface ChannelConnection {
  id: string;
  owner_id?: string;
  account_handle: string;
  platform: PlatformType;
  proxy_region: string;
  status: 'connected' | 'needs_connection';
  daily_limit: number;
  posts_today: number;
  avatar_url: string;
  connector_mode?: 'chrome_fleet' | 'oauth_api';
  has_oauth_token?: boolean;
  logged_in_email?: string;
  auth_method?: 'oauth_popup' | 'google_sso' | 'credentials' | 'chrome_session';
  last_login_at?: string;
}

export interface AutoPilotStageLog {
  id: string;
  timestamp: string;
  stage: 'import' | 'analyze' | 'render' | 'publish';
  title: string;
  detail: string;
  status: 'completed' | 'running' | 'failed';
}

export interface AutoPilotStatus {
  enabled: boolean;
  interval_seconds: number;
  total_cycles_completed: number;
  total_videos_rendered: number;
  total_posts_published: number;
  last_run_at?: string;
  recent_logs: AutoPilotStageLog[];
}

export interface PlatformDispatchLog {
  post_id: string;
  product_name: string;
  platform: PlatformType;
  scheduled_at: string;
  previous_status: 'queued';
  new_status: PostStatus;
  api_endpoint: string;
  connector_mode: 'oauth_api' | 'chrome_fleet' | 'disconnected';
  published_url?: string;
  error?: string;
  duration_ms: number;
  timestamp: string;
}

export interface PublishDuePostsResult {
  run_id: string;
  function_name?: string;
  triggered_by: 'scheduled_workflow' | 'manual';
  executed_at: string;
  current_th_time?: string;
  checked_queued_count: number;
  due_count: number;
  posted_count: number;
  needs_connection_count: number;
  failed_count: number;
  posts: ScheduledPost[];
  dispatch_logs?: PlatformDispatchLog[];
}

export interface ScheduledWorkflowStatus {
  workflow_name: string;
  target_function: string;
  target_entity: string;
  enabled: boolean;
  cron_expression: string;
  interval_seconds: number;
  last_run_at?: string;
  next_run_at?: string;
  total_runs: number;
  total_posted: number;
  recent_runs: PublishDuePostsResult[];
}

export type IdeationSourceType = 'daily_trend' | 'project_remix' | 'google_search';

export interface ContentIdeaRecord {
  id: string;
  source_type: IdeationSourceType;
  source_label: string;
  trend_keyword: string;
  product_name: string;
  product_link: string;
  marketplace: MarketplaceType;
  price: string;
  viral_hook: string;
  angle_rationale: string;
  remixed_from_project_id?: string;
  remixed_from_product_name?: string;
  search_grounding_urls?: string[];
  project_id: string;
  video_url: string;
  queued_post_ids: string[];
  target_channels: PlatformType[];
  scheduled_slots: string[];
  auto_published: boolean;
  created_at: string;
}

export interface ContentIdeationSchedule {
  enabled: boolean;
  daily_run_times: string[];
  batch_size_per_run: number;
  sources_enabled: IdeationSourceType[];
  target_channels: PlatformType[];
  auto_publish_immediately: boolean;
  custom_niche_keyword: string;
  last_run_at?: string;
  next_run_at: string;
  total_ideas_generated: number;
  total_batches_completed: number;
  recent_ideas: ContentIdeaRecord[];
}

export interface AiJobRecord {
  id: string;
  owner_id: string;
  idempotency_key: string;
  job_type:
    | 'analyze_product'
    | 'render_video'
    | 'generate_series'
    | 'generate_image'
    | 'generate_audio'
    | 'ideate_batch';
  status: 'queued' | 'running' | 'succeeded' | 'failed' | 'retrying';
  attempts: number;
  max_attempts: number;
  next_retry_at?: string;
  input_payload: Record<string, unknown>;
  output_payload?: Record<string, unknown>;
  error?: string;
  created_date: string;
  updated_date: string;
}

export interface MediaAssetRecord {
  id: string;
  owner_id: string;
  idempotency_key?: string;
  project_id?: string;
  asset_type: 'video' | 'image' | 'audio' | 'workflow_json';
  file_name: string;
  mime_type: string;
  size_bytes: number;
  storage_bucket: string;
  storage_path: string;
  public_url: string;
  checksum_sha256: string;
  status: 'uploading' | 'ready' | 'failed' | 'archived';
  created_date: string;
  updated_date: string;
}

export interface SecretConnectionMetadata {
  id: string;
  owner_id: string;
  provider: string;
  secret_key_name: string;
  configured: boolean;
  storage_location: 'server_env_only';
  fingerprint_masked: string | null;
  status: 'ready' | 'unconfigured' | 'degraded' | 'enforced';
  last_verified_at: string;
  created_date: string;
  updated_date: string;
}

export interface AuditLogRecord {
  id: string;
  owner_id: string;
  actor_id: string;
  action: string;
  resource_type: string;
  resource_id?: string;
  status: 'allowed' | 'blocked' | 'succeeded' | 'failed';
  idempotency_key?: string;
  metadata: Record<string, unknown>;
  created_date: string;
}

export type KaggleComputeJobType =
  | 'training_finetune'
  | 'model_evaluation'
  | 'video_analysis'
  | 'product_intelligence'
  | 'batch_inference';

export interface KaggleModelArtifact {
  id: string;
  artifact_name: string;
  artifact_type: 'lora_weights' | 'model_weights' | 'eval_metrics_json' | 'voice_profile' | 'dataset_manifest';
  file_size_mb: number;
  download_url: string;
  checksum_sha256: string;
  created_at: string;
}

export interface KaggleBatchJobRecord {
  id: string;
  owner_id: string;
  job_type: KaggleComputeJobType;
  title: string;
  notebook_title: string;
  runtime_accelerator: 'kaggle_gpu_p100' | 'kaggle_t4x2' | 'kaggle_cpu_batch';
  status: 'queued' | 'dispatched' | 'running' | 'completed' | 'failed';
  progress_percent: number;
  ephemeral: true; // Verified ephemeral batch, not standing server
  dataset_ref?: string;
  started_at?: string;
  completed_at?: string;
  duration_seconds?: number;
  output_metrics?: {
    viral_potential_score?: number;
    predicted_ctr?: number;
    retention_dropoff_second?: number;
    visual_clarity_score?: number;
    hook_strength_grade?: string;
    items_processed?: number;
  };
  artifacts: KaggleModelArtifact[];
  error?: string;
  created_at: string;
  updated_at: string;
}

export interface DatabaseBoundaryVerification {
  status: "ISOLATED_AND_VERIFIED" | "ATTENTION_REQUIRED" | "NOT_VERIFIED";
  namespace: string;
  tenant_isolation: "owner_id_enforced_rls" | "NOT_VERIFIED";
  nova_separation: {
    isolated: boolean;
    reason: string;
    root_table_collision: false | "NOT_VERIFIED";
    auth_boundary: "tenant_scoped" | "single_owner_api_gate_only";
  };
  tables_expected?: string[];
  tables_verified: string[];
  storage_bucket: string;
  storage_bucket_status?: "verified" | "NOT_VERIFIED";
  firestore_db_id?: string;
  checked_at: string;
}

export interface ProductAnalyticsRecord {
  product_id: string;
  product_name: string;
  marketplace: MarketplaceType;
  price: string;
  total_views: number;
  total_clicks: number;
  ctr_percent: number;
  cart_conversions: number;
  conversion_rate_percent: number;
  estimated_commission_thb: number;
  top_hook_style: string;
  retention_score: number;
  performance_tier: 'viral' | 'high_converting' | 'moderate' | 'needs_tuning';
}

export interface DailyPerformancePoint {
  date: string;
  views: number;
  clicks: number;
  conversions: number;
  ctr: number;
  commission: number;
}

export interface PlatformAnalyticsBreakdown {
  platform: PlatformType;
  label: string;
  views: number;
  clicks: number;
  ctr: number;
  conversions: number;
  growth_rate: string;
}

export interface ProductItem {
  id: string;
  product_name: string;
  marketplace: MarketplaceType;
  brand: string;
  price: string;
  original_price?: string;
  category: string;
  commission_rate: string;
  commission_rate_num: number;
  estimated_commission_thb: number;
  rating: number;
  sold_count: string;
  product_link: string;
  image_url: string;
  key_benefits: string[];
  target_audience: string;
  top_video_angle: string;
  historical_views: number;
  conversion_rate_percent: number;
  stock_status: 'in_stock' | 'low_stock' | 'pre_order';
  affiliate_sub_id?: string;
}

export type CampaignStatus = 'draft' | 'active' | 'scheduled' | 'paused' | 'completed';
export type CampaignObjective = 'affiliate_sales' | 'brand_awareness' | 'traffic_growth' | 'flash_sale';

export interface CampaignRecord {
  id: string;
  name: string;
  objective: CampaignObjective;
  status: CampaignStatus;
  start_date: string;
  end_date: string;
  target_platforms: PlatformType[];
  linked_product_ids: string[];
  budget_thb: number;
  target_revenue_thb: number;
  actual_commission_thb: number;
  total_impressions: number;
  total_clicks: number;
  total_conversions: number;
  roi_percent: number;
  created_at: string;
  updated_at: string;
}

export type ApprovalState = 'draft' | 'pending_review' | 'approved' | 'rejected' | 'published';

export interface ApprovalQueueItem {
  id: string;
  project_id: string;
  title: string;
  product_name: string;
  marketplace: MarketplaceType;
  target_platforms: PlatformType[];
  caption: string;
  hashtags: string[];
  video_url: string;
  thumbnail_url?: string;
  scheduled_time?: string;
  approval_status: ApprovalState;
  compliance_checked: boolean;
  reviewed_by?: string;
  reviewed_at?: string;
  rejection_reason?: string;
  created_at: string;
  sub_id?: string;
}

export type SocialConnectionStatus = 'connected' | 'disconnected' | 'authorization_required' | 'token_expired';

export interface SocialPlatformAccount {
  platform: PlatformType;
  display_name: string;
  handle: string;
  avatar_url: string;
  status: SocialConnectionStatus;
  follower_count: string;
  token_expires_at?: string;
  scope_permissions: string[];
  daily_post_limit: number;
  posts_today: number;
  last_synced_at?: string;
}

