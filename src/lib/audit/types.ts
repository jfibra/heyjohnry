/** Shared types for the free website audit (src/lib/audit). */

export const CATEGORIES = ["seo", "speed", "mobile", "security", "trust"] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  seo: "SEO",
  speed: "Speed",
  mobile: "Mobile",
  security: "Security",
  trust: "Trust & leads",
};

/** How much each category counts towards the overall score (sums to 1). */
export const CATEGORY_WEIGHTS: Record<Category, number> = {
  seo: 0.3,
  speed: 0.25,
  mobile: 0.15,
  security: 0.15,
  trust: 0.15,
};

/** pass, warning and critical are scored; info means "measured nothing to score" (not counted). */
export type Status = "pass" | "warning" | "critical" | "info";

export interface PlatformNotes {
  wordpress?: string;
  shopify?: string;
  wix?: string;
}

export interface Check {
  id: string;
  category: Category;
  status: Status;
  title: string;
  /** What the audit found: the actual title, the actual size, and so on. */
  found: string;
  /** Why it matters, in one sentence. */
  why: string;
  /** How to fix it in 1–3 steps (empty when it passed). */
  fix: string[];
  platforms?: PlatformNotes;
  /** How much the check counts inside its category. */
  weight: number;
}

export interface CategoryScore {
  category: Category;
  label: string;
  /** 0–100, or null when nothing in the category could be scored. */
  score: number | null;
  passed: number;
  warnings: number;
  critical: number;
}

export type Grade = "A" | "B" | "C" | "D" | "F";

export interface AuditScores {
  overall: number;
  grade: Grade;
  summary: string;
  categories: CategoryScore[];
}

/** One PageSpeed score or Core Web Vital for the summary panel. */
export interface Vital {
  value: number;
  /** pass = good, warning = needs work, critical = poor (Google's thresholds). */
  status: Status;
  /** Real Chrome users of this page or of the whole site (last 28 days), or Google's mobile lab test. */
  source: "page" | "site" | "lab";
}

/** The numbers the speed checks use, kept together so the page can show them at a glance. */
export interface Vitals {
  mobile: Vital | null;
  desktop: Vital | null;
  lcpMs: Vital | null;
  /** INP from real users, or Total Blocking Time from the lab test when there's no INP yet. */
  responsiveness: (Vital & { metric: "inp" | "tbt" }) | null;
  cls: Vital | null;
}

/** What a finished audit looks like to the page and the API. */
export interface AuditReport {
  id: string;
  /** The address that was typed, normalized. */
  url: string;
  /** Where it ended up after redirects. */
  finalUrl: string;
  domain: string;
  createdAt: string;
  /** "full" runs every check; "meta" only the title, description and social tags. */
  mode: AuditMode;
  scores: AuditScores;
  checks: Check[];
  /** Search and social previews. */
  preview: SocialPreview;
  /** PageSpeed Insights status: still running, done, or not available (no key, error). */
  pagespeed: "pending" | "done" | "unavailable";
  pagespeedNote?: string;
  /** Core Web Vitals and PageSpeed scores, once PageSpeed is done. */
  vitals?: Vitals;
  /** True when this result came from the 24-hour cache. */
  cached?: boolean;
}

export type AuditMode = "full" | "meta";

export interface SocialPreview {
  url: string;
  host: string;
  title: string | null;
  description: string | null;
  ogTitle: string | null;
  ogDescription: string | null;
  ogImage: string | null;
  twitterCard: string | null;
  twitterTitle: string | null;
  twitterDescription: string | null;
  twitterImage: string | null;
  siteName: string | null;
  favicon: string | null;
}
