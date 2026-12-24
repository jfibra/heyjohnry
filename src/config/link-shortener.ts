/**
 * Lists used by the link shortener's safety rules (src/lib/shortlinks/rules.ts).
 * Plain TypeScript with no imports, so tests and the migration check can load
 * it. The same lists are copied into the SQL that deactivated older links
 * (supabase/migrations/20261220090000_short_links_safety.sql); a test keeps
 * them in step.
 */

/** Hosts that serve this site. A destination on one of them under /s/ would chain or loop. */
export const SITE_HOSTS = ["heyjohnry.com", "www.heyjohnry.com"] as const;

/**
 * Other link shorteners. A short link to a short link hides where it really
 * goes, so these are refused. Matched as the whole host, with or without
 * "www.", so services that only share a parent domain (maps.app.goo.gl) still work.
 */
export const SHORTENER_HOSTS = [
  "bit.ly",
  "bitly.com",
  "j.mp",
  "tinyurl.com",
  "t.co",
  "is.gd",
  "v.gd",
  "cutt.ly",
  "rebrand.ly",
  "ow.ly",
  "buff.ly",
  "goo.su",
  "goo.gl",
  "shorturl.at",
  "rb.gy",
  "tiny.cc",
  "t.ly",
  "s.id",
  "shorte.st",
  "adf.ly",
  "bl.ink",
  "short.io",
  "lnkd.in",
  "x.co",
  "tr.ee",
  "qrco.de",
  "shorturl.asia",
  "clck.ru",
  "u.to",
  "urlz.fr",
] as const;

/**
 * Custom names that can't be used: words that look like part of this site or
 * an official page, plus every top-level route (tests/shortlinks.test.ts
 * checks that new routes are added here).
 */
export const RESERVED_SLUGS = [
  // From the shortener rules
  "admin", "api", "s", "q", "go", "r", "tools", "login", "logout", "signup", "dashboard", "account",
  "settings", "help", "support", "about", "contact", "blog", "news", "static", "assets", "_next",
  "favicon", "robots", "sitemap", "www", "mail", "null", "undefined",
  // Top-level routes of this site
  "services", "projects", "privacy", "studio", "links", "web-developer-cebu", "hire-filipino-web-developer",
  "indexnow-key", "llms", "manifest", "icon", "apple-icon", "stats",
  // Names that would look official
  "heyjohnry", "johnry", "johnry-fibra", "official", "security", "verify", "billing", "payment", "password",
  // Added after the 2026-12-20 clean-up migration: the WhatsApp redirect (/whatsapp, /wa) and /unsubscribe
  "whatsapp", "wa", "unsubscribe",
] as const;

/**
 * Words a custom name may not contain, matched against each part of the name
 * between "-" and "_" (so "class" or "grasshopper" are fine). English and
 * Filipino. Kept short on purpose: it stops the obvious cases, not every one.
 */
export const BLOCKED_SLUG_WORDS = [
  "fuck", "fucker", "fucking", "shit", "bitch", "cunt", "dick", "cock", "pussy", "asshole", "bastard",
  "slut", "whore", "nigger", "nigga", "faggot", "fag", "retard", "porn", "xxx", "sex", "nude", "nudes",
  "putangina", "tangina", "puta", "gago", "gaga", "bobo", "tanga", "ulol", "tarantado", "kupal", "pokpok",
  "kantot", "jakol", "titi", "puke", "pekpek",
] as const;

// ---------------------------------------------------------------------------
// Redirect page, clicks and reports
// ---------------------------------------------------------------------------

/** Seconds the redirect page waits before sending the visitor on. */
export const REDIRECT_SECONDS = 3;

/** A link's destination is checked with Google Web Risk again when its last check is older than this. */
export const RECHECK_AFTER_MS = 24 * 60 * 60 * 1000;
/** How long a visitor waits, at most, for that click-time check. */
export const CLICK_CHECK_TIMEOUT_MS = 1500;
/** A click-time check that couldn't complete (quota, timeout, no key) is tried again after this long, not on every click. */
export const RETRY_FAILED_CHECK_MS = 10 * 60 * 1000;

/** Reports that turn a link off until it is reviewed. */
export const REPORT_THRESHOLD = 3;

/** What a visitor can report a link for. The keys are stored; the labels are shown. */
export const REPORT_REASONS = {
  phishing: "Phishing or a scam",
  malware: "Malware or a virus",
  spam: "Spam",
  offensive: "Adult or offensive content",
  other: "Something else",
} as const;
export type ReportReason = keyof typeof REPORT_REASONS;

/** Per-click records (date, link or QR, country, device type, referring site) are deleted after this many days. */
export const CLICK_RETENTION_DAYS = 90;

/** Days shown on a link's private stats page. */
export const STATS_DAYS = 30;
