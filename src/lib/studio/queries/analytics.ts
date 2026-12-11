import "server-only";
import { cache } from "react";
import { after } from "next/server";
import { unstable_rethrow } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { readSetting } from "@/lib/settings/server";
import { reportError } from "@/lib/monitoring/errors";
import { DEFAULT_TZ, rangeQuery, type Bucket, type DateRange } from "@/lib/studio/date-range";
import { safeRatio, toNumber } from "@/lib/studio/format";
import type {
  AnalyticsSettings,
  AnalyticsSummary,
  BreakdownDimension,
  BreakdownRow,
  EventRow,
  JourneyReport,
  LiveReport,
  PageRow,
  RecentActivityItem,
  SessionRow,
  TimeseriesPoint,
  WebVitalRow,
} from "@/lib/studio/types";

/**
 * Server-only loaders for the Dashboard and Analytics screens. Every report
 * goes through the admin-checked studio_* RPCs on the admin's own session
 * client (RLS applies). Widgets load through `settle()` so one failing query
 * renders an inline error instead of crashing the page.
 */

type Client = SupabaseClient;

// ---------------------------------------------------------------------------
// Per-widget loading
// ---------------------------------------------------------------------------
export type Loaded<T> = { ok: true; data: T } | { ok: false; error: string };

export async function settle<T>(label: string, promise: PromiseLike<T>): Promise<Loaded<T>> {
  try {
    return { ok: true, data: await promise };
  } catch (err) {
    unstable_rethrow(err);
    after(() => reportError(err, { route: "studio:analytics", source: "server", extra: { widget: label } }));
    return { ok: false, error: `${label} could not be loaded.` };
  }
}

/** Resolves a Supabase head-count / select builder, throwing on error. */
export async function must<T>(query: PromiseLike<{ data: T | null; error: { message: string } | null; count?: number | null }>, context: string) {
  const { data, error, count } = await query;
  if (error) throw new Error(`${context}: ${error.message}`);
  return { data, count: count ?? 0 };
}

async function rpc<T>(supabase: Client, fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(`${fn}: ${error.message}`);
  return data as T;
}

const iso = (d: Date) => d.toISOString();

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------
function validTimeZone(tz: string | null | undefined): string {
  if (!tz) return DEFAULT_TZ;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return tz;
  } catch {
    return DEFAULT_TZ;
  }
}

export interface AnalyticsContext {
  settings: AnalyticsSettings;
  tz: string;
  liveWindow: number;
}

/** Analytics settings (timezone, live window, tracking on/off), memoised per request. */
export const getAnalyticsContext = cache(async (supabase: Client): Promise<AnalyticsContext> => {
  const settings = await readSetting("analytics", supabase);
  const window = Math.round(toNumber(settings.live_window_minutes));
  return {
    settings,
    tz: validTimeZone(settings.timezone),
    liveWindow: Math.min(Math.max(window || 5, 1), 60),
  };
});

// ---------------------------------------------------------------------------
// Reports (shapes: supabase/migrations/20261211100100_studio_analytics.sql)
// ---------------------------------------------------------------------------
const SUMMARY_KEYS = [
  "sessions",
  "visitors",
  "new_visitors",
  "returning_sessions",
  "engaged_sessions",
  "converted_sessions",
  "avg_session_seconds",
  "avg_engaged_seconds",
  "pages_per_session",
  "pageviews",
  "events",
] as const satisfies readonly (keyof AnalyticsSummary)[];

export async function fetchSummary(supabase: Client, from: Date, to: Date): Promise<AnalyticsSummary> {
  const raw = await rpc<Partial<Record<keyof AnalyticsSummary, unknown>> | null>(supabase, "studio_analytics_summary", { p_from: iso(from), p_to: iso(to) });
  const out = {} as AnalyticsSummary;
  for (const key of SUMMARY_KEYS) out[key] = toNumber((raw?.[key] ?? 0) as number);
  return out;
}

