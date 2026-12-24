/**
 * Link shortener rules that need no network: the shape of a destination URL,
 * custom names, and which IP addresses are private. Plain TypeScript with
 * relative imports, so `node --test` can load it.
 */
import { BlockList, isIP } from "node:net";
import { randomInt } from "node:crypto";
import { BLOCKED_SLUG_WORDS, RESERVED_SLUGS, SHORTENER_HOSTS, SITE_HOSTS } from "../../config/link-shortener.ts";

export const URL_MAX = 2048;
export const SLUG_MIN = 2;
export const SLUG_MAX = 50;
const SLUG_CHARS = /^[a-z0-9_-]+$/;

/** A refusal with the HTTP status the API returns: 400 bad input, 409 name not available, 422 not allowed. */
export interface Refusal {
  ok: false;
  status: 400 | 409 | 422;
  error: string;
}
const refuse = (status: Refusal["status"], error: string): Refusal => ({ ok: false, status, error });

// ---------------------------------------------------------------------------
// Destination URLs
// ---------------------------------------------------------------------------

/** Schemes people paste by mistake (or on purpose) that must never become a redirect. */
const OTHER_SCHEME = /^(javascript|data|vbscript|file|blob|about|mailto|tel|sms|ftp|ws|wss|chrome|intent):/i;

/**
 * Turns what was typed into a URL: "example.com/page" gets https://.
 * Refuses anything that isn't http(s), longer than 2,048 characters, or not a URL.
 */
export function parseDestination(input: unknown): { ok: true; url: URL } | Refusal {
  if (typeof input !== "string" || !input.trim()) return refuse(400, "Enter the URL you want to shorten.");
  const raw = input.trim();
  if (raw.length > URL_MAX) return refuse(400, `The URL is too long. The limit is ${URL_MAX.toLocaleString("en-US")} characters.`);
  if (OTHER_SCHEME.test(raw)) return refuse(400, "Only http:// and https:// links can be shortened.");
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return refuse(400, "That doesn't look like a valid URL. Check it and try again.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return refuse(400, "Only http:// and https:// links can be shortened.");
  }
  if (url.href.length > URL_MAX) return refuse(400, `The URL is too long. The limit is ${URL_MAX.toLocaleString("en-US")} characters.`);
  return { ok: true, url };
}

const hostOf = (url: URL) => url.hostname.toLowerCase().replace(/\.$/, "").replace(/^\[|\]$/g, "");
const LOCAL_SUFFIX = /(^|\.)(localhost|local|internal|intranet|lan|home\.arpa|corp)$/;
/** Matches unfilled bulk-mailer / ad-tracker template placeholders like ((_track_)), {{id}}, [[url]], %%email%%. */
const TEMPLATE_PLACEHOLDER = /\(\([^)]+\)\)|\{\{[^}]+\}\}|\[\[[^\]]+\]\]|%%[^%]+%%/;

export function hasTemplatePlaceholder(raw: string): boolean {
  if (TEMPLATE_PLACEHOLDER.test(raw)) return true;
  try {
    const decoded = decodeURIComponent(raw);
    if (decoded !== raw && TEMPLATE_PLACEHOLDER.test(decoded)) return true;
  } catch {
    // Malformed percent-encoding; already tested raw string above
  }
  return false;
}

/**
 * Checks on one URL that don't need DNS: http(s) only, no user name or
 * password, a public domain name (not an IP address), and not this site's
 * short links or another shortener. Used for the URL typed and every
 * redirect it leads to.
 */
export function checkDestination(url: URL): { ok: true } | Refusal {
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return refuse(422, "This link leads to something other than a web page, which can't be shortened.");
  }
  if (url.href.length > URL_MAX) return refuse(422, "This link leads to an address that is too long.");
  if (url.username || url.password) {
    return refuse(422, "Links with a user name or password in them can't be shortened.");
  }
  const host = hostOf(url);
  if (isIP(host)) return refuse(422, "Use the website's domain name, not an IP address.");
  if (!host.includes(".") || LOCAL_SUFFIX.test(host)) {
    return refuse(422, "Enter the address of a public website, like example.com.");
  }
  const bare = host.replace(/^www\./, "");
  if ((SITE_HOSTS as readonly string[]).includes(host) && /^\/s(\/|$)/i.test(url.pathname)) {
    return refuse(422, "A short link can't point to another heyjohnry.com short link.");
  }
  if ((SHORTENER_HOSTS as readonly string[]).includes(bare)) {
    return refuse(422, `Links to another shortener (${bare}) can't be shortened, because they hide where they go. Use the full address instead.`);
  }
  if (hasTemplatePlaceholder(url.href)) {
    return refuse(422, "Links containing unfilled template placeholders (like ((...)), {{...}}, [[...]] or %%...%%) can't be shortened.");
  }
  return { ok: true };
}

