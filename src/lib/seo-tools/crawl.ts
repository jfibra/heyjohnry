/**
 * Site crawler for the XML sitemap generator (and later the broken link
 * checker). Starts at one address, follows links on the same host only, obeys
 * robots.txt, and fetches every page through the audit's fetchUrl, so each
 * request gets the audit's checks: public http(s) addresses only, DNS checked
 * on every hop, capped sizes and timeouts.
 *
 * Plain TypeScript with relative imports, so it can be unit tested against a
 * local server.
 */
import { parse } from "node-html-parser";
import { fetchUrl, type Resolve } from "../audit/net.ts";
import { explainRobots, parseRobots, type Robots } from "../audit/robots.ts";

export const CRAWL_MAX_PAGES = 500;
export const CRAWL_CONCURRENCY = 4;
export const CRAWL_BUDGET_MS = 100_000;
const PAGE_MAX_BYTES = 2_000_000;
const PAGE_TIMEOUT_MS = 10_000;

/** Files that aren't web pages; links to them aren't fetched. */
const FILE_EXTENSION =
  /\.(jpe?g|png|gif|webp|avif|svg|ico|bmp|tiff?|css|js|mjs|json|xml|txt|pdf|docx?|xlsx?|pptx?|csv|zip|rar|7z|gz|tar|mp3|wav|ogg|m4a|mp4|m4v|mov|avi|webm|mkv|woff2?|ttf|otf|eot|exe|dmg|apk|ics|rss|atom)$/i;

export type PageVerdict = "included" | "excluded" | "failed";

export interface CrawledPage {
  url: string;
  status: number;
  verdict: PageVerdict;
  /** Why the page isn't in the sitemap. */
  reason?: string;
  /** Last-Modified header, when the server sent one. */
  lastModified?: string | null;
  /** Clicks from the start page. */
  depth: number;
  ms: number;
}

export interface CrawlSummary {
  startUrl: string;
  /** The start address after redirects: the host that was crawled. */
  baseUrl: string;
  checked: number;
  included: number;
  stopped: "finished" | "page-limit" | "time-limit" | "cancelled";
  robotsTxt: "found" | "missing" | "error";
  /** Links with ?parameters that were skipped. */
  skippedQuery: number;
  /** Links to other hosts (not followed). */
  otherHosts: number;
}

export interface CrawlOptions {
  maxPages?: number;
  concurrency?: number;
  budgetMs?: number;
  /** Skip links with a query string (?sort=, ?page=…). Default true. */
  skipQuery?: boolean;
  signal?: AbortSignal;
  onStart?: (info: { baseUrl: string; robotsTxt: CrawlSummary["robotsTxt"] }) => void;
  onPage?: (page: CrawledPage) => void;
  /** DNS for tests (still checked against the private-address list). */
  resolve?: Resolve;
  now?: () => number;
}

export type CrawlOutcome = { ok: true; summary: CrawlSummary } | { ok: false; error: string };

const BOT_TOKEN = "heyjohnryauditbot";

/** The address without its #fragment. */
export function normalizePageUrl(href: string): string | null {
  try {
    const url = new URL(href);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    url.hash = "";
    return url.href;
  } catch {
    return null;
  }
}

export interface PageLinks {
  links: string[];
  canonical: string | null;
  robots: string;
  /** <base href> applied. */
  base: string;
}

/** Links, canonical and robots meta from a page's HTML. */
export function readPage(html: string, pageUrl: string): PageLinks {
  const root = parse(html, { comment: false, blockTextElements: { script: false, style: false, noscript: false, pre: true } });
  let base = pageUrl;
  const baseHref = root.querySelector("base[href]")?.getAttribute("href");
  if (baseHref) {
    try {
      base = new URL(baseHref, pageUrl).href;
    } catch {
      // keep the page address
    }
  }
  const links: string[] = [];
  for (const a of root.querySelectorAll("a[href], area[href]")) {
    const raw = (a.getAttribute("href") ?? "").trim();
    if (!raw || raw.startsWith("#") || /^(javascript|mailto|tel|data|blob|sms|viber|whatsapp):/i.test(raw)) continue;
    try {
      links.push(new URL(raw, base).href);
    } catch {
      // not a valid address
    }
  }
  let canonical: string | null = null;
  for (const link of root.querySelectorAll("link[rel]")) {
    if (!/(^|\s)canonical(\s|$)/i.test(link.getAttribute("rel") ?? "")) continue;
    const href = link.getAttribute("href");
    if (!href) continue;
    try {
      canonical = new URL(href.trim(), base).href;
    } catch {
      // ignore
    }
    break;
  }
  const robots = root
    .querySelectorAll("meta[name]")
    .filter((m) => /^(robots|googlebot)$/i.test(m.getAttribute("name") ?? ""))
    .map((m) => m.getAttribute("content") ?? "")
    .join(", ")
    .toLowerCase();
  return { links, canonical, robots, base };
}

