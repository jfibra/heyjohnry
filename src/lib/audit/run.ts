/**
 * Runs one website audit: robots.txt, the page, then the side checks in
 * parallel (sitemap, links, images, caching, redirects, scripts), then the
 * checks and scores. PageSpeed Insights runs afterwards (addPageSpeed), so
 * the first result doesn't wait for it.
 *
 * Relative imports only, so node --test can run it against a local server.
 */
import { randomUUID } from "node:crypto";
import { checkWebRisk } from "../shortlinks/web-risk.ts";
import type { AuditFacts, RedirectProbe } from "./facts.ts";
import { AUDIT_USER_AGENT, fetchUrl, pool, type FetchResult } from "./net.ts";
import { parsePage, type PageFacts } from "./parse.ts";
import { isAllowed, parseRobots, type Robots } from "./robots.ts";
import { computeScores, sortChecks } from "./score.ts";
import { mobileChecks } from "./checks/mobile.ts";
import { securityChecks } from "./checks/security.ts";
import { seoChecks } from "./checks/seo.ts";
import { pagespeedChecks, speedChecks, vitalsOf } from "./checks/speed.ts";
import { detectAnalytics, detectChat, trustChecks, type ScriptCorpus } from "./checks/trust.ts";
import { runPageSpeed } from "./pagespeed.ts";
import type { AuditMode, AuditReport, Check, SocialPreview } from "./types.ts";
import { domainOf, isLocalTestTarget } from "./url.ts";

export const BOT_NAME = "HeyJohnryAuditBot";

const REGIONS: Record<string, string> = {
  syd1: "Sydney, Australia",
  sin1: "Singapore",
  hkg1: "Hong Kong",
  hnd1: "Tokyo, Japan",
  iad1: "Washington, D.C., USA",
  sfo1: "San Francisco, USA",
  fra1: "Frankfurt, Germany",
};

/** Where the server that fetched the page runs (Vercel sets VERCEL_REGION). */
export function regionName(region: string | undefined): string | null {
  return region ? (REGIONS[region] ?? region) : null;
}
const MAX_LINKS = 50;
const MAX_IMAGES = 20;
const MAX_SCRIPTS = 20;
const PROBE_BUDGET_MS = 12_000;

export type Progress = "checking" | "fetching" | "seo" | "speed" | "pagespeed";

export interface RunOptions {
  mode?: AuditMode;
  onProgress?: (step: Progress) => void;
  now?: Date;
  /** Skip PageSpeed (tests, or no key). */
  pagespeed?: boolean;
}

export type RunOutcome =
  | { ok: true; report: AuditReport; facts: AuditFacts; corpus: ScriptCorpus }
  | { ok: false; status: number; error: string };

const refuse = (status: number, error: string): RunOutcome => ({ ok: false, status, error });

async function loadRobots(origin: string, signal: AbortSignal): Promise<{ found: boolean; robots: Robots | null }> {
  const res = await fetchUrl(`${origin}/robots.txt`, { timeoutMs: 8_000, maxBytes: 512_000, signal });
  if (!res.ok || res.status < 200 || res.status >= 300) return { found: false, robots: null };
  if (/text\/html/i.test(res.headers["content-type"] ?? "") && /<html/i.test(res.body.slice(0, 500))) return { found: false, robots: null };
  return { found: true, robots: parseRobots(res.body) };
}

const pathWithQuery = (u: URL) => `${u.pathname}${u.search}`;

const sameUrl = (a: string, b: string) => {
  const norm = (s: string) => {
    try {
      const u = new URL(s.trim());
      return `${u.hostname.replace(/^www\./, "")}${u.pathname.replace(/\/+$/, "")}${u.search}`.toLowerCase();
    } catch {
      return s.trim().toLowerCase();
    }
  };
  return norm(a) === norm(b);
};

/** Pulls <loc> values out of a sitemap or sitemap index. */
export function sitemapLocs(xml: string): { index: boolean; locs: string[] } {
  const index = /<sitemapindex[\s>]/i.test(xml);
  const locs = [...xml.matchAll(/<loc>\s*(?:<!\[CDATA\[)?\s*([^<\]\s]+)\s*(?:\]\]>)?\s*<\/loc>/gi)].map((m) => m[1].replace(/&amp;/g, "&"));
  return { index, locs };
}