// ---------------------------------------------------------------------------
// IP addresses
// ---------------------------------------------------------------------------

const blocked = new BlockList();
for (const [net, prefix] of [
  ["0.0.0.0", 8], // "this network"
  ["10.0.0.0", 8], // private
  ["100.64.0.0", 10], // carrier-grade NAT
  ["127.0.0.0", 8], // loopback
  ["169.254.0.0", 16], // link-local (and cloud metadata)
  ["172.16.0.0", 12], // private
  ["192.0.0.0", 24], // IETF protocol assignments
  ["192.0.2.0", 24], // documentation
  ["192.88.99.0", 24], // 6to4 relay
  ["192.168.0.0", 16], // private
  ["198.18.0.0", 15], // benchmarking
  ["198.51.100.0", 24], // documentation
  ["203.0.113.0", 24], // documentation
  ["224.0.0.0", 4], // multicast
  ["240.0.0.0", 4], // reserved and broadcast
] as const) {
  blocked.addSubnet(net, prefix, "ipv4");
}
for (const [net, prefix] of [
  ["::", 128], // unspecified
  ["::1", 128], // loopback
  ["64:ff9b::", 96], // NAT64 (maps onto IPv4)
  ["64:ff9b:1::", 48], // local NAT64
  ["100::", 64], // discard
  ["2001::", 32], // Teredo
  ["2001:db8::", 32], // documentation
  ["2002::", 16], // 6to4 (maps onto IPv4)
  ["fc00::", 7], // unique local
  ["fe80::", 10], // link-local
  ["fec0::", 10], // old site-local
  ["ff00::", 8], // multicast
] as const) {
  blocked.addSubnet(net, prefix, "ipv6");
}

/** True for loopback, private, link-local, CGNAT, multicast, reserved and documentation addresses. */
export function isBlockedAddress(address: string): boolean {
  const ip = address.toLowerCase().replace(/^\[|\]$/g, "").replace(/%.*$/, "");
  // IPv4-mapped IPv6 (::ffff:10.0.0.1) is checked as the IPv4 address it carries.
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(ip);
  if (mapped) return isBlockedAddress(mapped[1]);
  const family = isIP(ip);
  if (family === 4) return blocked.check(ip, "ipv4");
  if (family === 6) return blocked.check(ip, "ipv6") || /^::ffff:/.test(ip);
  return true; // not an IP address at all
}

// ---------------------------------------------------------------------------
// Custom names
// ---------------------------------------------------------------------------

/**
 * Validates a custom name without changing it (except case: names are
 * case-insensitive, so "Spring-Sale" becomes "spring-sale").
 */
export function validateCustomSlug(input: unknown): { ok: true; slug: string } | Refusal {
  if (typeof input !== "string") return refuse(400, "The custom name must be text.");
  const slug = input.trim().toLowerCase();
  if (slug.length < SLUG_MIN || slug.length > SLUG_MAX) {
    return refuse(400, `Custom names must be ${SLUG_MIN} to ${SLUG_MAX} characters long.`);
  }
  if (!SLUG_CHARS.test(slug)) {
    return refuse(400, "Custom names can only use letters, numbers, hyphens (-) and underscores (_), with no spaces.");
  }
  if ((RESERVED_SLUGS as readonly string[]).includes(slug)) {
    return refuse(409, `"${slug}" is reserved. Please choose another name.`);
  }
  if (hasBlockedWord(slug)) return refuse(422, "That name isn't allowed. Please choose another.");
  return { ok: true, slug };
}

export function hasBlockedWord(slug: string): boolean {
  const words = BLOCKED_SLUG_WORDS as readonly string[];
  const parts = slug.split(/[-_]+/).filter(Boolean);
  return parts.some((p) => words.includes(p)) || words.includes(parts.join(""));
}

const ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789"; // no 0/o or 1/l, so names are easy to read out

/** A random 6-character name, from a cryptographic source. */
export function randomSlug(length = 6): string {
  let out = "";
  for (let i = 0; i < length; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return validateCustomSlug(out).ok ? out : randomSlug(length);
}

/**
 * Adds utm_source=heyjohnry when the visitor ticks the option at creation.
 * A link that already has a utm_source keeps it: the owner's own tags win.
 */
export function withUtmSource(url: URL): URL {
  const tagged = new URL(url.href);
  if (url.searchParams.has("utm_source")) return tagged;
  // Appended to the query as written; searchParams.set would re-encode the
  // rest of it (%20 to +), changing parts of the link nobody asked to change.
  tagged.search = `${url.search ? `${url.search}&` : "?"}utm_source=heyjohnry`;
  return tagged;
}
