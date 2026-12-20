/**
 * Broken link checker. Crawls up to 100 pages of one site with crawlSite
 * (same host, robots.txt, at most 2 requests a second, stops at a 429 or
 * 503), collects every link on those pages and checks each address once:
 *
 * - pages the crawl visited count as checked, following their redirects;
 * - every other address (other sites, files, pages past the limit) gets a
 *   HEAD request, or GET when HEAD is refused, paced at 2 requests a second
 *   per site, at most LINK_CHECK_MAX of them;
 * - a site that answers 429 or 503 isn't asked again in that run;
 * - answers that often mean "no bots" (401, 403, 429, 999, 503) are listed as
 *   "couldn't check", not as broken.
 *
 * Plain TypeScript with relative imports, so it can be unit tested.
 */
import { fetchUrl, type FetchResult, type Resolve } from "../audit/net.ts";
import { BUSY_STATUS, crawlSite, normalizePageUrl, type CrawledPage, type CrawlSummary } from "./crawl.ts";
import { createPacer, siteOf, type Pacer } from "./pacer.ts";
import type { LinkCheckSummary, LinkResult, LinkSource, LinkState } from "./link-report.ts";

export type { LinkCheckSummary, LinkResult, LinkSource, LinkState };

export const BROKEN_MAX_PAGES = 100;
export const LINK_CHECK_MAX = 300;
export const LINK_CHECK_CONCURRENCY = 6;
/** The crawl gets this long; link checks run until the total budget. */
export const BROKEN_CRAWL_BUDGET_MS = 150_000;
export const BROKEN_TOTAL_BUDGET_MS = 270_000;
export const LINK_TIMEOUT_MS = 8_000;
const MAX_SOURCES = 25;

export interface LinkCheckOptions {
  /** Also check links to other sites (default true). */
  checkOtherSites?: boolean;
  maxPages?: number;
  maxChecks?: number;
  concurrency?: number;
  crawlBudgetMs?: number;
  budgetMs?: number;
  signal?: AbortSignal;
  pacer?: Pacer;
  resolve?: Resolve;
  now?: () => number;
  onStart?: (info: { baseUrl: string; robotsTxt: CrawlSummary["robotsTxt"] }) => void;
  onPage?: (page: CrawledPage) => void;
  onChecking?: (total: number) => void;
  onProgress?: (checked: number, total: number) => void;
  /** Each broken or unchecked link, as soon as it's known. */
  onLink?: (link: LinkResult) => void;
}

export type LinkCheckOutcome = { ok: true; summary: LinkCheckSummary; links: LinkResult[] } | { ok: false; error: string };

