/**
 * Batch 1, second PR: broken link checker, schema markup generator and SERP
 * snippet preview.
 */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { readFileSync, existsSync } from "node:fs";
import { checkSiteLinks, classifyLink, type LinkResult } from "../src/lib/seo-tools/broken-links.ts";
import { linksCsv } from "../src/lib/seo-tools/link-report.ts";
import type { FetchResult, Resolve } from "../src/lib/audit/net.ts";
import { SCHEMA_FORMS, buildSchema, checkSchema, defaultsFor, prune, toScriptTag, type FormValues, type SchemaType } from "../src/lib/seo-tools/schema-builder.ts";
import { boldWords, displayUrl, estimateWidth, fitLines, fitToWidth, metaTags, siteNameFrom, snippetDate, verdict, TITLE_FONT, DESCRIPTION_FONT, LIMITS } from "../src/lib/seo-tools/serp.ts";

// --- broken link checker -----------------------------------------------------

const res = (status: number): FetchResult => ({ ok: true, status } as FetchResult);
const failed = (error: string): FetchResult => ({ ok: false, status: 0, error } as FetchResult);

test("link verdicts: broken, couldn't check, or fine", () => {
  assert.deepEqual(classifyLink(res(200)), { state: "ok", status: 200, note: "" });
  assert.equal(classifyLink(res(404)).note, "Not found (404)");
  assert.equal(classifyLink(res(410)).state, "broken");
  assert.deepEqual([classifyLink(res(500)).state, classifyLink(res(500)).note], ["broken", "Server error (500)"]);
  for (const s of [401, 403, 429, 503, 999]) assert.equal(classifyLink(res(s)).state, "unverified", String(s));
  assert.deepEqual(classifyLink(failed("That domain doesn't exist or has no DNS records.")), { state: "broken", status: 0, note: "Domain not found" });
  assert.equal(classifyLink(failed("The page redirects in a loop: a leads back to an address already visited.")).note, "Redirect loop");
  assert.equal(classifyLink(failed("The page redirects more than 10 times.")).note, "Too many redirects");
  assert.equal(classifyLink(failed("The site took too long to answer.")).state, "unverified");
});

let site: Server;
let other: Server;
let base = "";
let otherBase = "";
const otherHits: string[] = [];
const previousAllowLocal = process.env.AUDIT_ALLOW_LOCAL;
const page = (body: string) => `<!doctype html><html><head><title>t</title></head><body>${body}</body></html>`;

before(async () => {
  process.env.AUDIT_ALLOW_LOCAL = "1";
  other = createServer((req, res) => {
    const path = new URL(req.url ?? "/", "http://x").pathname;
    otherHits.push(`${req.method} ${path}`);
    const status = { "/ok": 200, "/forbidden": 403, "/notfound": 404, "/busy": 429, "/after-busy": 200 }[path];
    if (path === "/nohead") {
      res.writeHead(req.method === "HEAD" ? 405 : 200, { "Content-Type": "text/html" });
      return res.end(req.method === "HEAD" ? undefined : "ok");
    }
    res.writeHead(status ?? 404, { "Content-Type": "text/html" });
    res.end();
  });
  await new Promise<void>((done) => other.listen(0, "localhost", done));
  otherBase = `http://localhost:${(other.address() as AddressInfo).port}`;

  site = createServer((req, res) => {
    const path = new URL(req.url ?? "/", "http://x").pathname;
    const html = (status: number, body: string) => {
      res.writeHead(status, { "Content-Type": "text/html; charset=utf-8" });
      res.end(body);
    };
    switch (path) {
      case "/robots.txt":
        res.writeHead(200, { "Content-Type": "text/plain" });
        return res.end("User-agent: *\nDisallow: /private/\n");
      case "/":
        return html(
          200,
          page(`<a href="/ok">Fine page</a> <a href="/gone">Old offer</a> <a href="/old">Old page</a> <a href="/moved">Moved</a>
            <a href="/private/x">Members</a> <a href="/file.pdf">Brochure</a> <a href="/broken.pdf">Price list</a> <a href="/servererror">Status</a>
            <a href="${otherBase}/ok">Partner</a> <a href="${otherBase}/forbidden">Social</a> <a href="${otherBase}/notfound">Dead partner</a>
            <a href="${otherBase}/nohead">Picky server</a> <a href="${otherBase}/busy">Busy</a> <a href="${otherBase}/after-busy">After busy</a>
            <a href="https://no-such-site-xyz.com/">Vanished</a>`),
        );
      case "/ok":
        return html(200, page('<a href="/">Home</a> <a href="/gone">The old offer</a>'));
      case "/moved":
        res.writeHead(301, { Location: "/ok" });
        return res.end();
      case "/old":
        res.writeHead(301, { Location: "/missing" });
        return res.end();
      case "/file.pdf":
        res.writeHead(200, { "Content-Type": "application/pdf" });
        return res.end(req.method === "HEAD" ? undefined : "%PDF");
      case "/servererror":
        return html(500, page("oops"));
      default:
        return html(404, page("not found"));
    }
  });
  await new Promise<void>((done) => site.listen(0, "127.0.0.1", done));
  base = `http://127.0.0.1:${(site.address() as AddressInfo).port}`;
});

