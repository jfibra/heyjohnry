import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdmin, hasSupabaseAdmin } from "@/lib/supabase/admin";
import { SUPABASE_URL, isSupabaseConfigured } from "@/lib/supabase/env";
import { withDefaults } from "@/lib/content/defaults";
import { isMailConfigured } from "@/lib/mail";
import { ActionError } from "@/lib/studio/action";
import type { Bucket } from "@/lib/studio/date-range";
import type { AdminProfile, SettingsKey, SettingsMap, WebsiteCheck } from "@/lib/studio/types";
import { STUDIO_MEDIA_BUCKET } from "@/lib/studio/storage";

/**
 * Server-only loaders and helpers for the Developer and System screens
 * (integrations, health, settings, administrators). Environment variables
 * are only ever reported as configured / missing — values never leave the
 * server, except non-secret host names.
 */

// ---------------------------------------------------------------------------
// Settings documents
// ---------------------------------------------------------------------------

/** Documents the public website reads (site_settings.is_public). */
export const PUBLIC_SETTING_KEYS: Record<SettingsKey, boolean> = {
  profile: true,
  business: true,
  homepage: true,
  about: true,
  analytics: true,
  notifications: false,
  monitoring: false,
  integrations: false,
};

/**
 * Merge-saves part of a settings document under the admin's own session
 * (RLS: admins only). Missing keys fall back to defaults, so the stored
 * document is always complete.
 */
export async function saveSettingPatch<K extends SettingsKey>(
  supabase: SupabaseClient,
  userId: string,
  key: K,
  patch: Partial<SettingsMap[K]>
): Promise<SettingsMap[K]> {
  const { data: row, error: readError } = await supabase.from("site_settings").select("value").eq("key", key).maybeSingle<{ value: unknown }>();
  if (readError) throw new Error(`Database error while reading ${key} settings: ${readError.message}`);
  const value = { ...withDefaults(key, row?.value), ...patch } as SettingsMap[K];

  const { error } = row
    ? await supabase.from("site_settings").update({ value, updated_by: userId }).eq("key", key)
    : await supabase.from("site_settings").insert({ key, value, is_public: PUBLIC_SETTING_KEYS[key], updated_by: userId });
  if (error) {
    if (error.code === "42501") throw new ActionError("You are not allowed to change these settings.");
    throw new Error(`Database error while saving ${key} settings: ${error.message}`);
  }
  return value;
}

// ---------------------------------------------------------------------------
// Paged reads (PostgREST returns at most ~1000 rows per request)
// ---------------------------------------------------------------------------
export async function fetchAllRows<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
  options: { pageSize?: number; cap?: number; context?: string } = {}
): Promise<{ rows: T[]; truncated: boolean }> {
  const pageSize = options.pageSize ?? 1000;
  const cap = options.cap ?? 20000;
  const rows: T[] = [];
  for (let from = 0; from < cap; from += pageSize) {
    const { data, error } = await page(from, Math.min(from + pageSize, cap) - 1);
    if (error) throw new Error(`${options.context ?? "query"}: ${error.message}`);
    const batch = data ?? [];
    rows.push(...batch);
    if (batch.length < pageSize) return { rows, truncated: false };
  }
  return { rows, truncated: true };
}

// ---------------------------------------------------------------------------
// Administrators
// ---------------------------------------------------------------------------
export async function listAdministrators(supabase: SupabaseClient): Promise<AdminProfile[]> {
  const { data, error } = await supabase
    .from("admin_profiles")
    .select("*")
    .order("is_active", { ascending: false })
    .order("role", { ascending: false })
    .order("created_at", { ascending: true })
    .returns<AdminProfile[]>();
  if (error) throw new Error(`Administrators could not be loaded: ${error.message}`);
  return data ?? [];
}

// ---------------------------------------------------------------------------
// Environment / integration status (booleans and host names only)
// ---------------------------------------------------------------------------
function hostOf(value: string | undefined | null): string | null {
  if (!value) return null;
  try {
    return new URL(value).host;
  } catch {
    return null;
  }
}

export interface EnvStatus {
  supabaseConfigured: boolean;
  supabaseHost: string | null;
  serviceRoleConfigured: boolean;
  cronSecretConfigured: boolean;
  smtpConfigured: boolean;
  smtpHost: string;
  smtpPort: string;
  siteUrl: string | null;
  myDailyKit: { host: string | null; customUrl: boolean; siteId: boolean; apiKey: boolean; webhookSecret: boolean };
  vercelEnv: string | null;
}