async function probeSitemap(origin: string, robotsSitemaps: string[], page: string, signal: AbortSignal): Promise<AuditFacts["sitemap"]> {
  const candidates = [...new Set([...robotsSitemaps.slice(0, 3), `${origin}/sitemap.xml`])];
  for (const candidate of candidates) {
    const res = await fetchUrl(candidate, { timeoutMs: 8_000, maxBytes: 10_000_000, signal });
    if (!res.ok || res.status !== 200 || !/<(urlset|sitemapindex)[\s>]/i.test(res.body.slice(0, 5000))) continue;
    const top = sitemapLocs(res.body);
    if (!top.index) return { url: res.finalUrl, containsPage: top.locs.some((l) => sameUrl(l, page)), urls: top.locs.length };
    // An index: look through the first few child sitemaps (pages before posts and products).
    const children = [...top.locs].sort((a, b) => Number(/page/i.test(b)) - Number(/page/i.test(a))).slice(0, 5);
    let urls = 0;
    let contains = false;
    await pool(children, 3, async (child) => {
      const r = await fetchUrl(child, { timeoutMs: 8_000, maxBytes: 10_000_000, signal });
      if (!r.ok || r.status !== 200) return;
      const { locs } = sitemapLocs(r.body);
      urls += locs.length;
      if (locs.some((l) => sameUrl(l, page))) contains = true;
    });
    return { url: res.finalUrl, containsPage: contains ? true : top.locs.length > children.length ? null : false, urls };
  }
  return { url: null, containsPage: null, urls: 0 };
}

