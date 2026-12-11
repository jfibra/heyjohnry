import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { readSetting } from "@/lib/settings/server";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabase/env";
import type { MonitoringSettings, WebsiteCheck } from "@/lib/studio/types";

/**
 * Website health checks shared by Studio → Website Health ("Run checks now")
 * and the scheduled /api/cron/* routes.
 *
 *  - uptime:   GET the configured monitoring target (10 s timeout)
 *  - database: round trip through the studio_health_ping() RPC
 *  - api:      Supabase Auth API health endpoint (sign-in depends on it)
 *  - links:    sitemap crawl + link verification (daily cron only)
 *
 * Results are stored in public.website_checks. Only coarse data is kept:
 * status codes, timings, hosts and paths — never query strings or bodies.
 */

export type CheckStatus = WebsiteCheck["status"];
export type CheckType = WebsiteCheck["check_type"];

export interface CheckRecord {
  check_type: CheckType;
  target: string;
  status: CheckStatus;
  http_status: number | null;
  response_ms: number | null;
  details: Record<string, unknown>;
}

export interface HealthRunOptions {
  /** "service": cron with the service-role client; "admin": a signed-in admin's session client. */
  mode: "service" | "admin";
  trigger: "cron" | "manual";
  /** Skip everything when monitoring is switched off in Settings (used by cron). */
  respectEnabled?: boolean;
}

export interface HealthRunResult {
  skipped: string | null;
  checks: CheckRecord[];
  recorded: boolean;
  alert: "down" | "recovered" | null;
  settings: MonitoringSettings;
}

const UPTIME_TIMEOUT_MS = 10_000;
const DATABASE_SLOW_MS = 1_500;
const API_SLOW_MS = 2_000;
const USER_AGENT = "Mozilla/5.0 (compatible; HeyJohnryStudioMonitor/1.0)";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function elapsed(start: number): number {
  return Math.max(0, Math.round(performance.now() - start));
}

/** Host + path only: query strings and fragments may carry tokens. */
export function displayUrl(value: string): string {
  try {
    const url = new URL(value);
    return `${url.host}${url.pathname === "/" ? "" : url.pathname}`;
  } catch {
    return value.split(/[?#]/)[0]!.slice(0, 200);
  }
}

function hostOf(value: string): string {
  try {
    return new URL(value).host;
  } catch {
    return "";
  }
}

/** Short, non-identifying reason for a failed request. */
export function fetchFailure(err: unknown): string {
  if (err instanceof Error) {
    if (err.name === "TimeoutError" || err.name === "AbortError") return "timeout";
    const cause = (err as Error & { cause?: { code?: unknown } }).cause;
    if (cause && typeof cause.code === "string") return cause.code.slice(0, 40);
  }
  return "network error";
}

async function readCapped(res: Response, maxBytes: number): Promise<{ text: string; bytes: number }> {
  if (!res.body) return { text: "", bytes: 0 };
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > maxBytes) {
      await reader.cancel().catch(() => {});
      break;
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(chunks.reduce((n, c) => n + c.byteLength, 0));
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { text: new TextDecoder().decode(merged), bytes };
}

// ---------------------------------------------------------------------------
// Individual checks
// ---------------------------------------------------------------------------
export async function checkUptime(targetUrl: string, slowMs: number): Promise<CheckRecord> {
  const target = displayUrl(targetUrl);
  const start = performance.now();
  try {
    const res = await fetch(targetUrl, {
      method: "GET",
      redirect: "follow",
      cache: "no-store",
      headers: { "user-agent": USER_AGENT, accept: "text/html,*/*" },
      signal: AbortSignal.timeout(UPTIME_TIMEOUT_MS),
    });
    const { bytes } = await readCapped(res, 5 * 1024 * 1024);
    const ms = elapsed(start);
    const ok = res.status < 400;
    const status: CheckStatus = res.status >= 500 ? "down" : !ok || ms > slowMs ? "degraded" : "up";
    return {
      check_type: "uptime",
      target,
      status,
      http_status: res.status,
      response_ms: ms,
      details: {
        slow_threshold_ms: slowMs,
        redirected: res.redirected,
        final_url: res.redirected ? displayUrl(res.url) : undefined,
        bytes,
        reason: res.status >= 400 ? `HTTP ${res.status}` : ms > slowMs ? "slow response" : undefined,
      },
    };
  } catch (err) {
    return {
      check_type: "uptime",
      target,
      status: "down",
      http_status: null,
      response_ms: elapsed(start),
      details: { slow_threshold_ms: slowMs, reason: fetchFailure(err) },
    };
  }
}

export async function checkDatabase(client: SupabaseClient): Promise<CheckRecord> {
  const target = hostOf(SUPABASE_URL) || "supabase";
  const start = performance.now();
  try {
    const { data, error } = await client.rpc("studio_health_ping");
    const ms = elapsed(start);
    if (error) {
      return { check_type: "database", target, status: "down", http_status: null, response_ms: ms, details: { reason: error.code || "rpc error" } };
    }
    const version = data && typeof data === "object" && "version" in data ? String((data as { version: unknown }).version).slice(0, 40) : undefined;
    return {
      check_type: "database",
      target,
      status: ms > DATABASE_SLOW_MS ? "degraded" : "up",
      http_status: null,
      response_ms: ms,
      details: { postgres_version: version, slow_threshold_ms: DATABASE_SLOW_MS },
    };
  } catch (err) {
    return { check_type: "database", target, status: "down", http_status: null, response_ms: elapsed(start), details: { reason: fetchFailure(err) } };
  }
}

/** Supabase Auth API — Studio sign-in and password resets depend on it. */
export async function checkAuthApi(): Promise<CheckRecord | null> {
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) return null;
  const target = `${hostOf(SUPABASE_URL)}/auth/v1/health`;
  const start = performance.now();
  try {
    const res = await fetch(`${SUPABASE_URL.replace(/\/+$/, "")}/auth/v1/health`, {
      cache: "no-store",
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY },
      signal: AbortSignal.timeout(UPTIME_TIMEOUT_MS),
    });
    await res.body?.cancel().catch(() => {});
    const ms = elapsed(start);
    return {
      check_type: "api",
      target,
      status: res.status >= 500 ? "down" : res.status >= 400 || ms > API_SLOW_MS ? "degraded" : "up",
      http_status: res.status,
      response_ms: ms,
      details: { service: "Supabase Auth", slow_threshold_ms: API_SLOW_MS },
    };
  } catch (err) {
    return { check_type: "api", target, status: "down", http_status: null, response_ms: elapsed(start), details: { service: "Supabase Auth", reason: fetchFailure(err) } };
  }
}