after(() => {
  site?.close();
  other?.close();
  if (previousAllowLocal === undefined) delete process.env.AUDIT_ALLOW_LOCAL;
  else process.env.AUDIT_ALLOW_LOCAL = previousAllowLocal;
});

const noWait = async () => {};
const noDns: Resolve = async () => {
  throw Object.assign(new Error("getaddrinfo ENOTFOUND"), { code: "ENOTFOUND" });
};

test("broken link checker: finds broken links with their pages and text, follows the rules", async () => {
  otherHits.length = 0;
  const streamed: LinkResult[] = [];
  const outcome = await checkSiteLinks(new URL(`${base}/`), { pacer: noWait, resolve: noDns, concurrency: 1, onLink: (l) => streamed.push(l) });
  assert.equal(outcome.ok, true);
  if (!outcome.ok) return;
  const by = Object.fromEntries(outcome.links.map((l) => [l.url.replace(base, "").replace(otherBase, "OTHER"), l]));

  // Broken: on the site and elsewhere.
  assert.deepEqual([by["/gone"].state, by["/gone"].note, by["/gone"].internal, by["/gone"].sourceCount], ["broken", "Not found (404)", true, 2]);
  assert.deepEqual(by["/gone"].sources.map((s) => [s.page.replace(base, ""), s.text]).sort(), [["/", "Old offer"], ["/ok", "The old offer"]]);
  assert.equal(by["/old"].note, "Not found (404)", "a redirect to a missing page is broken");
  assert.equal(by["/broken.pdf"].note, "Not found (404)");
  assert.equal(by["/servererror"].note, "Server error (500)");
  assert.equal(by["OTHER/notfound"].state, "broken");
  assert.deepEqual([by["https://no-such-site-xyz.com/"].state, by["https://no-such-site-xyz.com/"].note], ["broken", "Domain not found"]);

  // Couldn't check: refusals and a site that asked to slow down.
  assert.equal(by["OTHER/forbidden"].state, "unverified");
  assert.equal(by["OTHER/busy"].note, "Asked to slow down (429)");
  assert.equal(by["OTHER/after-busy"], undefined, "a busy site isn't asked again");
  assert.ok(!otherHits.some((h) => h.endsWith("/after-busy")), "no request after the 429");

  // Fine: not listed. HEAD refused → GET.
  for (const fine of ["/ok", "/moved", "/file.pdf", "OTHER/ok", "OTHER/nohead"]) assert.equal(by[fine], undefined, fine);
  assert.ok(otherHits.includes("HEAD /nohead") && otherHits.includes("GET /nohead"));
  assert.equal(by["/private/x"], undefined, "robots.txt-blocked links aren't tested");

  assert.deepEqual(
    { pages: outcome.summary.pagesCrawled, broken: outcome.summary.broken, unverified: outcome.summary.unverified, robots: outcome.summary.blockedByRobots, notChecked: outcome.summary.notChecked },
    { pages: 7, broken: 6, unverified: 2, robots: 1, notChecked: 1 },
  );
  assert.ok(outcome.summary.busySites.includes("localhost"));
  assert.equal(outcome.links[0].internal, true, "your own links come first");
  assert.equal(streamed.length, outcome.links.length, "each result was streamed as found");
});

