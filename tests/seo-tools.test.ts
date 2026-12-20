/**
 * Part B batch 1: robots.txt generator and tester, XML sitemap generator
 * (crawler and XML) and redirect checker. Network tests use a local server,
 * which the audit's fetcher reaches only in test mode (AUDIT_ALLOW_LOCAL=1,
 * non-standard port), and DNS stubs, so nothing depends on the internet.
 */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import {
  AI_CRAWLERS,
  AI_TRAINING_TOKENS,
  PRESETS,
  buildRobots,
  checkConfig,
  checkRobots,
  originOf,
  pathOf,
  presetById,
} from "../src/lib/seo-tools/robots-builder.ts";
import { explainRobots, isAllowed, parseRobots } from "../src/lib/audit/robots.ts";
import { buildSitemapXml, escapeXml, lastmodDate } from "../src/lib/seo-tools/sitemap-xml.ts";
import { findMetaRefresh, hopChange, redirectKind, redirectNotes, type RedirectResult } from "../src/lib/seo-tools/redirects.ts";
import { busyMessage, crawlSite, headerRobots, readPage, type CrawledPage } from "../src/lib/seo-tools/crawl.ts";
import { createPacer, siteOf } from "../src/lib/seo-tools/pacer.ts";
import { fetchUrl, type Resolve } from "../src/lib/audit/net.ts";

const robotsOf = (id: string, origin = "https://shop.example") => parseRobots(buildRobots(presetById(id)!.build(origin)));

// --- robots.txt matching (Google's documented precedence examples) ---------

test("longest matching rule wins, Allow wins a tie, $ anchors the end (Google's examples)", () => {
  const cases: [string, string, boolean][] = [
    ["allow: /p\ndisallow: /", "/page", true],
    ["allow: /folder\ndisallow: /folder", "/folder/page", true],
    ["allow: /page\ndisallow: /*.htm", "/page.htm", false],
    ["allow: /page\ndisallow: /*.ph", "/page.php5", true],
    ["allow: /$\ndisallow: /", "/", true],
    ["allow: /$\ndisallow: /", "/page.htm", false],
  ];
  for (const [rules, path, allowed] of cases) {
    assert.equal(isAllowed(parseRobots(`user-agent: *\n${rules}`), "Googlebot", path), allowed, `${rules.replace("\n", " | ")} → ${path}`);
  }
});

test("the most specific user agent's groups apply, merged when the name repeats", () => {
  const robots = parseRobots("User-agent: *\nDisallow: /\n\nUser-agent: Googlebot\nDisallow: /a\n\nUser-agent: googlebot\nDisallow: /b\n\nUser-agent: Googlebot-Image\nDisallow: /img");
  assert.equal(isAllowed(robots, "Googlebot", "/"), true);
  assert.equal(isAllowed(robots, "Googlebot", "/a"), false);
  assert.equal(isAllowed(robots, "Googlebot", "/b"), false, "both googlebot groups apply");
  assert.equal(isAllowed(robots, "Googlebot-Image", "/a"), true, "googlebot-image has its own group");
  assert.equal(isAllowed(robots, "Googlebot-Image", "/img/1.png"), false);
  assert.equal(isAllowed(robots, "Bingbot", "/"), false, "others fall back to *");
  const d = explainRobots(robots, "Googlebot", "/b/page");
  assert.deepEqual([d.allowed, d.agent, d.rule?.path, d.rule?.line], [false, "googlebot", "/b", 8]);
  assert.deepEqual(explainRobots(parseRobots("User-agent: Bingbot\nDisallow: /"), "Googlebot", "/x"), { allowed: true, agent: null, rule: null });
});

// --- presets ----------------------------------------------------------------