export function envStatus(): EnvStatus {
  const env = process.env;
  return {
    supabaseConfigured: isSupabaseConfigured(),
    supabaseHost: hostOf(SUPABASE_URL),
    serviceRoleConfigured: hasSupabaseAdmin(),
    cronSecretConfigured: Boolean(env.CRON_SECRET),
    smtpConfigured: isMailConfigured(),
    smtpHost: (env.SMTP_HOST || "smtp.hostinger.com").replace(/[^a-z0-9.-]/gi, "").slice(0, 120),
    smtpPort: String(parseInt(env.SMTP_PORT || "465", 10) || 465),
    siteUrl: hostOf(env.NEXT_PUBLIC_SITE_URL || env.SITE_URL),
    myDailyKit: {
      host: hostOf(env.MYDAILYKIT_URL) ?? "mydailykit.vercel.app",
      customUrl: Boolean(env.MYDAILYKIT_URL),
      siteId: Boolean(env.MYDAILYKIT_SITE_ID),
      apiKey: Boolean(env.MYDAILYKIT_API_KEY),
      webhookSecret: Boolean(env.MYDAILYKIT_WEBHOOK_SECRET),
    },
    vercelEnv: env.VERCEL_ENV ?? null,
  };
}

/** Database round trip through studio_health_ping (admin session). */
export async function pingDatabase(supabase: SupabaseClient): Promise<{ ok: boolean; ms: number | null; error: string | null }> {
  const start = performance.now();
  try {
    const { error } = await supabase.rpc("studio_health_ping");
    const ms = Math.round(performance.now() - start);
    return error ? { ok: false, ms, error: error.code || "rpc error" } : { ok: true, ms, error: null };
  } catch {
    return { ok: false, ms: null, error: "unreachable" };
  }
}

/**
 * Bucket metadata lives in storage.buckets, which admins cannot read under
 * RLS; the service role is used for this read-only lookup and only the
 * public / size-limit flags are returned.
 */
export async function storageBucketStatus(bucket = STUDIO_MEDIA_BUCKET): Promise<{ state: "ok" | "missing" | "unknown"; isPublic: boolean | null; limitMb: number | null }> {
  if (!hasSupabaseAdmin()) return { state: "unknown", isPublic: null, limitMb: null };
  try {
    const { data, error } = await getSupabaseAdmin().storage.getBucket(bucket);
    if (error || !data) return { state: "missing", isPublic: null, limitMb: null };
    return {
      state: "ok",
      isPublic: data.public,
      limitMb: typeof data.file_size_limit === "number" ? Math.round((data.file_size_limit / 1024 / 1024) * 10) / 10 : null,
    };
  } catch {
    return { state: "unknown", isPublic: null, limitMb: null };
  }
}

/** Most recent visitor activity recorded by first-party analytics. */
export async function lastAnalyticsActivity(supabase: SupabaseClient): Promise<string | null> {
  const { data } = await supabase
    .from("analytics_sessions")
    .select("last_activity_at")
    .order("last_activity_at", { ascending: false })
    .limit(1)
    .maybeSingle<{ last_activity_at: string }>();
  return data?.last_activity_at ?? null;
}

// ---------------------------------------------------------------------------
// Monitoring
// ---------------------------------------------------------------------------
export const CHECK_TYPES = ["uptime", "database", "api", "links"] as const satisfies readonly WebsiteCheck["check_type"][];

export async function latestChecks(supabase: SupabaseClient): Promise<Partial<Record<WebsiteCheck["check_type"], WebsiteCheck>>> {
  const results = await Promise.all(
    CHECK_TYPES.map((type) =>
      supabase
        .from("website_checks")
        .select("*")
        .eq("check_type", type)
        .order("checked_at", { ascending: false })
        .limit(1)
        .maybeSingle<WebsiteCheck>()
    )
  );
  const out: Partial<Record<WebsiteCheck["check_type"], WebsiteCheck>> = {};
  results.forEach(({ data, error }, i) => {
    if (error) throw new Error(`Health checks could not be loaded: ${error.message}`);
    if (data) out[CHECK_TYPES[i]!] = data;
  });
  return out;
}

/** Last check recorded by a scheduled run (details.trigger = "cron"). */
export async function lastScheduledCheck(supabase: SupabaseClient): Promise<string | null> {
  const { data } = await supabase
    .from("website_checks")
    .select("checked_at")
    .eq("details->>trigger", "cron")
    .order("checked_at", { ascending: false })
    .limit(1)
    .maybeSingle<{ checked_at: string }>();
  return data?.checked_at ?? null;
}

