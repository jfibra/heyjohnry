/**
 * Which addresses the website audit may fetch. Same rules as the link
 * shortener (public http(s) sites by domain name only), with audit wording.
 */
import { isIP } from "node:net";

export const AUDIT_URL_MAX = 2048;
const OTHER_SCHEME = /^(javascript|data|vbscript|file|blob|about|mailto|tel|sms|ftp|ws|wss|chrome|intent):/i;
const LOCAL_SUFFIX = /(^|\.)(localhost|local|localdomain|internal|intranet|lan|home|corp|test|invalid|example|onion|arpa)$/i;

/**
 * Local servers can be audited only in end-to-end tests: AUDIT_ALLOW_LOCAL=1
 * on a machine that isn't Vercel.
 */
export function allowLocal(env: Record<string, string | undefined> = process.env): boolean {
  return env.AUDIT_ALLOW_LOCAL === "1" && !env.VERCEL && env.VERCEL_ENV !== "production";
}

/**
 * The local test server, in test mode only: localhost or 127.0.0.1 on a
 * non-standard port (the end-to-end server runs on 3456). Local addresses on
 * ports 80 and 443 stay refused even in tests, like everything else local.
 */
export function isLocalTestTarget(url: URL, env: Record<string, string | undefined> = process.env): boolean {
  const host = url.hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "").toLowerCase();
  return allowLocal(env) && (host === "localhost" || host === "127.0.0.1") && url.port !== "" && url.port !== "80" && url.port !== "443";
}

export type UrlResult = { ok: true; url: URL } | { ok: false; error: string };

/** "example.com", "www.example.com/page" or a full URL → a https:// URL. */
export function normalizeAuditUrl(input: unknown, env: Record<string, string | undefined> = process.env): UrlResult {
  if (typeof input !== "string" || !input.trim()) return { ok: false, error: "Enter a website address, like example.com." };
  const raw = input.trim().replace(/\s+/g, "");
  if (raw.length > AUDIT_URL_MAX) return { ok: false, error: "That address is too long." };
  if (OTHER_SCHEME.test(raw)) return { ok: false, error: "Enter a website address that starts with http:// or https://, or just the domain." };
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw.replace(/^\/+/, "")}`);
  } catch {
    return { ok: false, error: "That doesn't look like a website address. Try something like example.com." };
  }
  url.hash = "";
  const shape = checkAuditUrl(url, env);
  return shape.ok ? { ok: true, url } : shape;
}

/** Checked for the typed address and every redirect. */
export function checkAuditUrl(url: URL, env: Record<string, string | undefined> = process.env): { ok: true } | { ok: false; error: string } {
  if (url.protocol !== "http:" && url.protocol !== "https:") return { ok: false, error: "Only web pages (http:// or https://) can be audited." };
  if (url.href.length > AUDIT_URL_MAX) return { ok: false, error: "That address is too long." };
  if (url.username || url.password) return { ok: false, error: "Addresses with a user name or password in them can't be audited." };
  const host = url.hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "").toLowerCase();
  if (isLocalTestTarget(url, env)) return { ok: true };
  if (isIP(host)) return { ok: false, error: "Use the website's domain name, not an IP address." };
  if (!host.includes(".") || LOCAL_SUFFIX.test(host)) return { ok: false, error: "Enter the address of a public website, like example.com." };
  if (url.port && url.port !== "80" && url.port !== "443") return { ok: false, error: "Only websites on the standard ports (80 and 443) can be audited." };
  return { ok: true };
}

/** example.com for www.example.com/page. */
export function domainOf(url: URL | string): string {
  const host = (typeof url === "string" ? new URL(url) : url).hostname.toLowerCase();
  return host.replace(/^www\./, "");
}

/** The cache key: scheme, host and path, without the query's tracking noise or a trailing slash. */
export function cacheKey(url: URL | string): string {
  const u = new URL(typeof url === "string" ? url : url.href);
  for (const key of [...u.searchParams.keys()]) if (/^(utm_|fbclid|gclid|msclkid|ref$)/i.test(key)) u.searchParams.delete(key);
  u.hash = "";
  const path = u.pathname.replace(/\/+$/, "") || "/";
  return `${u.protocol}//${u.hostname.toLowerCase()}${u.port ? `:${u.port}` : ""}${path}${u.search}`;
}