test("presets: allow all, block everything and block AI training", () => {
  assert.equal(isAllowed(robotsOf("allow-all"), "Googlebot", "/any/page"), true);
  assert.equal(isAllowed(robotsOf("block-all"), "Googlebot", "/"), false);
  assert.equal(buildRobots(presetById("allow-all")!.build("https://shop.example")), "User-agent: *\nDisallow:\n\nSitemap: https://shop.example/sitemap.xml\n");
  const ai = robotsOf("block-ai");
  for (const token of ["GPTBot", "ClaudeBot", "Google-Extended", "Applebot-Extended", "CCBot", "meta-externalagent"]) {
    assert.equal(isAllowed(ai, token, "/"), false, `${token} is blocked`);
  }
  for (const token of ["Googlebot", "Bingbot", "OAI-SearchBot", "Claude-SearchBot", "PerplexityBot", "Applebot"]) {
    assert.equal(isAllowed(ai, token, "/blog/post"), true, `${token} stays allowed`);
  }
});

test("WordPress preset matches WordPress's own robots.txt", () => {
  assert.equal(
    buildRobots(presetById("wordpress")!.build("https://blog.example")),
    "User-agent: *\nDisallow: /wp-admin/\nAllow: /wp-admin/admin-ajax.php\n\nSitemap: https://blog.example/wp-sitemap.xml\n",
  );
  const wp = robotsOf("wordpress");
  assert.equal(isAllowed(wp, "Googlebot", "/wp-admin/options.php"), false);
  assert.equal(isAllowed(wp, "Googlebot", "/wp-admin/admin-ajax.php"), true);
  assert.equal(isAllowed(wp, "Googlebot", "/2026/12/hello-world/"), true);
});

test("Shopify preset keeps checkout, cart, account and sorted collections out", () => {
  const shop = robotsOf("shopify");
  const blocked = ["/checkout", "/checkouts/abc", "/cart/", "/account", "/account/orders", "/admin", "/orders/1", "/collections/shoes?sort_by=price", "/collections/all?filter.v=1&filter.p=2", "/?preview_theme_id=12"];
  const allowed = ["/", "/products/red-shoe", "/collections/shoes", "/account/login", "/pages/about", "/blogs/news/sale"];
  for (const path of blocked) assert.equal(isAllowed(shop, "Googlebot", path), false, `${path} blocked`);
  for (const path of allowed) assert.equal(isAllowed(shop, "Googlebot", path), true, `${path} allowed`);
});

test("every preset builds a file with no errors", () => {
  for (const preset of PRESETS) {
    const config = preset.build("https://example.com");
    const errors = [...checkConfig(config), ...checkRobots(buildRobots(config))].filter((n) => n.severity === "error");
    assert.deepEqual(errors, [], preset.id);
  }
});

