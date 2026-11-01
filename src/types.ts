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
  created_date: string;
  updated_date: string;
  created_by_id?: string;
}

export interface UserRecord {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  created_date: string;
  updated_date: string;
  created_by_id?: string;
}

export interface ChannelConnection {
  id: string;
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
