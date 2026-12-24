/**
 * Row types for the HeyJohnry Studio database (see supabase/migrations).
 * Timestamps are ISO strings; numeric(12,2) columns arrive as numbers or
 * numeric strings from PostgREST — use toNumber() from ./format when needed.
 */

export type UUID = string;
export type Timestamp = string;
export type Numeric = number | string;

// ---------------------------------------------------------------------------
// Foundation
// ---------------------------------------------------------------------------
export type AdminRole = "owner" | "admin";

export interface AdminProfile {
  user_id: UUID;
  email: string;
  full_name: string | null;
  professional_title: string | null;
  avatar_url: string | null;
  phone: string | null;
  role: AdminRole;
  is_active: boolean;
  preferences: AdminPreferences;
  last_sign_in_at: Timestamp | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface AdminPreferences {
  /** notification type -> enabled (missing = enabled) */
  notifications?: Record<string, boolean>;
  sidebar_collapsed?: boolean;
}

export interface ActivityLog {
  id: UUID;
  actor_id: UUID | null;
  actor_email: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  summary: string | null;
  metadata: Record<string, unknown>;
  created_at: Timestamp;
}

export type NotificationSeverity = "info" | "success" | "warning" | "critical";

export interface AdminNotification {
  id: UUID;
  recipient_id: UUID;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  severity: NotificationSeverity;
  entity_type: string | null;
  entity_id: string | null;
  dedupe_key: string | null;
  read_at: Timestamp | null;
  created_at: Timestamp;
}

/** Notification types an admin can opt out of (preferences.notifications). */
export const NOTIFICATION_TYPES = {
  lead_new: "New contact inquiries",
  lead_qualified: "Leads marked as qualified",
  project_deadline: "Upcoming project deadlines",
  follow_up_due: "Pending follow-ups",
  project_status: "Project status changes",
  payment_overdue: "Overdue payments",
  site_down: "Website monitoring alerts",
  app_error: "New application errors",
  analytics_milestone: "Analytics milestones",
  short_link_flagged: "Short links turned off (reports or safety checks)",
} as const;
export type NotificationType = keyof typeof NOTIFICATION_TYPES;

// ---------------------------------------------------------------------------
// Settings documents (site_settings.value by key)
// ---------------------------------------------------------------------------
export interface LinkCta {
  label: string;
  href: string;
}

export interface ProfileSettings {
  full_name: string;
  brand_name: string;
  professional_title: string;
  tagline: string;
  bio: string;
  email: string;
  phone: string;
  phone_raw: string;
  location: string;
  avatar_url: string;
  socials: { linkedin?: string; twitter?: string; facebook?: string; instagram?: string; youtube?: string };
}

export interface BusinessSettings {
  available_for_hire: boolean;
  availability_text: string;
  preferred_project_types: string[];
  budget_options: string[];
  timeline_options: string[];
  default_currency: string;
  public_email: string;
  public_phone: string;
  location: string;
}

export interface HomepageSettings {
  hero_badge: string;
  hero_title: string;
  hero_role: string;
  hero_description: string;
  hero_image: string;
  hero_image_alt: string;
  hero_location_label: string;
  cta_primary: LinkCta;
  cta_secondary: LinkCta;
  marquee_items: string[];
  about_eyebrow: string;
  about_title: string;
  about_description: string;
  about_body: string;
  personal_info: { label: string; value: string }[];
  stats: { value: number; suffix: string; label: string }[];
  service_highlights: { title: string; icon: string; description: string; href: string }[];
  capability_milestones: { title: string; subtitle: string; description: string }[];
  client_platforms: string[];
  /** Empty = show all published projects in display order */
  featured_project_slugs: string[];
}

export interface AboutSettings {
  banner_subtitle: string;
  eyebrow: string;
  headline: string;
  biography: string[];
  availability_label: string;
  profile_image: string;
  profile_image_caption: string;
  principles: { icon: string; title: string; description: string }[];
}

export type ConsentMode = "off" | "notice" | "opt_in";

export interface AnalyticsSettings {
  enabled: boolean;
  consent_mode: ConsentMode;
  respect_gpc: boolean;
  raw_retention_days: number;
  live_window_minutes: number;
  exclude_studio_browsers: boolean;
  timezone: string;
}

export interface NotificationSettings {
  email_on_new_lead: boolean;
  lead_email_recipient: string;
  deadline_days_ahead: number;
  follow_up_reminders: boolean;
  analytics_milestones: boolean;
}

export interface MonitoringSettings {
  uptime_enabled: boolean;
  target_url: string;
  slow_response_ms: number;
  alert_on_down: boolean;
}

export interface IntegrationSettings {
  search_console?: { property?: string };
  email_provider?: "smtp" | "resend" | "none";
}

export interface SettingsMap {
  profile: ProfileSettings;
  business: BusinessSettings;
  homepage: HomepageSettings;
  about: AboutSettings;
  analytics: AnalyticsSettings;
  notifications: NotificationSettings;
  monitoring: MonitoringSettings;
  integrations: IntegrationSettings;
}
export type SettingsKey = keyof SettingsMap;

// ---------------------------------------------------------------------------
// CRM & business
// ---------------------------------------------------------------------------
export const LEAD_STATUSES = ["new", "contacted", "qualified", "proposal_sent", "negotiation", "won", "lost", "archived"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];
export const LEAD_SOURCES = ["website_form", "manual", "referral", "email", "social", "audit_tool", "other"] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];

