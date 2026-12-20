/**
 * What is recorded about a short link click, and the summary shown on a
 * link's private stats page. Pure functions (no server imports) so tests
 * can load them.
 *
 * Nothing here keeps an IP address or a user agent: the user agent is read
 * only to tell a phone from a computer and to skip bots and link previews.
 */

export type ClickSource = "link" | "qr";
export type DeviceType = "mobile" | "tablet" | "desktop" | "other";

export interface ClickInfo {
  source: ClickSource;
  referrerHost: string | null;
  country: string | null;
  deviceType: DeviceType;
}

/** ?src=qr marks a scan of a QR code made for the link; anything else is a plain link click. */
export function clickSource(params: URLSearchParams): ClickSource {
  return params.get("src")?.toLowerCase() === "qr" ? "qr" : "link";
}

// Crawlers, link-preview fetchers (chat apps, social networks), page-speed
// tools and HTTP libraries: they fetch the page but nobody is clicking.
// Exact bot names only: real people's in-app browsers carry words like
// "LinkedInApp", "Pinterest for iOS" or "DuckDuckGo/5" and must still count.
// "bot" only when followed by / - _ ; ) or the end, so phone models such as
// "CUBOT X30" aren't caught.
const BOT_UA =
  /bot[/\-_;)]|bot$|telegrambot|google-inspectiontool|googleother|mediapartners-google|crawler|spider|slurp|facebookexternalhit|facebookcatalog|meta-externalagent|embedly|quora link preview|outbrain|vkshare|w3c_validator|whatsapp\/|skypeuripreview|slack-imgproxy|bingpreview|headlesschrome|chrome-lighthouse|gtmetrix|curl\/|wget\/|python-requests|python-urllib|aiohttp|go-http-client|node-fetch|undici|axios\/|okhttp|java\/|libwww|httpclient|scrapy|postmanruntime|insomnia|^node$/i;

/** True for requests that shouldn't count as a click. */
export function isAutomated(userAgent: string | null, headers?: Headers): boolean {
  const ua = (userAgent ?? "").trim();
  if (!ua || BOT_UA.test(ua)) return true;
  if (!headers) return false;
  // Speculative loads (Chrome prerender/prefetch, Firefox, Safari).
  const purpose = `${headers.get("sec-purpose") ?? ""} ${headers.get("purpose") ?? ""} ${headers.get("x-purpose") ?? ""} ${headers.get("x-moz") ?? ""}`;
  return /prefetch|prerender|preview/i.test(purpose);
}

export function deviceType(userAgent: string | null): DeviceType {
  const ua = userAgent ?? "";
  if (/iPad|Tablet|PlayBook|Silk|Kindle|Android(?!.*Mobile)/i.test(ua)) return "tablet";
  if (/Mobi|iPhone|iPod|Android|Windows Phone|IEMobile|Opera Mini|BlackBerry/i.test(ua)) return "mobile";
  if (/Windows NT|Macintosh|Mac OS X|X11|Linux x86_64|CrOS/i.test(ua)) return "desktop";
  return "other";
}

/** The referring website's host name (no path or query), or null. */
export function referrerHost(referer: string | null): string | null {
  if (!referer) return null;
  try {
    const url = new URL(referer);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    return host && host.length <= 255 ? host : null;
  } catch {
    return null;
  }
}

/** Two-letter country code from the hosting network (Vercel), or null. */
export function countryCode(headers: Headers): string | null {
  const value = headers.get("x-vercel-ip-country")?.trim().toUpperCase() ?? "";
  return /^[A-Z]{2}$/.test(value) && value !== "XX" ? value : null;
}

export function clickInfo(request: { headers: Headers; url: string }): ClickInfo {
  const ua = request.headers.get("user-agent");
  return {
    source: clickSource(new URL(request.url).searchParams),
    referrerHost: referrerHost(request.headers.get("referer")),
    country: countryCode(request.headers),
    deviceType: deviceType(ua),
  };
}

// ---------------------------------------------------------------------------
// Stats
// ---------------------------------------------------------------------------