test("broken link checker: same-site only, and the link limit", async () => {
  otherHits.length = 0;
  const own = await checkSiteLinks(new URL(`${base}/`), { pacer: noWait, resolve: noDns, checkOtherSites: false });
  assert.ok(own.ok && own.links.every((l) => l.internal));
  assert.equal(otherHits.length, 0, "no requests to other sites");
  const capped = await checkSiteLinks(new URL(`${base}/`), { pacer: noWait, resolve: noDns, maxChecks: 2 });
  assert.ok(capped.ok);
  if (!capped.ok) return;
  assert.equal(capped.summary.checksStopped, "link-limit");
  assert.equal(capped.summary.notChecked, 7, "2 of the 9 other addresses tested");
});

test("broken link CSV: one row per page, quoted, formulas defused", () => {
  const csv = linksCsv([
    { url: "https://a.example/x", internal: true, state: "broken", status: 404, note: "Not found (404)", sources: [{ page: "https://a.example/", text: '=HYPERLINK("evil")' }, { page: "https://a.example/b", text: "Say \"hi\"" }], sourceCount: 2 },
  ]);
  const rows = csv.trim().split("\r\n");
  assert.equal(rows.length, 3);
  assert.equal(rows[0], '"Link","Result","Status","Details","Same site","Found on page","Link text"');
  assert.ok(rows[1].endsWith(`"'=HYPERLINK(""evil"")"`));
  assert.ok(rows[2].endsWith('"Say ""hi"""'));
});

// --- schema markup generator -------------------------------------------------

const fill = (type: SchemaType, fields: Record<string, string>, groups: FormValues["groups"] = {}): FormValues => {
  const d = defaultsFor(type);
  return { fields: { ...d.fields, ...fields }, groups: { ...d.groups, ...groups } };
};
const errors = (type: SchemaType, v: FormValues) => checkSchema(type, v).filter((i) => i.level === "error").map((i) => i.message);

test("schema: every type's empty form flags what Google requires", () => {
  assert.deepEqual(SCHEMA_FORMS.map((f) => f.type), ["LocalBusiness", "Organization", "Article", "Product", "FAQPage", "Event", "Person", "BreadcrumbList"]);
  assert.deepEqual(errors("LocalBusiness", defaultsFor("LocalBusiness")), [
    "Business name is required by Google.",
    "Street address is required by Google.",
    "City or municipality is required by Google.",
  ]);
  assert.deepEqual(errors("Organization", defaultsFor("Organization")), [], "Google requires nothing for Organization");
  assert.deepEqual(errors("Product", defaultsFor("Product")), ["Product name is required by Google.", "Price is required by Google."]);
  assert.deepEqual(errors("Event", defaultsFor("Event")), [
    "Event name is required by Google.",
    "Starts is required by Google.",
    "Street address is required by Google.",
    "City or municipality is required by Google.",
  ]);
  assert.deepEqual(errors("FAQPage", defaultsFor("FAQPage")), ["Question 1: Question is required by Google.", "Question 1: Answer is required by Google."]);
  assert.deepEqual(errors("Person", defaultsFor("Person")), ["Name is required by Google."]);
  const business = SCHEMA_FORMS[0].sections[0].fields!.find((f) => f.key === "businessType")!;
  assert.equal(business.options!.length, 35, "the guide says 35 business types");
});