export interface Lead {
  id: UUID;
  full_name: string;
  email: string;
  phone: string | null;
  company: string | null;
  project_type: string | null;
  description: string;
  budget_range: string | null;
  budget_amount: Numeric | null;
  currency: string;
  timeline: string | null;
  reference_url: string | null;
  /** Audit tool leads (20261220150000_website_audit.sql); absent before that migration. */
  audit_id?: UUID | null;
  follow_up_consent?: boolean | null;
  /** Tool result gate fields (20261224100000_result_gates_and_email_queue.sql). */
  consent_result?: boolean | null;
  consent_result_at?: Timestamp | null;
  consent_marketing?: boolean | null;
  consent_marketing_at?: Timestamp | null;
  tool_slug?: string | null;
  tool_name?: string | null;
  checked_url?: string | null;
  checked_domain?: string | null;
  result_score?: number | null;
  result_grade?: string | null;
  unsubscribed_at?: Timestamp | null;
  tool_uses_count?: number;
  status: LeadStatus;
  is_priority: boolean;
  source: LeadSource | `tool:${string}`;
  landing_page: string | null;
  referrer: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  visitor_id: UUID | null;
  session_id: UUID | null;
  client_id: UUID | null;
  follow_up_at: Timestamp | null;
  last_contacted_at: Timestamp | null;
  notification_status: "pending" | "sent" | "failed" | "skipped";
  submission_fingerprint: string | null;
  archived_at: Timestamp | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface LeadNote {
  id: UUID;
  lead_id: UUID;
  author_id: UUID | null;
  body: string;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface LeadActivity {
  id: UUID;
  lead_id: UUID;
  actor_id: UUID | null;
  type: string;
  detail: Record<string, unknown>;
  created_at: Timestamp;
}

export const CLIENT_STATUSES = ["prospect", "active", "inactive", "archived"] as const;
export type ClientStatus = (typeof CLIENT_STATUSES)[number];

export interface Client {
  id: UUID;
  name: string;
  company: string | null;
  email: string | null;
  phone: string | null;
  country: string | null;
  website: string | null;
  status: ClientStatus;
  notes: string | null;
  source_lead_id: UUID | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export const PROJECT_STATUSES = ["planning", "in_progress", "on_hold", "completed", "cancelled"] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];
export const PAYMENT_STATUSES = ["unpaid", "partially_paid", "paid", "overdue", "not_applicable"] as const;
export type ProjectPaymentStatus = (typeof PAYMENT_STATUSES)[number];

export interface ClientProject {
  id: UUID;
  client_id: UUID | null;
  name: string;
  description: string | null;
  category: string | null;
  status: ProjectStatus;
  start_date: string | null;
  deadline: string | null;
  completed_at: Timestamp | null;
  budget: Numeric | null;
  currency: string;
  payment_status: ProjectPaymentStatus;
  technologies: string[];
  repository_url: string | null;
  production_url: string | null;
  internal_notes: string | null;
  board_order: number;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface ProjectMilestone {
  id: UUID;
  project_id: UUID;
  title: string;
  due_date: string | null;
  completed_at: Timestamp | null;
  display_order: number;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export const PAYMENT_RECORD_STATUSES = ["pending", "paid", "overdue", "cancelled"] as const;
export type PaymentRecordStatus = (typeof PAYMENT_RECORD_STATUSES)[number];

export interface ProjectPayment {
  id: UUID;
  project_id: UUID;
  amount: Numeric;
  currency: string;
  status: PaymentRecordStatus;
  due_date: string | null;
  paid_at: Timestamp | null;
  method: string | null;
  reference: string | null;
  notes: string | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface ProjectFinancials {
  project_id: UUID;
  client_id: UUID | null;
  name: string;
  status: ProjectStatus;
  currency: string;
  budget: Numeric;
  paid_total: Numeric;
  scheduled_total: Numeric;
  overdue_total: Numeric;
  outstanding: Numeric;
}

export const OPPORTUNITY_STAGES = ["new", "discovery", "proposal", "negotiation", "won", "lost"] as const;
export type OpportunityStage = (typeof OPPORTUNITY_STAGES)[number];

export interface Opportunity {
  id: UUID;
  title: string;
  lead_id: UUID | null;
  client_id: UUID | null;
  requirements: string | null;
  estimated_value: Numeric | null;
  currency: string;
  probability: number;
  stage: OpportunityStage;
  expected_close_date: string | null;
  follow_up_at: Timestamp | null;
  notes: string | null;
  lost_reason: string | null;
  closed_at: Timestamp | null;
  board_order: number;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export const PROPOSAL_STATUSES = ["draft", "sent", "viewed", "accepted", "declined", "expired"] as const;
export type ProposalStatus = (typeof PROPOSAL_STATUSES)[number];

export interface Proposal {
  id: UUID;
  opportunity_id: UUID | null;
  client_id: UUID | null;
  lead_id: UUID | null;
  title: string;
  summary: string | null;
  amount: Numeric | null;
  currency: string;
  status: ProposalStatus;
  sent_at: Timestamp | null;
  valid_until: string | null;
  document_url: string | null;
  notes: string | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface FollowUp {
  id: UUID;
  title: string;
  notes: string | null;
  due_at: Timestamp;
  completed_at: Timestamp | null;
  priority: "low" | "normal" | "high";
  lead_id: UUID | null;
  client_id: UUID | null;
  opportunity_id: UUID | null;
  project_id: UUID | null;
  created_by: UUID | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

// ---------------------------------------------------------------------------
// CMS
// ---------------------------------------------------------------------------
export type PublishStatus = "draft" | "published";

export interface PortfolioProject {
  id: UUID;
  legacy_id: string | null;
  slug: string;
  title: string;
  tagline: string;
  description: string;
  long_description: string | null;
  case_study: string | null;
  category: string;
  tags: string[];
  thumbnail_url: string | null;
  live_url: string | null;
  github_url: string | null;
  client_name: string | null;
  client_location: string | null;
  badge: string | null;
  metrics: string[];
  challenges: string | null;
  solutions: string | null;
  is_featured: boolean;
  status: PublishStatus;
  display_order: number;
  seo_title: string | null;
  seo_description: string | null;
  og_image_url: string | null;
  published_at: Timestamp | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface ProjectImage {
  id: UUID;
  project_id: UUID;
  url: string;
  alt: string | null;
  caption: string | null;
  display_order: number;
  created_at: Timestamp;
}

export interface Service {
  id: UUID;
  slug: string;
  title: string;
  summary: string | null;
  description: string;
  icon: string;
  badge: string | null;
  outcomes: string[];
  price_label: string | null;
  show_pricing: boolean;
  /** Generated: price_label when show_pricing, else null. The only price column the public key can read. */
  public_price_label?: string | null;
  is_featured: boolean;
  cta_label: string | null;
  cta_href: string | null;
  status: PublishStatus;
  display_order: number;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface BlogCategory {
  id: UUID;
  name: string;
  slug: string;
  description: string | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface BlogTag {
  id: UUID;
  name: string;
  slug: string;
  created_at: Timestamp;
}

export interface BlogPost {
  id: UUID;
  legacy_id: string | null;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  cover_image_url: string | null;
  category_id: UUID | null;
  author_name: string;
  status: PublishStatus;
  published_at: Timestamp | null;
  reading_time_minutes: number | null;
  is_featured: boolean;
  seo_title: string | null;
  seo_description: string | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface SkillCategory {
  id: UUID;
  name: string;
  description: string | null;
  color: string | null;
  placement: "about" | "homepage" | "both";
  is_visible: boolean;
  display_order: number;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export const SKILL_LEVELS = ["Intermediate", "Proficient", "Advanced", "Specialized"] as const;
export type SkillLevel = (typeof SKILL_LEVELS)[number];

export interface Skill {
  id: UUID;
  category_id: UUID;
  name: string;
  level: SkillLevel;
  icon: string | null;
  proficiency: number | null;
  years_experience: Numeric | null;
  is_highlighted: boolean;
  is_visible: boolean;
  display_order: number;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface Experience {
  id: UUID;
  legacy_id: string | null;
  role: string;
  organization: string;
  period: string;
  location: string | null;
  description: string | null;
  achievements: string[];
  skills: string[];
  employment_type: string;
  is_visible: boolean;
  display_order: number;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface Testimonial {
  id: UUID;
  client_name: string;
  client_title: string | null;
  company: string | null;
  content: string;
  avatar_url: string | null;
  rating: number | null;
  project_id: UUID | null;
  is_featured: boolean;
  status: PublishStatus;
  display_order: number;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface Faq {
  id: UUID;
  question: string;
  answer: string;
  placement: string;
  status: PublishStatus;
  display_order: number;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export const TOOL_CATEGORIES = ["Developer", "Design", "Images", "Marketing", "Productivity", "SEO", "Web"] as const;
export type DeveloperToolCategory = (typeof TOOL_CATEGORIES)[number];

export interface DeveloperTool {
  id: UUID;
  slug: string;
  name: string;
  description: string;
  category: DeveloperToolCategory;
  icon_name: string;
  badge: string | null;
  tags: string[];
  url: string | null;
  email_gate?: "off" | "optional" | "required";
  gate_heading?: string | null;
  gate_button_text?: string | null;
  is_featured: boolean;
  is_new: boolean;
  status: PublishStatus;
  display_order: number;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface SeoPage {
  id: UUID;
  path: string;
  title: string | null;
  description: string | null;
  og_title: string | null;
  og_description: string | null;
  og_image_url: string | null;
  canonical_url: string | null;
  robots_index: boolean;
  robots_follow: boolean;
  include_in_sitemap: boolean;
  sitemap_priority: Numeric | null;
  change_frequency: string | null;
  notes: string | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface Redirect {
  id: UUID;
  source_path: string;
  destination: string;
  status_code: 301 | 302 | 307 | 308;
  is_active: boolean;
  hit_count: number;
  last_hit_at: Timestamp | null;
  notes: string | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

// ---------------------------------------------------------------------------
// Monitoring
// ---------------------------------------------------------------------------
export interface WebsiteCheck {
  id: UUID;
  check_type: "uptime" | "database" | "api" | "links";
  target: string;
  status: "up" | "degraded" | "down";
  http_status: number | null;
  response_ms: number | null;
  details: Record<string, unknown>;
  checked_at: Timestamp;
}

export interface BrokenLink {
  id: UUID;
  source_path: string;
  url: string;
  status_code: number | null;
  error: string | null;
  is_internal: boolean;
  first_seen_at: Timestamp;
  last_checked_at: Timestamp;
  resolved_at: Timestamp | null;
}

export interface ApplicationError {
  id: UUID;
  fingerprint: string;
  error_type: string;
  message: string;
  route: string | null;
  method: string | null;
  source: "server" | "client" | "api" | "cron";
  environment: string;
  occurrence_count: number;
  first_seen_at: Timestamp;
  last_seen_at: Timestamp;
  resolved_at: Timestamp | null;
  sample: Record<string, unknown>;
}

// ---------------------------------------------------------------------------
// Analytics report payloads (studio_* RPC return shapes)
// ---------------------------------------------------------------------------
export interface AnalyticsSummary {
  sessions: number;
  visitors: number;
  new_visitors: number;
  returning_sessions: number;
  engaged_sessions: number;
  converted_sessions: number;
  avg_session_seconds: number;
  avg_engaged_seconds: number;
  pages_per_session: number;
  pageviews: number;
  events: number;
}

export interface TimeseriesPoint {
  bucket: string; // local time, no zone, e.g. 2026-12-11T00:00:00
  pageviews: number;
  sessions: number;
  visitors: number;
  new_visitors: number;
  returning_visitors: number;
  engaged_sessions: number;
  conversions: number;
}

export type BreakdownDimension =
  | "channel" | "referrer" | "utm_source" | "utm_medium" | "utm_campaign"
  | "country" | "region" | "device" | "browser" | "os" | "language"
  | "landing_path" | "exit_path" | "screen";

export interface BreakdownRow {
  key: string;
  sessions: number;
  visitors: number;
  pageviews: number;
  engaged_sessions: number;
  conversions: number;
}

export interface PageRow {
  path: string;
  title: string | null;
  content_type: string | null;
  content_slug: string | null;
  pageviews: number;
  visitors: number;
  sessions: number;
  avg_seconds: number | null;
  avg_scroll: number | null;
  entrances: number;
  exits: number;
  last_viewed_at: Timestamp;
}

export interface EventRow {
  name: string;
  category: string | null;
  count: number;
  sessions: number;
  visitors: number;
  last_at: Timestamp;
}

export interface LiveSession {
  id: UUID;
  visitor_id: UUID;
  started_at: Timestamp;
  last_activity_at: Timestamp;
  current_path: string | null;
  current_title: string | null;
  landing_path: string | null;
  pageview_count: number;
  event_count: number;
  country: string | null;
  region: string | null;
  device_type: string | null;
  browser: string | null;
  os: string | null;
  channel: string;
  referrer_domain: string | null;
  is_returning: boolean;
  has_conversion: boolean;
}

export interface LiveReport {
  generated_at: Timestamp;
  window_minutes: number;
  active_sessions: number;
  active_visitors: number;
  sessions: LiveSession[];
  pages: { path: string; title: string | null; sessions: number }[];
  last_30_minutes: { minute: string; pageviews: number }[];
}

export interface SessionRow {
  id: UUID;
  visitor_id: UUID;
  started_at: Timestamp;
  last_activity_at: Timestamp;
  landing_path: string | null;
  exit_path: string | null;
  pageview_count: number;
  event_count: number;
  engaged_ms: number;
  is_returning: boolean;
  has_conversion: boolean;
  channel: string;
  referrer_domain: string | null;
  utm_campaign: string | null;
  country: string | null;
  region: string | null;
  device_type: string | null;
  browser: string | null;
  os: string | null;
}

export type JourneyItem =
  | { kind: "pageview"; at: Timestamp; path: string; title: string | null; content_type: string | null; duration_ms: number | null; scroll: number | null }
  | { kind: "event"; at: Timestamp; name: string; label: string | null; category: string | null; path: string | null };

export interface JourneyReport {
  session: SessionRow & { referrer: string | null; utm_source: string | null; utm_medium: string | null; screen_width: number | null; screen_height: number | null; language: string | null; ended_at: Timestamp | null };
  visitor: { id: UUID; first_seen_at: Timestamp; session_count: number; pageview_count: number } | null;
  timeline: JourneyItem[];
  other_sessions: { id: UUID; started_at: Timestamp; pageview_count: number; landing_path: string | null }[];
}

export interface ToolPerformanceRow {
  slug: string;
  views: number;
  viewers: number;
  avg_seconds: number | null;
  launches: number;
  launch_sessions: number;
  launch_visitors: number;
  launch_rate: number | null;
  returning_users: number;
  cta_clicks: number;
  top_channel: string | null;
}

export type RecentActivityItem =
  | { kind: "pageview"; at: Timestamp; path: string; title: string | null; session_id: UUID; country: string | null; device_type: string | null }
  | { kind: "event"; at: Timestamp; name: string; label: string | null; path: string | null; session_id: UUID; country: string | null; device_type: string | null };

export interface WebVitalRow {
  metric: string;
  samples: number;
  p75: number;
  good: number;
  needs_improvement: number;
  poor: number;
}
