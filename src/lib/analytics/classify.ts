/**
 * Pure helpers used by the collector to turn request metadata into coarse
 * analytics dimensions. Nothing here identifies an individual: the raw user
 * agent and referrer are reduced to a few categories before storage.
 */

export type DeviceType = "desktop" | "mobile" | "tablet";

export interface ParsedAgent {
  browser: string;
  os: string;
  device: DeviceType;
}

const BOT_PATTERN =
  /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|embedly|quora link preview|whatsapp|telegrambot|discordbot|preview|headless|phantomjs|puppeteer|playwright|selenium|lighthouse|pagespeed|gtmetrix|pingdom|uptimerobot|statuscake|monitor|python-requests|python-urllib|axios|node-fetch|undici|go-http-client|curl|wget|httpclient|java\/|okhttp|libwww|scrapy|feedfetcher|validator|ahrefs|semrush|mj12|dotbot|petalbot|yandex|baiduspider|bytespider|gptbot|chatgpt|claudebot|anthropic|perplexity|ccbot|amazonbot|applebot/i;

export function isBotUserAgent(ua: string | null | undefined): boolean {
  if (!ua || ua.length < 12) return true;
  return BOT_PATTERN.test(ua);
}

export function parseUserAgent(ua: string): ParsedAgent {
  let browser = "Other";
  if (/edg(e|a|ios)?\//i.test(ua)) browser = "Edge";
  else if (/opr\/|opera/i.test(ua)) browser = "Opera";
  else if (/samsungbrowser/i.test(ua)) browser = "Samsung Internet";
  else if (/fban|fbav|instagram|line\//i.test(ua)) browser = "In-app";
  else if (/firefox|fxios/i.test(ua)) browser = "Firefox";
  else if (/chrome|crios|chromium/i.test(ua)) browser = "Chrome";
  else if (/safari/i.test(ua)) browser = "Safari";

  let os = "Other";
  if (/windows nt/i.test(ua)) os = "Windows";
  else if (/iphone|ipad|ipod/i.test(ua)) os = "iOS";
  else if (/android/i.test(ua)) os = "Android";
  else if (/cros/i.test(ua)) os = "ChromeOS";
  else if (/mac os x|macintosh/i.test(ua)) os = "macOS";
  else if (/linux/i.test(ua)) os = "Linux";

  let device: DeviceType = "desktop";
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua)) device = "tablet";
  else if (/mobi|iphone|ipod|android.*mobile|windows phone/i.test(ua)) device = "mobile";

  return { browser, os, device };
}

/** Refines the device class with the reported screen width when available. */
export function deviceFromScreen(parsed: DeviceType, width: number | undefined): DeviceType {
  if (!width || parsed !== "desktop") return parsed;
  if (width < 600) return "mobile";
  return parsed;
}

export type Channel = "direct" | "organic_search" | "social" | "referral" | "campaign" | "email" | "internal";

const SEARCH_ENGINES = /(^|\.)(google|bing|yahoo|duckduckgo|baidu|yandex|ecosia|brave|startpage|qwant|naver|seznam|search\.aol|ask)\./i;
const SOCIAL_NETWORKS =
  /(^|\.)(facebook|fb|instagram|linkedin|lnkd|twitter|x|t|tiktok|youtube|youtu|reddit|pinterest|threads|tumblr|quora|medium|discord|whatsapp|telegram|messenger|snapchat|github|dev|hashnode|producthunt|news\.ycombinator)\./i;
const EMAIL_HOSTS = /(^|\.)(mail\.google|outlook\.live|mail\.yahoo|mail\.proton|gmx|zoho)\./i;

export function referrerDomain(referrer: string | undefined): string | null {
  if (!referrer) return null;
  try {
    const url = new URL(referrer);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return null;
  }
}

/** Keeps origin + path of a referrer; query strings may contain personal data. */
export function sanitiseReferrer(referrer: string | undefined): string | null {
  if (!referrer) return null;
  try {
    const url = new URL(referrer);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return `${url.origin}${url.pathname}`.slice(0, 500);
  } catch {
    return null;
  }
}

export function classifyChannel(input: {
  referrerDomain: string | null;
  siteHost: string;
  utmSource?: string | null;
  utmMedium?: string | null;
}): Channel {
  const medium = (input.utmMedium || "").toLowerCase();
  const source = (input.utmSource || "").toLowerCase();
  if (medium === "email" || medium === "newsletter" || source === "newsletter") return "email";
  if (/^(cpc|ppc|paid|display|banner|affiliate|campaign)/.test(medium)) return "campaign";
  if (medium === "social" || medium === "social-media" || medium === "organic_social") return "social";
  if (medium === "organic") return "organic_search";
  if (source || medium) return "campaign";

  const domain = input.referrerDomain;
  if (!domain) return "direct";
  const host = input.siteHost.replace(/^www\./i, "").toLowerCase();
  if (domain === host || domain.endsWith(`.${host}`)) return "internal";
  const probe = `${domain}.`;
  if (EMAIL_HOSTS.test(probe)) return "email";
  if (SEARCH_ENGINES.test(probe)) return "organic_search";
  if (SOCIAL_NETWORKS.test(probe) || domain === "t.co" || domain === "lnkd.in") return "social";
  return "referral";
}

/** Maps a public path to the CMS content it shows, for per-content reports. */
export function contentForPath(path: string): { type: string; slug: string | null } {
  if (path === "/") return { type: "home", slug: null };
  const [, first, second] = path.split("/");
  if (first === "projects") return { type: "project", slug: second || null };
  if (first === "news") return { type: "post", slug: second || null };
  if (first === "tools") return { type: "tool", slug: second || null };
  if (first === "services") return { type: "service", slug: second || null };
  return { type: "page", slug: null };
}