test("schema: local business JSON-LD with address, map, hours and profiles", () => {
  const v = fill(
    "LocalBusiness",
    {
      businessType: "Bakery", name: "Example Bakery", url: "https://example.com/", telephone: "+63 2 8123 4567", streetAddress: "1 Rizal St",
      addressLocality: "Makati", addressCountry: "ph", latitude: "14.55", longitude: "121.02", servesCuisine: "Filipino", sameAs: "https://facebook.com/example\n\nhttps://instagram.com/example",
    },
    { hours: [{ days: "weekdays", opens: "08:00", closes: "18:00" }, { days: "Saturday", opens: "09:00", closes: "12:00" }, { days: "Sunday", opens: "", closes: "" }] },
  );
  const data = buildSchema("LocalBusiness", v);
  assert.equal(data["@context"], "https://schema.org");
  assert.equal(data["@type"], "Bakery");
  assert.deepEqual(data.address, { "@type": "PostalAddress", streetAddress: "1 Rizal St", addressLocality: "Makati", addressCountry: "PH" });
  assert.deepEqual(data.geo, { "@type": "GeoCoordinates", latitude: 14.55, longitude: 121.02 });
  assert.deepEqual(data.openingHoursSpecification, [
    { "@type": "OpeningHoursSpecification", dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], opens: "08:00", closes: "18:00" },
    { "@type": "OpeningHoursSpecification", dayOfWeek: "Saturday", opens: "09:00", closes: "12:00" },
  ]);
  assert.deepEqual(data.sameAs, ["https://facebook.com/example", "https://instagram.com/example"]);
  assert.equal(data.servesCuisine, "Filipino");
  assert.equal(buildSchema("LocalBusiness", { ...v, fields: { ...v.fields, businessType: "Dentist" } }).servesCuisine, undefined, "cuisine only for food businesses");
  assert.deepEqual(errors("LocalBusiness", v), []);
});

test("schema: event dates get the time zone; online events use a virtual location", () => {
  const v = fill("Event", { name: "Web Design Workshop", startDate: "2027-02-14T09:00", endDate: "2027-02-14T17:00", attendance: "online", onlineUrl: "https://example.com/live", price: "0" });
  const data = buildSchema("Event", v);
  assert.equal(data.startDate, "2027-02-14T09:00+08:00");
  assert.deepEqual(data.location, { "@type": "VirtualLocation", url: "https://example.com/live" });
  assert.equal(data.eventAttendanceMode, "https://schema.org/OnlineEventAttendanceMode");
  assert.equal((data.offers as Record<string, unknown>).price, 0);
  assert.deepEqual(errors("Event", v), [], "no street address needed online");
  const backwards = fill("Event", { name: "x", startDate: "2027-02-14T09:00", endDate: "2027-02-13T09:00", attendance: "online", onlineUrl: "https://example.com/" });
  assert.ok(errors("Event", backwards).includes("The event ends before it starts."));
});

test("schema: product offers, FAQ, profile page and breadcrumbs", () => {
  const product = buildSchema("Product", fill("Product", { name: "Mug", price: "1499.00", gtin: "4801234567893" }));
  assert.deepEqual(product.offers, {
    "@type": "Offer",
    price: 1499,
    priceCurrency: "PHP",
    availability: "https://schema.org/InStock",
    itemCondition: "https://schema.org/NewCondition",
  });
  assert.ok(!("aggregateRating" in product) && !("review" in product), "no ratings or reviews");
  assert.ok(errors("Product", fill("Product", { name: "Mug", price: "₱1,499" })).some((m) => m.startsWith("Price: digits only")));

  const faq = buildSchema("FAQPage", fill("FAQPage", {}, { faqs: [{ q: "Do you deliver?", a: "Yes, in Cebu." }, { q: "", a: "" }] }));
  assert.deepEqual(faq.mainEntity, [{ "@type": "Question", name: "Do you deliver?", acceptedAnswer: { "@type": "Answer", text: "Yes, in Cebu." } }]);
  assert.ok(SCHEMA_FORMS.find((f) => f.type === "FAQPage")!.notice!.includes("May 2026"));

  const profile = buildSchema("Person", fill("Person", { name: "Juan dela Cruz", jobTitle: "Web developer" }));
  assert.equal(profile["@type"], "ProfilePage");
  assert.deepEqual(profile.mainEntity, { "@type": "Person", name: "Juan dela Cruz", jobTitle: "Web developer" });
  assert.equal(buildSchema("Person", fill("Person", { name: "Juan", wrap: "person" }))["@type"], "Person");

  const crumbs = fill("BreadcrumbList", {}, { crumbs: [{ name: "Home", url: "https://example.com/" }, { name: "Blog", url: "https://example.com/blog" }, { name: "This post", url: "" }] });
  assert.deepEqual(buildSchema("BreadcrumbList", crumbs).itemListElement, [
    { "@type": "ListItem", position: 1, name: "Home", item: "https://example.com/" },
    { "@type": "ListItem", position: 2, name: "Blog", item: "https://example.com/blog" },
    { "@type": "ListItem", position: 3, name: "This post" },
  ]);
  assert.deepEqual(errors("BreadcrumbList", crumbs), [], "the last level may leave out its address");
});