// ---------------------------------------------------------------------------
// Run all checks + record + alert
// ---------------------------------------------------------------------------
async function notify(client: SupabaseClient, mode: HealthRunOptions["mode"], args: Record<string, unknown>) {
  // notify_admins is service-role only; signed-in admins go through the
  // checked studio_notify() wrapper. Both take the same parameters.
  const { error } = await client.rpc(mode === "service" ? "notify_admins" : "studio_notify", args);
  if (error) console.warn("[monitoring] notification not sent:", error.message);
}

export async function runHealthChecks(client: SupabaseClient, options: HealthRunOptions): Promise<HealthRunResult> {
  const settings = await readSetting("monitoring", client);
  if (options.respectEnabled && !settings.uptime_enabled) {
    return { skipped: "Uptime monitoring is turned off in Settings → Monitoring.", checks: [], recorded: false, alert: null, settings };
  }

  const targetUrl = settings.target_url;
  const slowMs = Math.max(100, Number(settings.slow_response_ms) || 2500);

  const { data: previous } = await client
    .from("website_checks")
    .select("status")
    .eq("check_type", "uptime")
    .order("checked_at", { ascending: false })
    .limit(1)
    .maybeSingle<{ status: CheckStatus }>();

  const [uptime, database, api] = await Promise.all([
    targetUrl ? checkUptime(targetUrl, slowMs) : Promise.resolve(null),
    checkDatabase(client),
    checkAuthApi(),
  ]);

  const checks = [uptime, database, api]
    .filter((c): c is CheckRecord => c !== null)
    .map((c) => ({ ...c, details: { ...c.details, trigger: options.trigger } }));

  const { error: insertError } = await client.from("website_checks").insert(checks);
  if (insertError) console.warn("[monitoring] checks not recorded:", insertError.message);

  let alert: HealthRunResult["alert"] = null;
  if (uptime && settings.alert_on_down) {
    const hour = new Date().toISOString().slice(0, 13);
    const host = hostOf(targetUrl) || targetUrl;
    if (uptime.status === "down" && previous?.status !== "down") {
      alert = "down";
      await notify(client, options.mode, {
        p_type: "site_down",
        p_title: `Website is down: ${host}`,
        p_body: `Health check failed (${String(uptime.details.reason ?? (uptime.http_status ? `HTTP ${uptime.http_status}` : "no response"))}).`,
        p_link: "/studio/developer/health",
        p_severity: "critical",
        p_entity_type: "website_check",
        p_entity_id: null,
        p_dedupe_key: `site_down:${hour}`,
      });
    } else if (uptime.status !== "down" && previous?.status === "down") {
      alert = "recovered";
      await notify(client, options.mode, {
        p_type: "site_down",
        p_title: `Website is back up: ${host}`,
        p_body: `Responded with HTTP ${uptime.http_status ?? "—"} in ${uptime.response_ms ?? "—"} ms.`,
        p_link: "/studio/developer/health",
        p_severity: "success",
        p_entity_type: "website_check",
        p_entity_id: null,
        p_dedupe_key: `site_up:${hour}`,
      });
    }
  }

  return { skipped: null, checks, recorded: !insertError, alert, settings };
}