/** Grouped counts, as the database returns them (short_link_click_summary). */
export interface ClickSummary {
  days: { day: string; n: number }[];
  sources: { source: string; n: number }[];
  countries: { country: string | null; n: number }[];
  devices: { device_type: string; n: number }[];
  referrers: { referrer_host: string | null; n: number }[];
}

export interface ClickRow {
  clicked_at: string;
  source: string;
  country: string | null;
  device_type: string;
  referrer_host: string | null;
}

/** Midnight UTC at the start of the window that ends today (UTC) and covers `days` days. */
export function windowStart(now: Date, days: number): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - (days - 1)));
}

function count<T extends string | null>(values: T[]): { key: T; n: number }[] {
  const map = new Map<T, number>();
  for (const v of values) map.set(v, (map.get(v) ?? 0) + 1);
  return [...map].map(([key, n]) => ({ key, n })).sort((a, b) => b.n - a.n);
}

/** Groups raw click rows the way the database function does (used for local, in-memory links). */
export function summarizeRows(rows: ClickRow[], now: Date, days: number): ClickSummary {
  const since = windowStart(now, days).getTime();
  const recent = rows.filter((r) => new Date(r.clicked_at).getTime() >= since);
  return {
    days: count(recent.map((r) => r.clicked_at.slice(0, 10))).map(({ key, n }) => ({ day: key, n })),
    sources: count(recent.map((r) => r.source)).map(({ key, n }) => ({ source: key, n })),
    countries: count(recent.map((r) => r.country)).slice(0, 10).map(({ key, n }) => ({ country: key, n })),
    devices: count(recent.map((r) => r.device_type)).map(({ key, n }) => ({ device_type: key, n })),
    referrers: count(recent.map((r) => r.referrer_host)).slice(0, 10).map(({ key, n }) => ({ referrer_host: key, n })),
  };
}

export interface Ranked {
  label: string;
  n: number;
}

export interface LinkStats {
  /** Every day in the window, oldest first, including days with no clicks. */
  perDay: { day: string; n: number }[];
  total: number;
  link: number;
  qr: number;
  countries: Ranked[];
  devices: Ranked[];
  referrers: Ranked[];
}

const DEVICE_LABELS: Record<string, string> = { mobile: "Phone", tablet: "Tablet", desktop: "Computer", other: "Other" };

function countryName(code: string | null): string {
  if (!code) return "Unknown";
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/**
 * Top `limit` entries, with everything else (including entries beyond the
 * ten the database returns) folded into one "Other" row.
 */
function topWithOther(rows: Ranked[], limit: number, total: number): Ranked[] {
  const top = rows.slice(0, limit);
  const rest = total - top.reduce((s, r) => s + r.n, 0);
  return rest > 0 ? [...top, { label: "Other", n: rest }] : top;
}

export function buildStats(summary: ClickSummary, now: Date, days: number): LinkStats {
  const byDay = new Map(summary.days.map((d) => [d.day, d.n]));
  const start = windowStart(now, days);
  const perDay = Array.from({ length: days }, (_, i) => {
    const day = new Date(start.getTime() + i * 86_400_000).toISOString().slice(0, 10);
    return { day, n: byDay.get(day) ?? 0 };
  });
  const total = perDay.reduce((s, d) => s + d.n, 0);
  const qr = summary.sources.find((s) => s.source === "qr")?.n ?? 0;
  return {
    perDay,
    total,
    qr,
    link: total - qr,
    countries: topWithOther(
      summary.countries.map((c) => ({ label: countryName(c.country), n: c.n })),
      5,
      total,
    ),
    devices: summary.devices
      .map((d) => ({ label: DEVICE_LABELS[d.device_type] ?? "Other", n: d.n }))
      .sort((a, b) => b.n - a.n),
    referrers: topWithOther(
      summary.referrers.map((r) => ({ label: r.referrer_host ?? "Direct, apps and QR scans", n: r.n })),
      5,
      total,
    ),
  };
}
