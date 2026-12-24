import "server-only";
import { randomInt, timingSafeEqual } from "node:crypto";
import { getSupabaseAdmin, hasSupabaseAdmin } from "@/lib/supabase/admin";
import type { RiskStatus } from "@/lib/shortlinks/web-risk";
import { buildStats, summarizeRows, windowStart, type ClickInfo, type ClickRow, type ClickSummary, type LinkStats } from "@/lib/shortlinks/clicks";
import { REPORT_THRESHOLD, type ReportReason } from "@/config/link-shortener";

export interface ShortLink {
  id: string;
  slug: string;
  destination_url: string;
  click_count: number;
  active: boolean;
  created_at: string;
  expires_at?: string | null;
  /** Columns added by 20261220090000_short_links_safety.sql; absent before it runs. */
  risk_status?: RiskStatus | null;
  last_checked_at?: string | null;
  stats_key?: string | null;
  report_count?: number | null;
  deactivated_reason?: string | null;
  creator_lead_id?: string | null;
  creator_email?: string | null;
  source?: "link" | "qr" | "bulk" | null;
}

/** The slug is already used by another link (including deactivated ones). */
export class SlugTakenError extends Error {}
/** The link couldn't be saved; nothing was created. */
export class SaveFailedError extends Error {}

// Local development only: lets the tool work without a database. In
// production a link that can't be saved is an error, never a link that only
// lives in one server's memory and later stops working.
// Kept on globalThis because Next.js loads API routes and pages as separate
// bundles; a module-level Map would not be shared between them.
const memoryLinks: Map<string, ShortLink> = ((globalThis as { __heyjohnryShortLinks?: Map<string, ShortLink> })
  .__heyjohnryShortLinks ??= new Map());
const memoryClicks: (ClickRow & { link_id: string })[] = ((globalThis as { __heyjohnryLinkClicks?: (ClickRow & { link_id: string })[] })
  .__heyjohnryLinkClicks ??= []);
const memoryAllowed = () => process.env.VERCEL_ENV !== "production";
const isMemory = (link: ShortLink) => link.id.startsWith("memory-");

const isLive = (link: ShortLink) =>
  link.active !== false && (!link.expires_at || new Date(link.expires_at).getTime() > Date.now());

const STATS_ALPHABET = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
function newStatsKey(): string {
  let key = "";
  for (let i = 0; i < 24; i++) key += STATS_ALPHABET[randomInt(STATS_ALPHABET.length)];
  return key;
}

/** The row for a slug, live or not (server-side, service role). */
export async function findShortLink(slug: string): Promise<ShortLink | null> {
  return findBySlug(slug);
}

async function findBySlug(slug: string): Promise<ShortLink | null> {
  const normalized = slug.toLowerCase().trim();
  if (hasSupabaseAdmin()) {
    try {
      const { data, error } = await getSupabaseAdmin()
        .from("short_links")
        .select("*")
        .eq("slug", normalized)
        .maybeSingle();
      if (!error) return (data as ShortLink | null) ?? memoryLinks.get(normalized) ?? null;
      console.warn("Short link lookup failed:", error.message);
    } catch (err) {
      console.warn("Short link lookup failed:", err);
    }
  }
  return memoryLinks.get(normalized) ?? null;
}

/** An active, unexpired short link, or null. */
export async function getShortLinkBySlug(slug: string): Promise<ShortLink | null> {
  const link = await findBySlug(slug);
  return link && isLive(link) ? link : null;
}

/** True if any link (even a deactivated one) already uses this slug. */
export async function slugExists(slug: string): Promise<boolean> {
  return (await findBySlug(slug)) !== null;
}

/** The link, if `key` is its private stats key. */
export async function getShortLinkForStats(slug: string, key: string): Promise<ShortLink | null> {
  const link = await findBySlug(slug);
  if (!link?.stats_key || key.length !== link.stats_key.length) return null;
  return timingSafeEqual(Buffer.from(key), Buffer.from(link.stats_key)) ? link : null;
}

/**
 * Saves a link whose destination has already passed every check. Returns
 * the row and its private stats key (null until the safety migration has
 * added the column). Throws SlugTakenError or SaveFailedError.
 */
export async function createShortLink(input: {
  slug: string;
  destinationUrl: string;
  riskStatus: RiskStatus;
  creatorLeadId?: string | null;
  creatorEmail?: string | null;
  source?: "link" | "qr" | "bulk";
}): Promise<ShortLink> {
  const slug = input.slug.toLowerCase().trim();
  const now = new Date().toISOString();
  const statsKey = newStatsKey();
  const base = { slug, destination_url: input.destinationUrl };
  const safety = {
    risk_status: input.riskStatus,
    last_checked_at: input.riskStatus === "unchecked" ? null : now,
    stats_key: statsKey,
    ...(input.creatorLeadId ? { creator_lead_id: input.creatorLeadId } : {}),
    ...(input.creatorEmail ? { creator_email: input.creatorEmail } : {}),
    source: input.source ?? "link",
  };

  if (hasSupabaseAdmin()) {
    try {
      const admin = getSupabaseAdmin();
      let { data, error } = await admin.from("short_links").insert({ ...base, ...safety }).select("*").single();
      // Before the migration runs the new columns don't exist yet: save the link without them.
      if (error && (error.code === "PGRST204" || error.code === "42703")) {
        ({ data, error } = await admin.from("short_links").insert(base).select("*").single());
      }
      if (!error && data) return data as ShortLink;
      if (error?.code === "23505") throw new SlugTakenError(slug);
      console.warn("Short link insert failed:", error?.message);
    } catch (err) {
      if (err instanceof SlugTakenError) throw err;
      console.warn("Short link insert failed:", err);
    }
  }

  if (!memoryAllowed()) throw new SaveFailedError("The short link couldn't be saved.");
  if (memoryLinks.has(slug)) throw new SlugTakenError(slug);
  const link: ShortLink = {
    id: `memory-${slug}`,
    ...base,
    ...safety,
    click_count: 0,
    active: true,
    created_at: now,
    expires_at: null,
    report_count: 0,
  };
  memoryLinks.set(slug, link);
  return link;
}

