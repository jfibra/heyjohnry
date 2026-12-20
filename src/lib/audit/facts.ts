/** Everything the checks look at, gathered by run.ts (network) and parse.ts (HTML). */
import type { Certificate, Hop } from "./net.ts";
import type { PageFacts } from "./parse.ts";

export interface RedirectProbe {
  from: string;
  /** Redirects before landing (0 = no redirect). */
  hops: number;
  endsAt: string | null;
  /** True when it lands on the audited page's host over HTTPS. */
  ok: boolean;
  error?: string;
}

export interface StrategyFacts {
  score: number;
  lcpMs: number | null;
  cls: number | null;
  tbtMs: number | null;
  totalBytes: number | null;
  requests: number | null;
  renderBlocking: number | null;
  renderBlockingMs: number | null;
  unsizedImages: number | null;
  targetSizeOk: boolean | null;
  viewportOk: boolean | null;
  zoomOk: boolean | null;
  pageWidth: number | null;
  viewportWidth: number | null;
}

export interface FieldData {
  /** True when the numbers are for the whole site rather than this page. */
  origin: boolean;
  lcpMs: number | null;
  inpMs: number | null;
  cls: number | null;
}

export interface PageSpeedFacts {
  mobile: StrategyFacts | null;
  desktop: StrategyFacts | null;
  field: FieldData | null;
}

export interface AuditFacts {
  url: string;
  finalUrl: string;
  status: number;
  headers: Record<string, string>;
  hops: Hop[];
  serverMs: number | null;
  /** Where serverMs was measured from, e.g. "Sydney, Australia" (null when unknown). */
  measuredFrom?: string | null;
  transferBytes: number;
  htmlBytes: number;
  certificate: Certificate | null;
  page: PageFacts;
  robots: { found: boolean; allowsGooglebot: boolean | null; sitemaps: string[] };
  sitemap: { url: string | null; containsPage: boolean | null; urls: number };
  brokenLinks: { checked: number; broken: { url: string; status: string }[]; unverified: number } | null;
  images: { url: string; contentType: string | null; bytes: number | null }[];
  assets: { url: string; cacheControl: string | null }[];
  httpRedirect: RedirectProbe | null;
  wwwRedirect: RedirectProbe | null;
  webRisk: "safe" | "unsafe" | "unchecked";
  analytics: string[];
  chat: string[];
  pagespeed: PageSpeedFacts | null;
  now: Date;
}