test("schema: output can't break out of its script tag; empty values are dropped", () => {
  const tag = toScriptTag(buildSchema("Organization", fill("Organization", { name: "</script><script>alert(1)</script>" })));
  assert.ok(tag.startsWith('<script type="application/ld+json">\n{'));
  assert.equal(tag.match(/<\/script>/g)!.length, 1, "only the closing tag");
  assert.ok(tag.includes("\\u003c/script>"));
  assert.equal(JSON.parse(tag.replace(/^<script[^>]*>/, "").replace(/<\/script>$/, "")).name, "</script><script>alert(1)</script>");
  assert.deepEqual(prune({ "@type": "X", a: "", b: [], c: { "@type": "Y", d: " " } }), undefined);
  assert.ok(errors("Organization", fill("Organization", { url: "example.com", email: "nope" })).length === 2);
});

// --- SERP preview ------------------------------------------------------------

test("serp: text that fits is unchanged; longer text is cut at a word with ' ...'", () => {
  const short = fitToWidth("Free Website Audit", LIMITS.title, TITLE_FONT);
  assert.deepEqual([short.text, short.truncated], ["Free Website Audit", false]);
  const long = "Free Website Audit for Small Businesses in the Philippines: SEO, Speed, Mobile and Security Checked";
  const cut = fitToWidth(long, LIMITS.title, TITLE_FONT);
  assert.equal(cut.truncated, true);
  assert.ok(cut.text.endsWith(" ..."));
  assert.ok(long.startsWith(cut.text.slice(0, -4)), "a prefix of the original");
  assert.ok(estimateWidth(cut.text, TITLE_FONT) <= LIMITS.title);
  assert.ok(!/[:,]$/.test(cut.text.slice(0, -4)), "no dangling punctuation");
  assert.match(long.slice(cut.text.length - 4), /^[,:;]? /, "cut at a word break");
});

test("serp: phone titles wrap word by word onto two lines, then get cut", () => {
  const title = "Free Website Audit for Small Businesses in the Philippines: SEO, Speed and Security";
  const fitted = fitLines(title, 328, 2, TITLE_FONT);
  assert.equal(fitted.truncated, true);
  assert.ok(fitted.text.endsWith(" ..."));
  assert.ok(title.startsWith(fitted.text.slice(0, -4)));
  assert.deepEqual(fitLines("A short title", 328, 2, TITLE_FONT), { text: "A short title", truncated: false, width: estimateWidth("A short title", TITLE_FONT) });
  // Each of the two lines fits: rebuild them the same way and measure.
  const words = fitted.text.split(" ");
  let line = "";
  let lines = 1;
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (line && estimateWidth(next, TITLE_FONT) > 328) {
      lines++;
      line = w;
    } else line = next;
  }
  assert.equal(lines, 2);
});