// ---------------------------------------------------------------------------
// Broken-link scan (daily cron)
// ---------------------------------------------------------------------------
export interface LinkScanOptions {
  targetUrl: string;
  maxPages?: number;
  maxLinks?: number;
  /** Overall time budget; unfinished work is reported as a partial scan. */
  budgetMs?: number;
  concurrency?: number;
  timeoutMs?: number;
}

export interface LinkScanResult {
  origin: string;
  sitemap: "ok" | "missing";
  pages_crawled: number;
  links_found: number;
  links_checked: number;
  unverifiable: number;
  broken: number;
  resolved: number;
  partial: boolean;
  duration_ms: number;
}

interface Probe {
  status: number | null;
  error: string | null;
}

const SKIP_PROTOCOLS = /^(mailto|tel|sms|javascript|data|blob|about|ftp|whatsapp|viber|skype):/i;
/** External sites that commonly refuse automated requests: not counted as broken. */
const UNVERIFIABLE_EXTERNAL = new Set([401, 403, 405, 429, 999]);

const sameSite = (a: string, b: string) => a.replace(/^www\./i, "").toLowerCase() === b.replace(/^www\./i, "").toLowerCase();

function decodeEntities(value: string): string {
  return value
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#x2F;/gi, "/")
    .replace(/&#47;/g, "/");
}

function normaliseLink(raw: string, base: string): URL | null {
  const href = decodeEntities(raw.trim());
  if (!href || href.startsWith("#") || SKIP_PROTOCOLS.test(href)) return null;
  try {
    const url = new URL(href, base);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    url.hash = "";
    if (url.pathname.startsWith("/cdn-cgi/")) return null;
    return url;
  } catch {
    return null;
  }
}

function extractLinks(html: string, pageUrl: string): URL[] {
  const out: URL[] = [];
  const re = /<a\b[^>]*?\shref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html)) !== null) {
    const url = normaliseLink(match[1] ?? match[2] ?? match[3] ?? "", pageUrl);
    if (url) out.push(url);
  }
  return out;
}

function sitemapLocs(xml: string): string[] {
  const out: string[] = [];
  const re = /<loc>\s*([^<\s]+)\s*<\/loc>/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(xml)) !== null) out.push(decodeEntities(match[1]!));
  return out;
}

async function pool<T>(items: T[], concurrency: number, deadline: number, worker: (item: T) => Promise<void>): Promise<boolean> {
  let index = 0;
  let complete = true;
  const run = async () => {
    while (index < items.length) {
      if (Date.now() > deadline) {
        complete = false;
        return;
      }
      const item = items[index++]!;
      await worker(item);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(concurrency, items.length)) }, run));
  return complete;
}

async function getPage(url: string, timeoutMs: number): Promise<Probe & { html: string | null }> {
  try {
    const res = await fetch(url, {
      redirect: "follow",
      cache: "no-store",
      headers: { "user-agent": USER_AGENT, accept: "text/html,application/xhtml+xml,*/*" },
      signal: AbortSignal.timeout(timeoutMs),
    });
    const isHtml = (res.headers.get("content-type") ?? "").includes("html");
    if (!isHtml || res.status >= 400) {
      await res.body?.cancel().catch(() => {});
      return { status: res.status, error: null, html: null };
    }
    const { text } = await readCapped(res, 2 * 1024 * 1024);
    return { status: res.status, error: null, html: text };
  } catch (err) {
    return { status: null, error: fetchFailure(err), html: null };
  }
}