export async function fetchTimeseries(supabase: Client, range: Pick<DateRange, "from" | "to" | "bucket" | "tz">): Promise<TimeseriesPoint[]> {
  const rows = await rpc<TimeseriesPoint[] | null>(supabase, "studio_analytics_timeseries", {
    p_from: iso(range.from),
    p_to: iso(range.to),
    p_bucket: range.bucket,
    p_tz: range.tz,
  });
  return rows ?? [];
}

export async function fetchBreakdown(supabase: Client, from: Date, to: Date, dimension: BreakdownDimension, limit = 10): Promise<BreakdownRow[]> {
  const rows = await rpc<BreakdownRow[] | null>(supabase, "studio_analytics_breakdown", {
    p_from: iso(from),
    p_to: iso(to),
    p_dimension: dimension,
    p_limit: limit,
  });
  return (rows ?? []).map((r) => ({
    key: String(r.key ?? ""),
    sessions: toNumber(r.sessions),
    visitors: toNumber(r.visitors),
    pageviews: toNumber(r.pageviews),
    engaged_sessions: toNumber(r.engaged_sessions),
    conversions: toNumber(r.conversions),
  }));
}

export async function fetchPages(supabase: Client, from: Date, to: Date, limit = 20, contentType: string | null = null): Promise<PageRow[]> {
  const rows = await rpc<PageRow[] | null>(supabase, "studio_analytics_pages", {
    p_from: iso(from),
    p_to: iso(to),
    p_limit: limit,
    p_content_type: contentType,
  });
  return rows ?? [];
}

export async function fetchEvents(supabase: Client, from: Date, to: Date, limit = 50): Promise<EventRow[]> {
  const rows = await rpc<EventRow[] | null>(supabase, "studio_analytics_events", { p_from: iso(from), p_to: iso(to), p_limit: limit });
  return rows ?? [];
}

export interface EventDetailRow {
  key: string;
  count: number;
  visitors: number;
}

export interface EventDetail {
  by_label: EventDetailRow[];
  by_path: EventDetailRow[];
}

export async function fetchEventDetail(supabase: Client, from: Date, to: Date, name: string, limit = 20): Promise<EventDetail> {
  const raw = await rpc<Partial<EventDetail> | null>(supabase, "studio_analytics_event_detail", {
    p_from: iso(from),
    p_to: iso(to),
    p_name: name,
    p_limit: limit,
  });
  return { by_label: raw?.by_label ?? [], by_path: raw?.by_path ?? [] };
}

export async function fetchLive(supabase: Client, minutes: number): Promise<LiveReport> {
  const raw = await rpc<Partial<LiveReport> | null>(supabase, "studio_analytics_live", { p_minutes: minutes });
  return {
    generated_at: raw?.generated_at ?? new Date().toISOString(),
    window_minutes: toNumber(raw?.window_minutes) || minutes,
    active_sessions: toNumber(raw?.active_sessions),
    active_visitors: toNumber(raw?.active_visitors),
    sessions: raw?.sessions ?? [],
    pages: raw?.pages ?? [],
    last_30_minutes: raw?.last_30_minutes ?? [],
  };
}

export async function fetchSessions(
  supabase: Client,
  from: Date,
  to: Date,
  opts: { limit: number; offset: number; convertedOnly: boolean }
): Promise<{ total: number; rows: SessionRow[] }> {
  const raw = await rpc<{ total?: number; rows?: SessionRow[] } | null>(supabase, "studio_analytics_sessions", {
    p_from: iso(from),
    p_to: iso(to),
    p_limit: opts.limit,
    p_offset: opts.offset,
    p_converted_only: opts.convertedOnly,
  });
  return { total: toNumber(raw?.total), rows: raw?.rows ?? [] };
}

/** Null when the session does not exist (or was purged by retention). */
export async function fetchJourney(supabase: Client, sessionId: string): Promise<JourneyReport | null> {
  const raw = await rpc<JourneyReport | null>(supabase, "studio_analytics_journey", { p_session_id: sessionId });
  if (!raw || !raw.session) return null;
  return { ...raw, timeline: raw.timeline ?? [], other_sessions: raw.other_sessions ?? [] };
}