test("serp: widths depend on the letters, and verdicts follow the limits", () => {
  assert.ok(estimateWidth("WWWWWWWWWW", TITLE_FONT) > estimateWidth("iiiiiiiiii", TITLE_FONT) * 3);
  assert.ok(Math.abs(estimateWidth("Hello world", DESCRIPTION_FONT) - 72) < 8, "close to Arial's real width");
  assert.equal(verdict("title", "", 0), "empty");
  assert.equal(verdict("title", "Short", 50), "short");
  assert.equal(verdict("title", "A title of a comfortable length", 300), "good");
  assert.equal(verdict("title", "x".repeat(70), 650), "long");
  assert.equal(verdict("description", "x".repeat(130), 750, "desktop"), "good");
  assert.equal(verdict("description", "x".repeat(130), 750, "mobile"), "long");
});

test("serp: address, site name, bold words, tags and date", () => {
  assert.deepEqual(displayUrl("example.com/blog/2026/12/my-post"), { origin: "https://example.com", path: ["blog", "2026", "..."] });
  assert.deepEqual(displayUrl("https://www.example.com/services/web%20design/"), { origin: "https://www.example.com", path: ["services", "web design"] });
  assert.equal(displayUrl("not a url"), null);
  assert.equal(siteNameFrom("www.my-shop.com.ph/x"), "My Shop");
  assert.deepEqual(boldWords("Web design in Cebu for designers", "web DESIGN"), [
    { text: "Web", bold: true },
    { text: " ", bold: false },
    { text: "design", bold: true },
    { text: " in Cebu for designers", bold: false },
  ]);
  assert.equal(metaTags('Tom & Jerry <3', 'Say "hi"'), '<title>Tom &amp; Jerry &lt;3</title>\n<meta name="description" content="Say &quot;hi&quot;">');
  assert.equal(snippetDate("2026-12-21"), "Dec 21, 2026");
  assert.equal(snippetDate(""), "");
});

// --- listing -----------------------------------------------------------------

test("batch 1 second PR: migration, fallback list, keyword map, guides, nav and pages agree", async () => {
  const sql = readFileSync(new URL("../supabase/migrations/20261221140000_seo_tools_batch1b.sql", import.meta.url), "utf8");
  const rows = JSON.parse(/\$seed\$(\[[\s\S]*?\])\$seed\$/.exec(sql)![1]) as { slug: string; name: string; description: string; category: string; icon_name: string; tags: string[]; display_order: number }[];
  const { toolsList } = await import("../src/data/tools.ts");
  const { seoKeywords } = await import("../src/data/seoKeywords.ts");
  const icons = readFileSync(new URL("../src/app/(site)/content-icons.tsx", import.meta.url), "utf8");
  const guides = readFileSync(new URL("../src/data/toolGuides.ts", import.meta.url), "utf8");
  const nav = readFileSync(new URL("../src/components/audit/AuditToolsNav.tsx", import.meta.url), "utf8");
  assert.deepEqual(rows.map((r) => [r.slug, r.display_order]), [["broken-link-checker", 180], ["schema-markup-generator", 190], ["serp-snippet-preview", 200]]);
  for (const row of rows) {
    const tool = toolsList.find((t) => t.slug === row.slug);
    assert.ok(tool, `${row.slug} in src/data/tools.ts`);
    assert.deepEqual([tool.name, tool.description, tool.category, tool.iconName, tool.tags], [row.name, row.description, row.category, row.icon_name, row.tags], row.slug);
    assert.match(icons, new RegExp(`^\\s+${row.icon_name},$`, "m"), `${row.icon_name} is a known icon`);
    assert.ok(seoKeywords.some((e) => e.route === `/tools/${row.slug}`), `${row.slug} keyword entry`);
    assert.ok(guides.includes(`route: "/tools/${row.slug}"`), `${row.slug} guide`);
    assert.ok(nav.includes(`"/tools/${row.slug}"`), `${row.slug} in the SEO tools nav`);
    assert.ok(existsSync(new URL(`../src/app/(site)/tools/${row.slug}/page.tsx`, import.meta.url)), `${row.slug} page`);
  }
  assert.match(sql, /on conflict \(slug\) do nothing;/);
  assert.doesNotMatch(sql, /\b(update|delete|drop|alter)\b/i);
});