async function probeLink(url: string, timeoutMs: number): Promise<Probe> {
  const init = { redirect: "follow" as const, cache: "no-store" as const, headers: { "user-agent": USER_AGENT, accept: "*/*" } };
  try {
    const head = await fetch(url, { ...init, method: "HEAD", signal: AbortSignal.timeout(timeoutMs) });
    if (head.status < 400) return { status: head.status, error: null };
  } catch {
    // fall through to GET: some servers reject or mishandle HEAD
  }
  try {
    const res = await fetch(url, { ...init, method: "GET", signal: AbortSignal.timeout(timeoutMs) });
    await res.body?.cancel().catch(() => {});
    return { status: res.status, error: null };
  } catch (err) {
    return { status: null, error: fetchFailure(err) };
  }
}

async function loadSitemap(origin: string, timeoutMs: number): Promise<string[] | null> {
  const fetchXml = async (url: string) => {
    try {
      const res = await fetch(url, { cache: "no-store", headers: { "user-agent": USER_AGENT }, signal: AbortSignal.timeout(timeoutMs) });
      if (!res.ok) {
        await res.body?.cancel().catch(() => {});
        return null;
      }
      return (await readCapped(res, 5 * 1024 * 1024)).text;
    } catch {
      return null;
    }
  };
  const root = await fetchXml(`${origin}/sitemap.xml`);
  if (!root) return null;
  if (!/<sitemapindex/i.test(root)) return sitemapLocs(root);
  const host = new URL(origin).hostname;
  const children = sitemapLocs(root)
    .filter((loc) => {
      try {
        return sameSite(new URL(loc).hostname, host);
      } catch {
        return false;
      }
    })
    .slice(0, 5);
  const pages: string[] = [];
  for (const child of children) {
    const xml = await fetchXml(child);
    if (xml) pages.push(...sitemapLocs(xml));
  }
  return pages;
}

const pathOf = (url: URL | string) => {
  const u = typeof url === "string" ? new URL(url) : url;
  return `${u.pathname}${u.search}`.slice(0, 512) || "/";
};

/**
 * Crawls up to `maxPages` pages listed in the site's sitemap, verifies every
 * link found on them (HEAD, then GET as a fallback) and syncs the results to
 * public.broken_links: failures are upserted, links that work again (or were
 * removed from their page) are marked resolved. Records a "links" check row.
 */