/** Error codes for a database function that doesn't exist yet (migration not applied). */
const MISSING_FUNCTION = new Set(["PGRST202", "42883"]);

/**
 * Counts a click and keeps its details (date, link or QR, referring site,
 * country, device type). Best-effort: it never delays or blocks a visit.
 */
export async function recordShortLinkClick(link: ShortLink, info: ClickInfo): Promise<void> {
  if (isMemory(link)) {
    link.click_count += 1;
    memoryClicks.push({
      link_id: link.id,
      clicked_at: new Date().toISOString(),
      source: info.source,
      country: info.country,
      device_type: info.deviceType,
      referrer_host: info.referrerHost,
    });
    return;
  }
  if (!hasSupabaseAdmin()) return;
  try {
    const admin = getSupabaseAdmin();
    const { error } = await admin.rpc("record_short_link_click", {
      p_link_id: link.id,
      p_source: info.source,
      p_referrer_host: info.referrerHost,
      p_country: info.country,
      p_device_type: info.deviceType,
    });
    if (error && MISSING_FUNCTION.has(error.code)) {
      // Before 20261220120000_short_link_clicks_reports.sql: just count it.
      await admin.rpc("increment_short_link_click", { link_slug: link.slug });
    } else if (error) {
      console.warn("Short link click not recorded:", error.message);
    }
  } catch (err) {
    console.warn("Short link click not recorded:", err);
  }
}

const UNSAFE_REASON = "flagged unsafe by Google Web Risk";

/**
 * Saves a click-time Web Risk result. "unsafe" also turns the link off and
 * tells the site's admins in Studio.
 */
export async function saveRiskCheck(link: ShortLink, status: "safe" | "unsafe"): Promise<void> {
  const now = new Date().toISOString();
  const changes =
    status === "safe"
      ? { risk_status: "safe" as const, last_checked_at: now }
      : { risk_status: "unsafe" as const, last_checked_at: now, active: false, deactivated_reason: UNSAFE_REASON };
  if (isMemory(link)) {
    Object.assign(link, changes);
    return;
  }
  if (!hasSupabaseAdmin()) return;
  try {
    const admin = getSupabaseAdmin();
    const { error } = await admin.from("short_links").update(changes).eq("id", link.id);
    if (error) {
      console.warn("Short link check not saved:", error.message);
      return;
    }
    if (status === "unsafe") {
      let host = link.destination_url;
      try {
        host = new URL(link.destination_url).hostname;
      } catch {
        // keep the raw value
      }
      await admin.rpc("notify_admins", {
        p_type: "short_link_flagged",
        p_title: `Short link /s/${link.slug} turned off: flagged unsafe`,
        p_body: `Google Web Risk lists ${host} as dangerous, so visitors now see a warning instead of being sent there.`,
        p_severity: "warning",
        p_entity_type: "short_link",
        p_entity_id: link.id,
        p_dedupe_key: `short_link_unsafe:${link.id}`,
      });
    }
  } catch (err) {
    console.warn("Short link check not saved:", err);
  }
}

/**
 * Stores a visitor's report. The REPORT_THRESHOLD-th report turns the link
 * off until it's reviewed, and tells the site's admins in Studio. Throws
 * SaveFailedError if the report couldn't be stored.
 */
export async function reportShortLink(link: ShortLink, reason: ReportReason): Promise<{ deactivated: boolean }> {
  if (isMemory(link)) {
    link.report_count = (link.report_count ?? 0) + 1;
    const deactivated = link.active && link.report_count >= REPORT_THRESHOLD;
    if (deactivated) {
      link.active = false;
      link.deactivated_reason = `reported ${link.report_count} times, pending review`;
    }
    return { deactivated };
  }
  if (!hasSupabaseAdmin()) throw new SaveFailedError("Reports can't be saved right now.");
  const { data, error } = await getSupabaseAdmin().rpc("record_short_link_report", {
    p_link_id: link.id,
    p_reason: reason,
    p_threshold: REPORT_THRESHOLD,
  });
  if (error) {
    console.warn("Short link report not saved:", error.message);
    throw new SaveFailedError("Reports can't be saved right now.");
  }
  return { deactivated: Boolean((data as { deactivated?: boolean } | null)?.deactivated) };
}

const EMPTY_SUMMARY: ClickSummary = { days: [], sources: [], countries: [], devices: [], referrers: [] };

/** Clicks per day for the last `days` days (UTC), link vs QR, countries, devices and referring sites. */
export async function getShortLinkStats(link: ShortLink, days: number, now = new Date()): Promise<LinkStats> {
  if (isMemory(link)) {
    return buildStats(summarizeRows(memoryClicks.filter((c) => c.link_id === link.id), now, days), now, days);
  }
  let summary = EMPTY_SUMMARY;
  if (hasSupabaseAdmin()) {
    try {
      const { data, error } = await getSupabaseAdmin().rpc("short_link_click_summary", {
        p_link_id: link.id,
        p_since: windowStart(now, days).toISOString(),
      });
      if (error) console.warn("Short link stats unavailable:", error.message);
      else if (data) summary = { ...EMPTY_SUMMARY, ...(data as Partial<ClickSummary>) };
    } catch (err) {
      console.warn("Short link stats unavailable:", err);
    }
  }
  return buildStats(summary, now, days);
}