async function probeLinks(page: PageFacts, signal: AbortSignal, internalOnly: boolean): Promise<NonNullable<AuditFacts["brokenLinks"]>> {
  const unique = [...new Map(page.links.map((l) => [l.href.replace(/#.*$/, ""), l])).values()];
  const internal = unique.filter((l) => l.internal).slice(0, 30);
  const external = internalOnly ? [] : unique.filter((l) => !l.internal).slice(0, MAX_LINKS - internal.length);
  const targets = [...internal, ...external].slice(0, MAX_LINKS);
  const broken: { url: string; status: string }[] = [];
  let unverified = 0;
  let checked = 0;
  await pool(targets, 8, async (link) => {
    if (signal.aborted) {
      unverified++;
      return;
    }
    let res = await fetchUrl(link.href, { method: "HEAD", timeoutMs: 6_000, signal });
    if (res.ok && [403, 405, 501].includes(res.status)) res = await fetchUrl(link.href, { headersOnly: true, timeoutMs: 6_000, signal });
    if (!res.ok) {
      if (/doesn't exist|no DNS/i.test(res.error ?? "")) {
        checked++;
        broken.push({ url: link.href, status: "domain not found" });
      } else unverified++;
      return;
    }
    if (res.status >= 500 && res.status !== 999 && !signal.aborted) {
      // A server error can be a hiccup or a refused HEAD: ask once more with GET before calling it broken.
      await new Promise((r) => setTimeout(r, 800));
      const again = await fetchUrl(link.href, { headersOnly: true, timeoutMs: 6_000, signal });
      if (again.ok) res = again;
    }
    if ([401, 403, 429, 999].includes(res.status) || (res.status >= 500 && signal.aborted)) {
      // Many sites refuse bots; that isn't proof the link is broken.
      unverified++;
      return;
    }
    checked++;
    if (res.status >= 400) broken.push({ url: link.href, status: String(res.status) });
  });
  return { checked, broken, unverified };
}

async function probeRedirect(from: string, finalUrl: URL, signal: AbortSignal): Promise<RedirectProbe> {
  const res = await fetchUrl(from, { headersOnly: true, timeoutMs: 6_000, signal });
  if (!res.ok) return { from, hops: 0, endsAt: null, ok: false, error: res.error };
  const end = new URL(res.finalUrl);
  return { from, hops: res.hops.length - 1, endsAt: res.finalUrl, ok: end.protocol === "https:" && end.hostname === finalUrl.hostname };
}

function socialPreview(page: PageFacts, finalUrl: string): SocialPreview {
  const u = new URL(finalUrl);
  const abs = (value: string | undefined) => {
    if (!value) return null;
    try {
      const url = new URL(value, finalUrl);
      return /^https?:$/.test(url.protocol) ? url.href : null;
    } catch {
      return null;
    }
  };
  return {
    url: finalUrl,
    host: u.hostname.replace(/^www\./, ""),
    title: page.title,
    description: page.metaDescription,
    ogTitle: page.og.title ?? null,
    ogDescription: page.og.description ?? null,
    ogImage: abs(page.og.image ?? page.og["image:url"] ?? page.og["image:secure_url"]),
    twitterCard: page.twitter.card ?? null,
    twitterTitle: page.twitter.title ?? null,
    twitterDescription: page.twitter.description ?? null,
    twitterImage: abs(page.twitter.image ?? page.twitter["image:src"]),
    siteName: page.og.site_name ?? null,
    favicon: page.favicon,
  };
}

/** Every check for these facts, in report order. */
export function allChecks(facts: AuditFacts, corpus: ScriptCorpus, mode: AuditMode): Check[] {
  if (mode === "meta") return sortChecks(seoChecks(facts, "meta"));
  return sortChecks([
    ...seoChecks(facts, "full"),
    ...speedChecks(facts),
    ...pagespeedChecks(facts),
    ...mobileChecks(facts),
    ...securityChecks(facts),
    ...trustChecks(facts, corpus),
  ]);
}

export function buildReport(base: Omit<AuditReport, "scores" | "checks" | "vitals">, facts: AuditFacts, corpus: ScriptCorpus): AuditReport {
  const checks = allChecks(facts, corpus, base.mode);
  const scores = computeScores(checks, base.mode === "meta" ? ["seo"] : undefined);
  return { ...base, scores, checks, ...(facts.pagespeed && base.mode === "full" ? { vitals: vitalsOf(facts.pagespeed) } : {}) };
}

export async function runAudit(url: URL, opts: RunOptions = {}): Promise<RunOutcome> {
  const mode = opts.mode ?? "full";
  const now = opts.now ?? new Date();
  const progress = opts.onProgress ?? (() => {});

  progress("checking");
  const risk = await checkWebRisk([url.href], { timeoutMs: 3_000 });
  if (risk.status === "unsafe") return refuse(422, "Google lists this address as unsafe (malware or phishing), so we won't open it.");

  const overall = AbortSignal.timeout(40_000);
  const origin = url.origin;
  const robotsFirst = await loadRobots(origin, overall);
  if (robotsFirst.robots && !isAllowed(robotsFirst.robots, BOT_NAME, pathWithQuery(url))) {
    return refuse(403, `This site's robots.txt asks bots like ours (${BOT_NAME}) not to visit this page, so we didn't check it.`);
  }

  progress("fetching");
  const res: FetchResult = await fetchUrl(url, { allowInvalidCert: true, timeoutMs: 15_000, maxBytes: 5_000_000, signal: overall });
  if (!res.ok) return refuse(502, res.error ?? "We couldn't load that page.");
  if (res.status >= 400) return refuse(502, `The page answered with status ${res.status}${res.status === 404 ? " (not found)" : res.status === 403 ? " (forbidden: the site may block automated visits)" : ""}, so there's nothing to audit. Check the address.`);
  const type = res.headers["content-type"] ?? "";
  if (type && !/html|xml/i.test(type)) return refuse(422, `That address returns ${type.split(";")[0]}, not a web page.`);

  const finalUrl = new URL(res.finalUrl);
  // Redirected to another host: that host's robots.txt decides.
  let robots = robotsFirst;
  if (finalUrl.origin !== origin) {
    robots = await loadRobots(finalUrl.origin, overall);
    if (robots.robots && !isAllowed(robots.robots, BOT_NAME, pathWithQuery(finalUrl))) {
      return refuse(403, `This site's robots.txt asks bots like ours (${BOT_NAME}) not to visit this page, so we didn't check it.`);
    }
  }

  // One slow answer can be a cache miss: measure once more and keep the faster.
  let serverMs = res.serverMs;
  if (serverMs !== null && serverMs > 600 && mode === "full") {
    const again = await fetchUrl(finalUrl, { headersOnly: true, timeoutMs: 8_000, signal: overall });
    if (again.ok && again.serverMs !== null && again.status < 400) serverMs = Math.min(serverMs, again.serverMs);
  }

  progress("seo");
  const page = parsePage(res.body, res.finalUrl);
  const probe = AbortSignal.any([overall, AbortSignal.timeout(PROBE_BUDGET_MS)]);
  const full = mode === "full";

  const sameSite = (src: string) => domainOf(src) === domainOf(finalUrl);
  // Tests auditing a local server never reach out to other sites.
  const localTest = isLocalTestTarget(finalUrl);
  const scriptSrcs = page.scripts.map((s) => s.src).filter((s): s is string => !!s);
  const imageUrls = [...new Set(page.images.map((i) => i.src).filter((s): s is string => !!s && /^https?:/.test(s) && (!localTest || sameSite(s))))].slice(0, MAX_IMAGES);
  const assetUrls = [...page.stylesheetsInHead.slice(0, 3), ...scriptSrcs.filter(sameSite).slice(0, 3)];

  const finalRisk = finalUrl.href !== url.href ? checkWebRisk([finalUrl.href], { timeoutMs: 3_000 }) : Promise.resolve(risk);
  const [sitemap, brokenLinks, images, assets, httpRedirect, wwwRedirect, scriptBodies, riskAfter] = await Promise.all([
    full ? probeSitemap(finalUrl.origin, robots.robots?.sitemaps ?? [], res.finalUrl, probe) : Promise.resolve({ url: null, containsPage: null, urls: 0 }),
    full ? probeLinks(page, probe, localTest) : Promise.resolve(null),
    full
      ? pool(imageUrls, 6, async (src) => {
          const r = await fetchUrl(src, { method: "HEAD", timeoutMs: 6_000, signal: probe });
          const length = Number(r.headers["content-length"] ?? NaN);
          return { url: r.finalUrl || src, contentType: r.ok && r.status < 400 ? (r.headers["content-type"] ?? null) : null, bytes: Number.isFinite(length) ? length : null, cacheControl: r.headers["cache-control"] ?? null };
        })
      : Promise.resolve([]),
    full
      ? pool(assetUrls, 6, async (src) => {
          const r = await fetchUrl(src, { method: "HEAD", timeoutMs: 6_000, signal: probe });
          const asset: { url: string; cacheControl: string | null } | null = r.ok && r.status < 400 ? { url: src, cacheControl: r.headers["cache-control"] ?? null } : null;
          return asset;
        })
      : Promise.resolve([]),
    full && finalUrl.protocol === "https:" ? probeRedirect(`http://${finalUrl.host}${pathWithQuery(finalUrl)}`, finalUrl, probe) : Promise.resolve(null),
    full && !/^localhost$|^127\./.test(finalUrl.hostname)
      ? probeRedirect(`https://${finalUrl.hostname.startsWith("www.") ? finalUrl.hostname.slice(4) : `www.${finalUrl.hostname}`}${pathWithQuery(finalUrl)}`, finalUrl, probe)
      : Promise.resolve(null),
    full
      ? pool(scriptSrcs.filter(sameSite).slice(0, MAX_SCRIPTS), 6, async (src) => {
          const r = await fetchUrl(src, { timeoutMs: 6_000, maxBytes: 1_500_000, signal: probe });
          return r.ok && r.status < 400 ? r.body : "";
        })
      : Promise.resolve([]),
    finalRisk,
  ]);
  if (riskAfter.status === "unsafe") return refuse(422, "Google lists the page this address redirects to as unsafe (malware or phishing), so we won't show it.");
  progress("speed");

  const corpus: ScriptCorpus = { srcs: scriptSrcs, code: `${page.inlineScriptText}\n${scriptBodies.join("\n")}` };
  const imageAssets = images.filter((i) => i.contentType).slice(0, 2).map((i) => ({ url: i.url, cacheControl: i.cacheControl }));
  const googlebot = robots.robots ? isAllowed(robots.robots, "Googlebot", pathWithQuery(finalUrl)) : null;

  const facts: AuditFacts = {
    url: url.href,
    finalUrl: res.finalUrl,
    status: res.status,
    headers: res.headers,
    hops: res.hops,
    serverMs,
    measuredFrom: regionName(process.env.VERCEL_REGION),
    transferBytes: res.transferBytes,
    htmlBytes: res.bodyBytes,
    certificate: res.certificate,
    page,
    robots: { found: robots.found, allowsGooglebot: googlebot, sitemaps: robots.robots?.sitemaps ?? [] },
    sitemap,
    brokenLinks,
    images: images.map(({ url: u, contentType, bytes }) => ({ url: u, contentType, bytes })),
    assets: [...assets.filter((a): a is { url: string; cacheControl: string | null } => !!a), ...imageAssets],
    httpRedirect,
    wwwRedirect: wwwRedirect && /doesn't exist|no DNS/i.test(wwwRedirect.error ?? "") ? null : wwwRedirect,
    webRisk: riskAfter.status === "safe" && risk.status === "safe" ? "safe" : "unchecked",
    analytics: [],
    chat: [],
    pagespeed: null,
    now,
  };
  facts.analytics = detectAnalytics(corpus);
  facts.chat = detectChat(page, corpus);

  const report = buildReport(
    {
      id: randomUUID(),
      url: url.href,
      finalUrl: res.finalUrl,
      domain: domainOf(finalUrl),
      createdAt: now.toISOString(),
      mode,
      preview: socialPreview(page, res.finalUrl),
      pagespeed: mode === "full" && opts.pagespeed !== false ? "pending" : "unavailable",
    },
    facts,
    corpus,
  );
  return { ok: true, report, facts, corpus };
}

/** Adds Google PageSpeed results and re-scores. */
export async function addPageSpeed(report: AuditReport, facts: AuditFacts, corpus: ScriptCorpus): Promise<AuditReport> {
  const outcome = await runPageSpeed(report.finalUrl);
  if (!outcome.facts) return { ...report, pagespeed: "unavailable", pagespeedNote: outcome.note };
  facts.pagespeed = outcome.facts;
  const { scores, checks, vitals, ...base } = report;
  void scores;
  void checks;
  void vitals;
  return buildReport({ ...base, pagespeed: "done", pagespeedNote: undefined }, facts, corpus);
}

export { AUDIT_USER_AGENT };