export async function fetchRecent(supabase: Client, limit = 15): Promise<RecentActivityItem[]> {
  const rows = await rpc<RecentActivityItem[] | null>(supabase, "studio_analytics_recent", { p_limit: limit });
  return rows ?? [];
}

export async function fetchWebVitals(supabase: Client, from: Date, to: Date): Promise<WebVitalRow[]> {
  const rows = await rpc<WebVitalRow[] | null>(supabase, "studio_web_vitals", { p_from: iso(from), p_to: iso(to) });
  return (rows ?? []).map((r) => ({
    metric: String(r.metric),
    samples: toNumber(r.samples),
    p75: toNumber(r.p75),
    good: toNumber(r.good),
    needs_improvement: toNumber(r.needs_improvement),
    poor: toNumber(r.poor),
  }));
}

// ---------------------------------------------------------------------------
// Derived metrics
// ---------------------------------------------------------------------------
export function engagementRate(s: { engaged_sessions: number; sessions: number }): number | null {
  return safeRatio(s.engaged_sessions, s.sessions);
}

export function bounceRate(s: { engaged_sessions: number; sessions: number }): number | null {
  const rate = engagementRate(s);
  return rate === null ? null : 1 - rate;
}

export function conversionRate(s: { converted_sessions: number; sessions: number }): number | null {
  return safeRatio(s.converted_sessions, s.sessions);
}

// ---------------------------------------------------------------------------
// Chart data
// ---------------------------------------------------------------------------
const utcFormat = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { ...opts, timeZone: "UTC" });
const FMT = {
  hour: utcFormat({ hour: "numeric" }),
  hourLong: utcFormat({ month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }),
  day: utcFormat({ month: "short", day: "numeric" }),
  dayLong: utcFormat({ weekday: "short", month: "short", day: "numeric", year: "numeric" }),
  month: utcFormat({ month: "short", year: "numeric" }),
  monthLong: utcFormat({ month: "long", year: "numeric" }),
};

/** Labels for a timeseries bucket (local wall-clock time without zone, e.g. 2026-12-11T00:00:00). */
export function bucketLabels(bucket: string, kind: Bucket): { label: string; tooltipLabel: string } {
  const d = new Date(`${bucket.slice(0, 19)}Z`);
  if (Number.isNaN(d.getTime())) return { label: bucket, tooltipLabel: bucket };
  switch (kind) {
    case "hour":
      // Midnight ticks carry the date so two-day ranges stay unambiguous.
      return { label: d.getUTCHours() === 0 ? FMT.day.format(d) : FMT.hour.format(d), tooltipLabel: FMT.hourLong.format(d) };
    case "week":
      return { label: FMT.day.format(d), tooltipLabel: `Week of ${FMT.dayLong.format(d)}` };
    case "month":
      return { label: FMT.month.format(d), tooltipLabel: FMT.monthLong.format(d) };
    default:
      return { label: FMT.day.format(d), tooltipLabel: FMT.dayLong.format(d) };
  }
}

/** Rows for TrendChart from timeseries points, keeping only the requested metrics. */
export function timeseriesChartData<K extends keyof Omit<TimeseriesPoint, "bucket">>(points: TimeseriesPoint[], bucket: Bucket, keys: readonly K[]) {
  return points.map((p) => {
    const row: { label: string; tooltipLabel: string } & Record<string, number | string> = { ...bucketLabels(p.bucket, bucket) };
    for (const key of keys) row[key] = toNumber(p[key]);
    return row;
  });
}

/** The range part of a query string, omitted for the 30-day default. */
export function rangeParam(range: Pick<DateRange, "key" | "fromDate" | "toDate">, defaultKey = "30d"): string {
  return range.key === defaultKey ? "" : rangeQuery(range);
}

/** Builds an href that keeps the selected date range plus extra params. */
export function hrefWithRange(path: string, range: Pick<DateRange, "key" | "fromDate" | "toDate"> | null, extra: Record<string, string | number | null | undefined> = {}): string {
  const params = new URLSearchParams(range ? rangeParam(range) : "");
  for (const [key, value] of Object.entries(extra)) {
    if (value !== null && value !== undefined && value !== "") params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}