// ---------------------------------------------------------------------------
// Time buckets for charts built from raw rows (business timezone)
// ---------------------------------------------------------------------------
const partsFormatters = new Map<string, Intl.DateTimeFormat>();

function localParts(date: Date, tz: string) {
  let fmt = partsFormatters.get(tz);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit" });
    partsFormatters.set(tz, fmt);
  }
  const p = Object.fromEntries(fmt.formatToParts(date).map((x) => [x.type, x.value]));
  return { ymd: `${p.year}-${p.month}-${p.day}`, hour: p.hour === "24" ? "00" : p.hour! };
}

/** Bucket key for a timestamp: YYYY-MM-DDTHH | YYYY-MM-DD | Monday YYYY-MM-DD | YYYY-MM. */
export function bucketKey(value: Date | string, bucket: Bucket, tz: string): string {
  const { ymd, hour } = localParts(typeof value === "string" ? new Date(value) : value, tz);
  if (bucket === "hour") return `${ymd}T${hour}`;
  if (bucket === "month") return ymd.slice(0, 7);
  if (bucket === "week") {
    const [y, m, d] = ymd.split("-").map(Number);
    const date = new Date(Date.UTC(y!, m! - 1, d!));
    date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
    return date.toISOString().slice(0, 10);
  }
  return ymd;
}

const labelFmt = {
  day: new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", day: "numeric" }),
  month: new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", year: "numeric" }),
  full: new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" }),
};

export function bucketLabel(key: string, bucket: Bucket): { label: string; tooltipLabel: string } {
  if (bucket === "hour") {
    const [ymd, hh] = key.split("T");
    const d = new Date(`${ymd}T12:00:00Z`);
    return { label: `${hh}:00`, tooltipLabel: `${labelFmt.full.format(d)}, ${hh}:00` };
  }
  if (bucket === "month") {
    const d = new Date(`${key}-15T12:00:00Z`);
    return { label: labelFmt.month.format(d), tooltipLabel: labelFmt.month.format(d) };
  }
  const d = new Date(`${key}T12:00:00Z`);
  return bucket === "week"
    ? { label: labelFmt.day.format(d), tooltipLabel: `Week of ${labelFmt.full.format(d)}` }
    : { label: labelFmt.day.format(d), tooltipLabel: labelFmt.full.format(d) };
}

/** Every bucket key between from (inclusive) and to (exclusive), in order. */
export function bucketKeys(from: Date, to: Date, bucket: Bucket, tz: string): string[] {
  const step = bucket === "hour" ? 3600_000 : 6 * 3600_000;
  const keys: string[] = [];
  const seen = new Set<string>();
  for (let t = from.getTime(); t < to.getTime() && keys.length < 2000; t += step) {
    const key = bucketKey(new Date(t), bucket, tz);
    if (!seen.has(key)) {
      seen.add(key);
      keys.push(key);
    }
  }
  const last = bucketKey(new Date(Math.max(from.getTime(), to.getTime() - 1)), bucket, tz);
  if (!seen.has(last)) keys.push(last);
  return keys;
}

export interface UptimeWindow {
  label: string;
  total: number;
  down: number;
  degraded: number;
  /** Share of checks that responded (degraded counts as up); null without checks. */
  ratio: number | null;
}

/** Uptime over the last 24 hours, 7 days and 30 days from recorded uptime checks. */
export async function uptimeWindows(supabase: SupabaseClient, now = Date.now()): Promise<UptimeWindow[]> {
  const DAY = 86_400_000;
  const { rows } = await fetchAllRows<{ status: WebsiteCheck["status"]; checked_at: string }>(
    (from, to) =>
      supabase
        .from("website_checks")
        .select("status, checked_at")
        .eq("check_type", "uptime")
        .gte("checked_at", new Date(now - 30 * DAY).toISOString())
        .order("checked_at", { ascending: false })
        .range(from, to),
    { context: "uptime history" }
  );
  return [
    { label: "Last 24 hours", ms: DAY },
    { label: "Last 7 days", ms: 7 * DAY },
    { label: "Last 30 days", ms: 30 * DAY },
  ].map(({ label, ms }) => {
    const inWindow = rows.filter((r) => new Date(r.checked_at).getTime() >= now - ms);
    const down = inWindow.filter((r) => r.status === "down").length;
    const degraded = inWindow.filter((r) => r.status === "degraded").length;
    return { label, total: inWindow.length, down, degraded, ratio: inWindow.length ? (inWindow.length - down) / inWindow.length : null };
  });
}