/** What an answer means for a link: works, broken, or couldn't be checked. */
export function classifyLink(res: FetchResult): { state: LinkState; status: number; note: string } {
  if (!res.ok) {
    const error = res.error ?? "";
    if (/doesn't exist|no DNS/i.test(error)) return { state: "broken", status: 0, note: "Domain not found" };
    if (/redirects in a loop/i.test(error)) return { state: "broken", status: res.status, note: "Redirect loop" };
    if (/redirects more than|redirects too many/i.test(error)) return { state: "broken", status: res.status, note: "Too many redirects" };
    if (/took too long/i.test(error)) return { state: "unverified", status: 0, note: `No answer within ${LINK_TIMEOUT_MS / 1000} seconds` };
    return { state: "unverified", status: res.status, note: error.replace(/\.$/, "") || "The request failed" };
  }
  const status = res.status;
  if (status < 400) return { state: "ok", status, note: "" };
  if (status === 401) return { state: "unverified", status, note: "Needs a login (401)" };
  if (status === 403 || status === 999) return { state: "unverified", status, note: `Refuses automated checks (${status})` };
  if (status === 429) return { state: "unverified", status, note: "Asked to slow down (429)" };
  if (status === 503) return { state: "unverified", status, note: "Unavailable or asked to slow down (503)" };
  if (status === 404) return { state: "broken", status, note: "Not found (404)" };
  if (status === 410) return { state: "broken", status, note: "Gone (410)" };
  if (status >= 500) return { state: "broken", status, note: `Server error (${status})` };
  return { state: "broken", status, note: `Error ${status}` };
}

/** The verdict for a page the crawl visited (or null when the link must be checked separately). */
function fromCrawl(page: CrawledPage): { state: LinkState; status: number; note: string } | "robots" | null {
  if (page.reason?.startsWith("Blocked by robots.txt")) return "robots";
  if (page.status === 0) return { state: "unverified", status: 0, note: (page.reason ?? "The page couldn't be loaded").replace(/\.$/, "") };
  return classifyLink({ ok: true, status: page.status } as FetchResult);
}

export async function checkSiteLinks(input: URL, options: LinkCheckOptions = {}): Promise<LinkCheckOutcome> {
  const now = options.now ?? (() => Date.now());
  const started = now();
  const pace = options.pacer ?? createPacer();
  const checkOtherSites = options.checkOtherSites !== false;
  const signal = options.signal;

  const links = new Map<string, { sources: LinkSource[]; pages: Set<string> }>();
  const pages = new Map<string, CrawledPage>();
  const crawl = await crawlSite(input, {
    maxPages: options.maxPages ?? BROKEN_MAX_PAGES,
    budgetMs: options.crawlBudgetMs ?? BROKEN_CRAWL_BUDGET_MS,
    skipQuery: true,
    signal,
    pacer: pace,
    resolve: options.resolve,
    now: options.now,
    onStart: options.onStart,
    onPage: (page) => {
      pages.set(page.url, page);
      options.onPage?.(page);
    },
    onLinks: (pageUrl, found) => {
      for (const link of found) {
        const key = normalizePageUrl(link.href);
        if (!key) continue;
        let entry = links.get(key);
        if (!entry) links.set(key, (entry = { sources: [], pages: new Set() }));
        if (entry.pages.has(pageUrl)) continue;
        entry.pages.add(pageUrl);
        if (entry.sources.length < MAX_SOURCES) entry.sources.push({ page: pageUrl, text: link.text });
      }
    },
  });
  if (!crawl.ok) return crawl;

  const base = new URL(crawl.summary.baseUrl);
  const busySites = new Set<string>();
  if (crawl.summary.stopped === "site-busy") busySites.add(siteOf(base));

  const verdicts = new Map<string, { state: LinkState; status: number; note: string }>();
  const asResult = (url: string, verdict: { state: LinkState; status: number; note: string }): LinkResult => {
    const entry = links.get(url)!;
    return {
      url,
      internal: new URL(url).host === base.host,
      state: verdict.state as LinkResult["state"],
      status: verdict.status,
      note: verdict.note,
      sources: entry.sources,
      sourceCount: entry.pages.size,
    };
  };
  const settle = (url: string, verdict: { state: LinkState; status: number; note: string }) => {
    verdicts.set(url, verdict);
    if (verdict.state !== "ok") options.onLink?.(asResult(url, verdict));
  };
  let blockedByRobots = 0;
  const toCheck: string[] = [];

  for (const url of links.keys()) {
    const parsed = new URL(url);
    const internal = parsed.host === base.host;
    if (!internal && !checkOtherSites) continue;
    if (internal) {
      // Follow the crawl's redirects to the page they end on.
      let page = pages.get(url);
      for (let hops = 0; page?.location && hops < 10; hops++) {
        const next = normalizePageUrl(page.location);
        const target = next ? pages.get(next) : undefined;
        if (!target) break;
        page = target;
      }
      if (page && !(page.location && page.status >= 300 && page.status < 400)) {
        const verdict = fromCrawl(page);
        if (verdict === "robots") blockedByRobots++;
        else if (verdict) settle(url, verdict);
        continue;
      }
      if (crawl.isBlocked(parsed)) {
        blockedByRobots++;
        continue;
      }
    }
    toCheck.push(url);
  }
  // Same-site addresses first: those are the links you can fix.
  toCheck.sort((a, b) => Number(new URL(b).host === base.host) - Number(new URL(a).host === base.host));

  const total = Math.min(toCheck.length, options.maxChecks ?? LINK_CHECK_MAX);
  let checksStopped: LinkCheckSummary["checksStopped"] = toCheck.length > total ? "link-limit" : "finished";
  const queue = toCheck.slice(0, total);
  let checked = 0;
  let notChecked = toCheck.length - total;
  options.onChecking?.(total);

  const busy = (status: number) => BUSY_STATUS.has(status);
  /** null: not checked, because the site asked to slow down. */
  const checkOne = async (url: string) => {
    const parsed = new URL(url);
    if (busySites.has(siteOf(parsed))) return null;
    const opts = { timeoutMs: LINK_TIMEOUT_MS, maxRedirects: 10, signal, resolve: options.resolve, beforeRequest: (u: URL) => pace(u, signal) };
    let res = await fetchUrl(parsed, { ...opts, method: "HEAD" });
    // Some servers refuse or mishandle HEAD: ask with GET (headers only) before judging.
    if (res.ok && ([403, 405, 501].includes(res.status) || (res.status >= 500 && !busy(res.status)))) {
      res = await fetchUrl(parsed, { ...opts, headersOnly: true });
    }
    if (res.ok && busy(res.status)) {
      busySites.add(siteOf(parsed));
      busySites.add(siteOf(new URL(res.finalUrl)));
    }
    return classifyLink(res);
  };

  await new Promise<void>((resolve) => {
    let active = 0;
    const pump = () => {
      while (active < (options.concurrency ?? LINK_CHECK_CONCURRENCY) && queue.length > 0) {
        if (signal?.aborted) checksStopped = "cancelled";
        else if (now() - started > (options.budgetMs ?? BROKEN_TOTAL_BUDGET_MS)) checksStopped = "time-limit";
        if (checksStopped === "cancelled" || checksStopped === "time-limit") {
          notChecked += queue.length;
          queue.length = 0;
          break;
        }
        const url = queue.shift()!;
        active++;
        checkOne(url)
          .then((verdict) => {
            if (verdict) settle(url, verdict);
            else notChecked++;
          })
          .catch(() => settle(url, { state: "unverified", status: 0, note: "The request failed" }))
          .finally(() => {
            active--;
            checked++;
            options.onProgress?.(checked, total);
            pump();
          });
      }
      if (active === 0 && queue.length === 0) resolve();
    };
    pump();
  });

  const results: LinkResult[] = [];
  let ok = 0;
  for (const [url, verdict] of verdicts) {
    if (verdict.state === "ok") {
      ok++;
      continue;
    }
    results.push(asResult(url, verdict));
  }
  results.sort((a, b) => Number(b.internal) - Number(a.internal) || b.sourceCount - a.sourceCount || a.url.localeCompare(b.url));

  return {
    ok: true,
    links: results,
    summary: {
      baseUrl: base.href,
      robotsTxt: crawl.summary.robotsTxt,
      // Addresses robots.txt kept us out of weren't read.
      pagesCrawled: [...pages.values()].filter((p) => !p.reason?.startsWith("Blocked by robots.txt")).length,
      crawlStopped: crawl.summary.stopped,
      linksFound: links.size,
      ok,
      broken: results.filter((r) => r.state === "broken").length,
      unverified: results.filter((r) => r.state === "unverified").length,
      blockedByRobots,
      notChecked,
      busySites: [...busySites].sort(),
      checksStopped,
      checkOtherSites,
    },
  };
}
