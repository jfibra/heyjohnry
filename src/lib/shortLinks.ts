import "server-only";
import { randomInt, timingSafeEqual } from "node:crypto";
import { getSupabaseAdmin, hasSupabaseAdmin } from "@/lib/supabase/admin";
import type { RiskStatus } from "@/lib/shortlinks/web-risk";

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
const memoryAllowed = () => process.env.VERCEL_ENV !== "production";

const isLive = (link: ShortLink) =>
  link.active !== false && (!link.expires_at || new Date(link.expires_at).getTime() > Date.now());

const STATS_ALPHABET = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
function newStatsKey(): string {
  let key = "";
  for (let i = 0; i < 24; i++) key += STATS_ALPHABET[randomInt(STATS_ALPHABET.length)];
  return key;
}

/** The row for a slug, live or not (server-side, service role). */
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
}): Promise<ShortLink> {
  const slug = input.slug.toLowerCase().trim();
  const now = new Date().toISOString();
  const statsKey = newStatsKey();
  const base = { slug, destination_url: input.destinationUrl };
  const safety = {
    risk_status: input.riskStatus,
    last_checked_at: input.riskStatus === "unchecked" ? null : now,
    stats_key: statsKey,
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

/**
 * Increment a short link's click count.
 */
export async function incrementShortLinkClick(slug: string): Promise<void> {
  const normalizedSlug = slug.toLowerCase().trim();

  const existing = memoryLinks.get(normalizedSlug);
  if (existing) {
    existing.click_count += 1;
    return;
  }

  if (!hasSupabaseAdmin()) return;
  try {
    await getSupabaseAdmin().rpc("increment_short_link_click", { link_slug: normalizedSlug });
  } catch {
    // Click counting is best-effort; never block the redirect.
  }
}