const noindex = (value: string) => /(^|[\s,])(noindex|none)([\s,]|$)/i.test(value);
const nofollow = (value: string) => /(^|[\s,])(nofollow|none)([\s,]|$)/i.test(value);

/** Rules with a value ("max-snippet: 20"), not a crawler name. */
const VALUE_RULE = /^(max-snippet|max-image-preview|max-video-preview|unavailable_after)$/i;

/**
 * The X-Robots-Tag rules that apply to Googlebot: unprefixed ones and those
 * after "googlebot:". "otherbot: noindex" doesn't count.
 */
export function headerRobots(value: string | undefined): string {
  if (!value) return "";
  const kept: string[] = [];
  let forGoogle = true;
  for (const part of value.split(",")) {
    const m = /^\s*([a-z0-9_-]+)\s*:\s*(.*)$/i.exec(part);
    if (m && !VALUE_RULE.test(m[1])) {
      forGoogle = /^(googlebot|robots)$/i.test(m[1]);
      if (forGoogle) kept.push(m[2]);
      continue;
    }
    if (forGoogle) kept.push(part);
  }
  return kept.join(",").toLowerCase();
}

function shortUrl(url: string): string {
  return url.length > 90 ? `${url.slice(0, 87)}...` : url;
}

export async function crawlSite(input: URL, options: CrawlOptions = {}): Promise<CrawlOutcome> {
  const maxPages = Math.min(CRAWL_MAX_PAGES, options.maxPages ?? CRAWL_MAX_PAGES);
  const concurrency = Math.max(1, Math.min(8, options.concurrency ?? CRAWL_CONCURRENCY));
  const budgetMs = options.budgetMs ?? CRAWL_BUDGET_MS;
  const skipQuery = options.skipQuery !== false;
  const now = options.now ?? (() => Date.now());
  const started = now();
  const fetchOpts = { resolve: options.resolve, signal: options.signal };

  // The start page decides which host is crawled (after its redirects).
  const first = await fetchUrl(input, { ...fetchOpts, maxBytes: PAGE_MAX_BYTES, timeoutMs: 15_000 });
  if (!first.ok) return { ok: false, error: first.error ?? "The site couldn't be reached." };
  const baseUrl = new URL(first.finalUrl);
  baseUrl.hash = "";
  const host = baseUrl.host;

  let robots: Robots | null = null;
  let robotsTxt: CrawlSummary["robotsTxt"] = "missing";
  const robotsRes = await fetchUrl(new URL("/robots.txt", baseUrl), { ...fetchOpts, maxBytes: 512_000, timeoutMs: 10_000 });
  if (robotsRes.ok && robotsRes.status === 200) {
    robots = parseRobots(robotsRes.body);
    robotsTxt = "found";
  } else if (!robotsRes.ok || robotsRes.status >= 500) {
    robotsTxt = "error";
  }
  options.onStart?.({ baseUrl: baseUrl.href, robotsTxt });

  const queue: { url: string; depth: number }[] = [];
  const seen = new Set<string>();
  let skippedQuery = 0;
  let otherHosts = 0;
  let checked = 0;
  let included = 0;
  let stopped: CrawlSummary["stopped"] = "finished";

  const enqueue = (href: string, depth: number) => {
    const url = normalizePageUrl(href);
    if (!url) return;
    const parsed = new URL(url);
    if (parsed.host !== host) {
      otherHosts++;
      return;
    }
    if (seen.has(url)) return;
    if (FILE_EXTENSION.test(parsed.pathname)) return;
    if (skipQuery && parsed.search && url !== baseUrl.href) {
      skippedQuery++;
      seen.add(url);
      return;
    }
    seen.add(url);
    queue.push({ url, depth });
  };

  const record = (page: CrawledPage) => {
    checked++;
    if (page.verdict === "included") included++;
    options.onPage?.(page);
  };

  const visit = async (item: { url: string; depth: number }) => {
    const url = new URL(item.url);
    const path = `${url.pathname}${url.search}`;
    if (robots) {
      const forUs = explainRobots(robots, BOT_TOKEN, path);
      const forGoogle = explainRobots(robots, "googlebot", path);
      if (!forUs.allowed || !forGoogle.allowed) {
        const rule = (!forGoogle.allowed ? forGoogle : forUs).rule;
        record({ url: item.url, status: 0, verdict: "excluded", reason: `Blocked by robots.txt${rule ? ` (Disallow: ${rule.path})` : ""}`, depth: item.depth, ms: 0 });
        return;
      }
    }
    // The start page was already fetched.
    const res =
      item.url === baseUrl.href && item.depth === 0
        ? first
        : await fetchUrl(url, { ...fetchOpts, follow: false, maxBytes: PAGE_MAX_BYTES, timeoutMs: PAGE_TIMEOUT_MS });
    const ms = res.hops.length ? res.hops[res.hops.length - 1].ms : res.totalMs;
    if (!res.ok) {
      if (options.signal?.aborted) return;
      record({ url: item.url, status: res.status, verdict: "failed", reason: res.error ?? "The page couldn't be loaded.", depth: item.depth, ms });
      return;
    }
    const lastModified = res.headers["last-modified"] ?? null;
    const status = res.status;
    if (status >= 300 && status < 400) {
      const location = res.headers.location;
      let target: string | null = null;
      try {
        target = location ? new URL(location, url).href : null;
      } catch {
        target = null;
      }
      record({ url: item.url, status, verdict: "excluded", reason: target ? `Redirects to ${shortUrl(target)}` : "Redirects", depth: item.depth, ms });
      if (target) enqueue(target, item.depth);
      return;
    }
    if (status !== 200) {
      record({ url: item.url, status, verdict: status >= 400 ? "failed" : "excluded", reason: `Status ${status}`, depth: item.depth, ms });
      return;
    }
    const type = (res.headers["content-type"] ?? "").toLowerCase();
    if (type && !type.includes("html")) {
      record({ url: item.url, status, verdict: "excluded", reason: `Not a web page (${type.split(";")[0]})`, depth: item.depth, ms });
      return;
    }
    const page = readPage(res.body, item.url);
    const robotsHeader = headerRobots(res.headers["x-robots-tag"]);
    const rules = `${page.robots}, ${robotsHeader}`;
    if (!nofollow(rules)) for (const link of page.links) enqueue(link, item.depth + 1);
    if (noindex(rules)) {
      record({ url: item.url, status, verdict: "excluded", reason: `noindex (${robotsHeader && noindex(robotsHeader) ? "X-Robots-Tag header" : "robots meta tag"})`, lastModified, depth: item.depth, ms });
      return;
    }
    const canonical = page.canonical ? normalizePageUrl(page.canonical) : null;
    if (canonical && canonical !== item.url) {
      record({ url: item.url, status, verdict: "excluded", reason: `Canonical points to ${shortUrl(canonical)}`, lastModified, depth: item.depth, ms });
      enqueue(canonical, item.depth);
      return;
    }
    record({ url: item.url, status, verdict: "included", lastModified, depth: item.depth, ms });
  };

  enqueue(baseUrl.href, 0);
  let active = 0;
  // Addresses taken from the queue; each one records one page.
  let taken = 0;
  await new Promise<void>((resolve) => {
    const pump = () => {
      if (options.signal?.aborted) stopped = "cancelled";
      else if (now() - started > budgetMs) stopped = "time-limit";
      const halted = stopped !== "finished";
      while (!halted && active < concurrency && queue.length > 0) {
        if (taken >= maxPages) {
          stopped = "page-limit";
          break;
        }
        const item = queue.shift()!;
        taken++;
        active++;
        visit(item)
          .catch(() => record({ url: item.url, status: 0, verdict: "failed", reason: "The page couldn't be loaded.", depth: item.depth, ms: 0 }))
          .finally(() => {
            active--;
            pump();
          });
      }
      if (active === 0 && (queue.length === 0 || stopped !== "finished")) resolve();
    };
    pump();
  });
  return {
    ok: true,
    summary: { startUrl: input.href, baseUrl: baseUrl.href, checked, included, stopped, robotsTxt, skippedQuery, otherHosts },
  };
}