export async function runLinkScan(client: SupabaseClient, options: LinkScanOptions): Promise<LinkScanResult> {
  const started = Date.now();
  const maxPages = options.maxPages ?? 50;
  const maxLinks = options.maxLinks ?? 400;
  const timeoutMs = options.timeoutMs ?? 8_000;
  const concurrency = options.concurrency ?? 4;
  const deadline = started + (options.budgetMs ?? 45_000);

  const origin = new URL(options.targetUrl).origin;
  const host = new URL(origin).hostname;
  const isInternal = (u: URL) => sameSite(u.hostname, host);

  // 1. Pages to crawl
  const sitemap = await loadSitemap(origin, timeoutMs);
  const sitemapSet = new Set<string>();
  const pages: string[] = [];
  for (const loc of sitemap ?? []) {
    const url = normaliseLink(loc, origin);
    if (!url || !isInternal(url)) continue;
    const key = url.toString();
    if (sitemapSet.has(key)) continue;
    sitemapSet.add(key);
    if (pages.length < maxPages) pages.push(key);
  }
  if (pages.length === 0) pages.push(`${origin}/`);
  let partial = sitemapSet.size > maxPages;

  // 2. Crawl
  const pageResults = new Map<string, Probe>();
  const pageLinks = new Map<string, Set<string>>(); // page path -> link urls found on it
  const sources = new Map<string, Set<string>>(); // link url -> page paths linking to it
  const crawled = await pool(pages, concurrency, deadline, async (pageUrl) => {
    const result = await getPage(pageUrl, timeoutMs);
    pageResults.set(pageUrl, { status: result.status, error: result.error });
    if (!result.html) return;
    const pagePath = pathOf(pageUrl);
    const found = new Set<string>();
    for (const link of extractLinks(result.html, pageUrl)) {
      const key = link.toString();
      if (key === pageUrl) continue;
      found.add(key);
      if (!sources.has(key)) sources.set(key, new Set());
      sources.get(key)!.add(pagePath);
    }
    pageLinks.set(pagePath, found);
  });
  if (!crawled) partial = true;

  // 3. Verify links (internal first) not already known from the crawl
  const linkResults = new Map<string, Probe>();
  for (const [url, probe] of pageResults) linkResults.set(url, probe);
  const pending = [...sources.keys()]
    .filter((url) => !linkResults.has(url))
    .sort((a, b) => Number(isInternal(new URL(b))) - Number(isInternal(new URL(a))));
  if (pending.length > maxLinks) partial = true;
  const checkedAll = await pool(pending.slice(0, maxLinks), concurrency, deadline, async (url) => {
    linkResults.set(url, await probeLink(url, timeoutMs));
  });
  if (!checkedAll) partial = true;

  // 4. Classify
  const okUrls = new Set<string>();
  const failures: { url: string; probe: Probe; internal: boolean; from: string[] }[] = [];
  let unverifiable = 0;
  for (const [url, probe] of linkResults) {
    const internal = isInternal(new URL(url));
    const broken = probe.status === null ? true : probe.status >= 400 && (internal || !UNVERIFIABLE_EXTERNAL.has(probe.status));
    if (!broken) {
      if (probe.status !== null && probe.status >= 400) unverifiable += 1;
      else okUrls.add(url);
      continue;
    }
    const from = sources.get(url) ? [...sources.get(url)!] : [];
    // A broken page listed in the sitemap is reported against the sitemap itself.
    if (sitemapSet.has(url) && pageResults.has(url)) from.push("/sitemap.xml");
    failures.push({ url, probe, internal, from: from.length ? from.slice(0, 20) : ["/"] });
  }

  // 5. Sync broken_links
  const now = new Date().toISOString();
  const rows = failures.flatMap((f) =>
    f.from.map((source_path) => ({
      source_path,
      url: f.url.slice(0, 2000),
      status_code: f.probe.status,
      error: f.probe.error ?? (f.probe.status ? `HTTP ${f.probe.status}` : "no response"),
      is_internal: f.internal,
      last_checked_at: now,
      resolved_at: null,
    }))
  );
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await client.from("broken_links").upsert(rows.slice(i, i + 200), { onConflict: "source_path,url" });
    if (error) throw new Error(`broken_links upsert failed: ${error.message}`);
  }

  let resolved = 0;
  const { data: open, error: openError } = await client
    .from("broken_links")
    .select("id, source_path, url")
    .is("resolved_at", null)
    .limit(2000)
    .returns<{ id: string; source_path: string; url: string }[]>();
  if (openError) throw new Error(`broken_links read failed: ${openError.message}`);
  const fixedIds = (open ?? [])
    .filter((row) => {
      if (okUrls.has(row.url)) return true;
      if (row.source_path === "/sitemap.xml") return sitemap !== null && !sitemapSet.has(row.url);
      const linksOnPage = pageLinks.get(row.source_path);
      return linksOnPage !== undefined && !linksOnPage.has(row.url);
    })
    .map((row) => row.id);
  for (let i = 0; i < fixedIds.length; i += 100) {
    const batch = fixedIds.slice(i, i + 100);
    const { error } = await client.from("broken_links").update({ resolved_at: now, last_checked_at: now }).in("id", batch);
    if (error) throw new Error(`broken_links update failed: ${error.message}`);
    resolved += batch.length;
  }

  const pagesOk = [...pageResults.values()].filter((p) => p.status !== null && p.status < 400).length;
  const result: LinkScanResult = {
    origin,
    sitemap: sitemap ? "ok" : "missing",
    pages_crawled: pageResults.size,
    links_found: sources.size,
    links_checked: linkResults.size,
    unverifiable,
    broken: failures.length,
    resolved,
    partial,
    duration_ms: Date.now() - started,
  };

  const { error: checkError } = await client.from("website_checks").insert({
    check_type: "links",
    target: displayUrl(origin),
    status: pagesOk === 0 ? "down" : failures.length > 0 ? "degraded" : "up",
    http_status: null,
    response_ms: result.duration_ms,
    details: { ...result, trigger: "cron" },
  });
  if (checkError) console.warn("[monitoring] link check not recorded:", checkError.message);

  return result;
}