test("AI crawler list: unique names, official sources, training ones in the preset", () => {
  const tokens = AI_CRAWLERS.map((c) => c.token.toLowerCase());
  assert.equal(new Set(tokens).size, tokens.length);
  for (const c of AI_CRAWLERS) assert.match(c.source, /^https:\/\/(developers\.openai\.com|support\.claude\.com|developers\.google\.com|support\.apple\.com|developers\.facebook\.com|commoncrawl\.org|docs\.perplexity\.ai)\//, c.token);
  assert.deepEqual(AI_TRAINING_TOKENS, ["GPTBot", "ClaudeBot", "Google-Extended", "Applebot-Extended", "meta-externalagent", "CCBot"]);
});

// --- building and checking ---------------------------------------------------

test("buildRobots writes groups, crawl-delay and sitemaps, one directive per line", () => {
  const text = buildRobots({
    header: "Made for example.com",
    groups: [
      { agents: ["Googlebot\nDisallow: /", " "], rules: [{ type: "disallow", path: "/tmp/\r\nAllow: /" }, { type: "allow", path: "  " }] },
      { agents: ["Bingbot"], rules: [], crawlDelay: 5.4 },
      { agents: [""], rules: [{ type: "disallow", path: "/" }] },
    ],
    sitemaps: ["https://example.com/sitemap.xml", ""],
  });
  assert.equal(text, "# Made for example.com\n\nUser-agent: Googlebot Disallow: /\nDisallow: /tmp/ Allow: /\n\nUser-agent: Bingbot\nDisallow:\nCrawl-delay: 5\n\nSitemap: https://example.com/sitemap.xml\n");
});

test("checkRobots flags the mistakes that hide pages or get ignored", () => {
  const notes = checkRobots("Disallow: /early\nUser-agent: *\nDisallow: /\nNoindex: /x\nDisallow: private\nSitemap: /sitemap.xml\nCrawl-delay: 10\nthis line is junk");
  const text = notes.map((n) => `${n.severity}:${n.line ?? "-"}`);
  assert.deepEqual(text, ["error:1", "warning:4", "warning:5", "error:6", "info:7", "warning:8", "warning:-"]);
  assert.match(notes.at(-1)!.message, /blocks every crawler from the whole site/);
  assert.deepEqual(checkRobots("User-agent: *\nDisallow:\nSitemap: https://example.com/sitemap.xml\n"), []);
  assert.match(checkRobots(`User-agent: *\n${"Disallow: /a-long-path-to-pad-the-file\n".repeat(14_000)}`)[0].message, /only the first 500 KiB/);
});

test("checkConfig: missing agents, relative paths, repeated agents, bad sitemap", () => {
  const notes = checkConfig({
    groups: [
      { agents: ["GPTBot"], rules: [{ type: "disallow", path: "admin" }] },
      { agents: ["gptbot"], rules: [] },
    ],
    sitemaps: ["sitemap.xml"],
  });
  assert.deepEqual(
    notes.map((n) => n.severity),
    ["warning", "info", "error"],
  );
  assert.equal(checkConfig({ groups: [{ agents: [" "], rules: [] }], sitemaps: [] })[0].severity, "error");
});

test("pathOf and originOf accept what people type", () => {
  assert.equal(pathOf("https://example.com/blog/post?x=1#top"), "/blog/post?x=1");
  assert.equal(pathOf("example.com/a"), "/a");
  assert.equal(pathOf("/private/file.pdf#p2"), "/private/file.pdf");
  assert.equal(pathOf(""), "/");
  assert.equal(originOf("Example.com/page"), "https://example.com");
  assert.equal(originOf("http://shop.example.ph:8080/x"), "http://shop.example.ph:8080");
  assert.equal(originOf("ftp://example.com"), "");
  assert.equal(originOf("not a site"), "");
});

// --- sitemap.xml -------------------------------------------------------------

test("sitemap XML: escaped addresses, no duplicates, lastmod only when asked", () => {
  assert.equal(escapeXml(`a&b<c>"d'`), "a&amp;b&lt;c&gt;&quot;d&apos;");
  assert.equal(lastmodDate("Tue, 01 Dec 2026 08:00:00 GMT"), "2026-12-01");
  assert.equal(lastmodDate("yesterday"), null);
  const entries = [
    { url: "https://example.com/", lastmod: "Tue, 01 Dec 2026 08:00:00 GMT" },
    { url: "https://example.com/search?q=a&page=2" },
    { url: "https://example.com/" },
  ];
  assert.equal(
    buildSitemapXml(entries),
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>https://example.com/</loc>\n  </url>\n  <url>\n    <loc>https://example.com/search?q=a&amp;page=2</loc>\n  </url>\n</urlset>\n',
  );
  assert.match(buildSitemapXml(entries, { lastmod: true }), /<loc>https:\/\/example\.com\/<\/loc>\n {4}<lastmod>2026-12-01<\/lastmod>/);
});

// --- redirect notes ----------------------------------------------------------

test("redirect kinds and what each hop changes", () => {
  assert.deepEqual([301, 308, 302, 303, 307, 200].map(redirectKind), ["permanent", "permanent", "temporary", "temporary", "temporary", "other"]);
  assert.deepEqual(hopChange("http://example.com/a", "https://example.com/a"), ["http → https"]);
  assert.deepEqual(hopChange("https://example.com/a", "https://www.example.com/a/"), ["adds www", "adds a trailing slash"]);
  assert.deepEqual(hopChange("https://www.example.com/About", "https://example.com/about?ref=x"), ["removes www", "changes letter case", "changes the query string"]);
  assert.deepEqual(hopChange("https://old.example/a", "https://new.example/b"), ["new domain (new.example)", "new path"]);
});

const hop = (url: string, status: number, location: string | null = null) => ({ url, status, location, headers: {}, ms: 10 });

test("redirect notes: chains, temporary moves, https to http, error pages, meta refresh", () => {
  const chain: RedirectResult = {
    url: "http://example.com/",
    agent: "bot",
    finalUrl: "http://www.example.com/home",
    hops: [hop("http://example.com/", 301, "https://example.com/"), hop("https://example.com/", 302, "http://www.example.com/"), hop("http://www.example.com/", 301, "/home"), hop("http://www.example.com/home", 200)],
    metaRefresh: { url: "https://example.org/", seconds: 0 },
  };
  const notes = redirectNotes(chain);
  assert.deepEqual(
    notes.map((n) => n.level),
    ["warning", "warning", "warning", "info", "good"],
  );
  const all = notes.map((n) => n.text).join(" ");
  assert.match(all, /3 redirects in a row\./);
  assert.match(all, /from https back to http/);
  assert.match(all, /meta refresh to https:\/\/example\.org\/ after 0 seconds/);
  const dead = redirectNotes({ url: "https://a.example/", agent: "bot", finalUrl: "https://a.example/x", hops: [hop("https://a.example/", 301, "/x"), hop("https://a.example/x", 404)] });
  assert.equal(dead[0].level, "critical");
  assert.match(dead[0].text, /404 Not Found/);
  const direct = redirectNotes({ url: "https://a.example/", agent: "bot", finalUrl: "https://a.example/", hops: [hop("https://a.example/", 200)] });
  assert.deepEqual(direct.map((n) => n.text), ["No redirect: the address answers 200 OK directly."]);
});

test("meta refresh targets are found and resolved", () => {
  assert.deepEqual(findMetaRefresh('<meta http-equiv="refresh" content="0; url=/new">', "https://a.example/old"), { url: "https://a.example/new", seconds: 0 });
  assert.deepEqual(findMetaRefresh("<META HTTP-EQUIV=Refresh CONTENT='5;URL=https://b.example/'>", "https://a.example/"), { url: "https://b.example/", seconds: 5 });
  assert.equal(findMetaRefresh('<meta http-equiv="refresh" content="30">', "https://a.example/"), null, "a reload is not a redirect");
  assert.equal(findMetaRefresh('<meta name="description" content="0; url=/x">', "https://a.example/"), null);
});

// --- page reading ------------------------------------------------------------

test("readPage finds links, canonical and robots meta; headerRobots keeps Googlebot's rules", () => {
  const page = readPage(
    `<base href="/docs/"><link rel="Canonical" href="intro"><meta name="robots" content="NOINDEX, follow"><meta name="otherbot" content="nofollow">
     <a href="a">A <b>link</b></a><a href="#top">top</a><a href="mailto:x@example.com">mail</a><a href="https://other.example/" aria-label="Other site"><img src="o.png"></a><map><area href="/map" alt="Map"></map>`,
    "https://site.example/start",
  );
  assert.deepEqual(page.links, [
    { href: "https://site.example/docs/a", text: "A link" },
    { href: "https://other.example/", text: "Other site" },
    { href: "https://site.example/map", text: "Map" },
  ]);
  assert.equal(page.canonical, "https://site.example/docs/intro");
  assert.equal(page.robots, "noindex, follow");
  assert.equal(headerRobots("noindex"), "noindex");
  assert.equal(headerRobots("otherbot: noindex, nofollow"), "");
  assert.equal(headerRobots("googlebot: noindex, otherbot: nofollow"), "noindex");
  assert.equal(headerRobots("max-snippet: 20, noarchive"), "max-snippet: 20, noarchive");
});

// --- network: local test site --------------------------------------------------

let server: Server;
let base = "";
/** Request arrival times by path, for the pacing test. */
const arrivals: { path: string; at: number }[] = [];
/** The crawler tests that aren't about pacing don't wait between requests. */
const noWait = async () => {};
const previousAllowLocal = process.env.AUDIT_ALLOW_LOCAL;
const page = (body: string, head = "") => `<!doctype html><html><head><title>t</title>${head}</head><body>${body}</body></html>`;

before(async () => {
  process.env.AUDIT_ALLOW_LOCAL = "1";
  server = createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://local.test");
    arrivals.push({ path: url.pathname, at: performance.now() });
    const html = (status: number, body: string, headers: Record<string, string> = {}) => {
      res.writeHead(status, { "Content-Type": "text/html; charset=utf-8", ...headers });
      res.end(body);
    };
    const hopTo = (status: number, location: string) => {
      res.writeHead(status, { Location: location, "X-Hop": url.pathname });
      res.end();
    };
    switch (url.pathname) {
      case "/robots.txt":
        res.writeHead(200, { "Content-Type": "text/plain" });
        return res.end("User-agent: *\nDisallow: /blocked/\n");
      case "/":
        return html(
          200,
          page(
            `<a href="/a">a</a><a href="/b">b</a><a href="/c?sort=1">c</a><a href="/redirect">r</a><a href="/noindex">n</a><a href="/canon">c</a>
             <a href="/missing">m</a><a href="/blocked/x">x</a><a href="/file.pdf">pdf</a><a href="https://other.example/">o</a><a href="/hdr">h</a><a href="/nofollow">nf</a><a href="/a#part">a again</a>`,
          ),
          { "Last-Modified": "Tue, 01 Dec 2026 08:00:00 GMT" },
        );
      case "/a":
        return html(200, page('<a href="/deep">deep</a>'));
      case "/b":
      case "/deep":
      case "/hidden":
        return html(200, page("ok"));
      case "/redirect":
        return hopTo(301, "/a");
      case "/noindex":
        return html(200, page("x", '<meta name="robots" content="noindex">'));
      case "/canon":
        return html(200, page("x", '<link rel="canonical" href="/b">'));
      case "/hdr":
        return html(200, page("x"), { "X-Robots-Tag": "noindex" });
      case "/nofollow":
        return html(200, page('<a href="/hidden">hidden</a>', '<meta name="robots" content="nofollow">'));
      case "/chain": {
        const n = Number(url.searchParams.get("n") ?? 0);
        return n > 0 ? hopTo(n % 2 ? 301 : 302, `/chain?n=${n - 1}`) : html(200, page("end"));
      }
      case "/loop1":
        return hopTo(301, "/loop2");
      case "/loop2":
        return hopTo(302, "/loop1");
      case "/busy-home":
        return html(200, page('<a href="/b">b</a><a href="/busy">busy</a>'));
      case "/busy":
        return html(429, page("slow down"), { "Retry-After": "60" });
      case "/down":
        return html(503, page("maintenance"));
      default:
        return html(404, page("not found"));
    }
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(() => {
  server?.close();
  if (previousAllowLocal === undefined) delete process.env.AUDIT_ALLOW_LOCAL;
  else process.env.AUDIT_ALLOW_LOCAL = previousAllowLocal;
});

test("fetchUrl records each hop's headers and time, honors maxRedirects and stops loops", async () => {
  const seven = await fetchUrl(`${base}/chain?n=7`, { maxRedirects: 10 });
  assert.equal(seven.ok, true);
  assert.equal(seven.hops.length, 8);
  assert.deepEqual(seven.hops.slice(0, 2).map((h) => [h.status, h.headers["x-hop"], typeof h.ms]), [[301, "/chain", "number"], [302, "/chain", "number"]]);
  const capped = await fetchUrl(`${base}/chain?n=7`);
  assert.equal(capped.ok, false);
  assert.equal(capped.error, "The page redirects more than 5 times.");
  const loop = await fetchUrl(`${base}/loop1`, { maxRedirects: 10 });
  assert.equal(loop.ok, false);
  assert.match(loop.error!, /^The page redirects in a loop: 127\.0\.0\.1:\d+ leads back to an address already visited\.$/);
  assert.equal(loop.hops.length, 2);
});

test("crawler: follows same-host links, obeys robots.txt and keeps only indexable pages", async () => {
  const pages: CrawledPage[] = [];
  let started = "";
  const outcome = await crawlSite(new URL(`${base}/`), { pacer: noWait, onPage: (p) => pages.push(p), onStart: (i) => (started = i.robotsTxt) });
  assert.equal(outcome.ok, true);
  if (!outcome.ok) return;
  const by = Object.fromEntries(pages.map((p) => [p.url.replace(base, ""), p]));
  const included = pages.filter((p) => p.verdict === "included").map((p) => p.url.replace(base, "")).sort();
  assert.deepEqual(included, ["/", "/a", "/b", "/deep", "/nofollow"]);
  assert.equal(by["/redirect"].reason, `Redirects to ${base}/a`);
  assert.equal(by["/noindex"].reason, "noindex (robots meta tag)");
  assert.equal(by["/hdr"].reason, "noindex (X-Robots-Tag header)");
  assert.equal(by["/canon"].reason, `Canonical points to ${base}/b`);
  assert.equal(by["/blocked/x"].reason, "Blocked by robots.txt (Disallow: /blocked/)");
  assert.deepEqual([by["/missing"].verdict, by["/missing"].reason], ["failed", "Status 404"]);
  assert.equal(by["/"].lastModified, "Tue, 01 Dec 2026 08:00:00 GMT");
  for (const never of ["/file.pdf", "/c?sort=1", "/hidden"]) assert.equal(by[never], undefined, `${never} isn't crawled`);
  assert.equal(pages.filter((p) => p.url === `${base}/a`).length, 1, "each address once");
  assert.equal(started, "found");
  assert.deepEqual(
    { checked: outcome.summary.checked, included: outcome.summary.included, stopped: outcome.summary.stopped, skippedQuery: outcome.summary.skippedQuery, otherHosts: outcome.summary.otherHosts },
    { checked: 11, included: 5, stopped: "finished", skippedQuery: 1, otherHosts: 1 },
  );
});

test("crawler: page limit, query strings when asked, and cancel", async () => {
  const limited = await crawlSite(new URL(`${base}/`), { maxPages: 3, pacer: noWait });
  assert.equal(limited.ok && limited.summary.stopped, "page-limit");
  assert.equal(limited.ok && limited.summary.checked, 3);
  const withQuery: string[] = [];
  await crawlSite(new URL(`${base}/`), { skipQuery: false, pacer: noWait, onPage: (p) => withQuery.push(p.url) });
  assert.ok(withQuery.includes(`${base}/c?sort=1`));
  const abort = new AbortController();
  const cancelled = await crawlSite(new URL(`${base}/`), { signal: abort.signal, pacer: noWait, onPage: () => abort.abort() });
  assert.equal(cancelled.ok && cancelled.summary.stopped, "cancelled");
});

test("pacer: at most 2 request starts a second per site, www and bare domain together", async () => {
  let clock = 0;
  const waits: number[] = [];
  const pace = createPacer(2, () => clock, async (ms) => {
    waits.push(ms);
  });
  for (const u of ["https://example.com/a", "https://www.example.com/b", "https://EXAMPLE.com/c"]) await pace(new URL(u));
  await pace(new URL("https://other.example/"));
  assert.deepEqual(waits, [500, 1000], "the 2nd and 3rd request to example.com wait; other.example doesn't");
  clock = 5000;
  await pace(new URL("https://example.com/d"));
  assert.deepEqual(waits, [500, 1000], "no wait after a pause");
  assert.equal(siteOf(new URL("https://www.Example.com/")), "example.com");
});

test("crawler: requests to the site start at least 0.5 s apart by default", async () => {
  arrivals.length = 0;
  const outcome = await crawlSite(new URL(`${base}/`), { maxPages: 3 });
  assert.equal(outcome.ok, true);
  assert.ok(arrivals.length >= 4, "start page, robots.txt and pages");
  for (let i = 1; i < arrivals.length; i++) {
    const gap = arrivals[i].at - arrivals[i - 1].at;
    assert.ok(gap >= 480, `${arrivals[i - 1].path} then ${arrivals[i].path} only ${Math.round(gap)} ms apart`);
  }
});

test("crawler: stops at the first 429 or 503", async () => {
  const pages: CrawledPage[] = [];
  const busy = await crawlSite(new URL(`${base}/busy-home`), { pacer: noWait, onPage: (p) => pages.push(p) });
  assert.equal(busy.ok && busy.summary.stopped, "site-busy");
  const hit = pages.find((p) => p.url === `${base}/busy`);
  assert.deepEqual([hit?.verdict, hit?.status, hit?.reason], ["failed", 429, "Status 429: the site asked to slow down, so the crawl stopped"]);
  const down = await crawlSite(new URL(`${base}/down`), { pacer: noWait });
  assert.deepEqual(down, { ok: false, error: busyMessage(503, "didn't start") });
  assert.match(busyMessage(503, "didn't start"), /^The site answered 503 \(service unavailable\), so the crawl didn't start\. /);
});

test("crawler: refuses private addresses at the start and on redirects", async () => {
  const ip = await crawlSite(new URL("http://169.254.169.254/latest/meta-data/"));
  assert.deepEqual(ip, { ok: false, error: "Use the website's domain name, not an IP address." });
  const privateDns: Resolve = async () => [{ address: "10.1.2.3", family: 4 }];
  const viaDns = await crawlSite(new URL("https://intranet.company.com/"), { resolve: privateDns });
  assert.deepEqual(viaDns, { ok: false, error: "This address points to a private network, so it can't be checked." });
});

// --- listing: migration, fallback list, keyword map and guides agree ---------

test("batch 1 tools are listed the same way in the migration, the fallback list, the keyword map and the guides", async () => {
  const { readFileSync, existsSync } = await import("node:fs");
  const sql = readFileSync(new URL("../supabase/migrations/20261221100000_seo_tools_batch1.sql", import.meta.url), "utf8");
  const rows = JSON.parse(/\$seed\$(\[[\s\S]*?\])\$seed\$/.exec(sql)![1]) as { slug: string; name: string; description: string; category: string; icon_name: string; tags: string[] }[];
  const { toolsList } = await import("../src/data/tools.ts");
  const { seoKeywords } = await import("../src/data/seoKeywords.ts");
  const icons = readFileSync(new URL("../src/app/(site)/content-icons.tsx", import.meta.url), "utf8");
  const guides = readFileSync(new URL("../src/data/toolGuides.ts", import.meta.url), "utf8");
  assert.deepEqual(rows.map((r) => r.slug), ["robots-txt-generator", "xml-sitemap-generator", "redirect-checker"]);
  for (const row of rows) {
    const tool = toolsList.find((t) => t.slug === row.slug);
    assert.ok(tool, `${row.slug} in src/data/tools.ts`);
    assert.deepEqual([tool.name, tool.description, tool.category, tool.iconName, tool.tags], [row.name, row.description, row.category, row.icon_name, row.tags], row.slug);
    assert.match(icons, new RegExp(`^\\s+${row.icon_name},$`, "m"), `${row.icon_name} is a known icon`);
    assert.ok(seoKeywords.some((e) => e.route === `/tools/${row.slug}`), `${row.slug} keyword entry`);
    assert.ok(guides.includes(`route: "/tools/${row.slug}"`), `${row.slug} guide`);
    assert.ok(existsSync(new URL(`../src/app/(site)/tools/${row.slug}/page.tsx`, import.meta.url)), `${row.slug} page`);
  }
  assert.match(sql, /on conflict \(slug\) do nothing;/);
  assert.doesNotMatch(sql, /\b(update|delete|drop|alter)\b/i);
});
