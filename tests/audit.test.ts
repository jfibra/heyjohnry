import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { allowLocal, cacheKey, checkAuditUrl, domainOf, normalizeAuditUrl } from "../src/lib/audit/url.ts";
import { isAllowed, parseRobots } from "../src/lib/audit/robots.ts";
import { parsePage, textOf, topPhrases } from "../src/lib/audit/parse.ts";
import { parse } from "node-html-parser";
import { mainPhrase, seoChecks } from "../src/lib/audit/checks/seo.ts";
import { longCache, pagespeedChecks, speedChecks, vitalsOf } from "../src/lib/audit/checks/speed.ts";
import { vitalTiles } from "../src/lib/audit/vitals.ts";
import { mobileChecks, zoomBlocked } from "../src/lib/audit/checks/mobile.ts";
import { securityChecks } from "../src/lib/audit/checks/security.ts";
import { copyrightYear, detectAnalytics, detectChat, findAddress, findContactLink, findMaps, findPrivacyLink, findTestimonials, socialProfiles, trustChecks } from "../src/lib/audit/checks/trust.ts";
import { categoryScore, computeScores, gradeFor, sortChecks, topFixes } from "../src/lib/audit/score.ts";
import { fieldFacts, strategyFacts } from "../src/lib/audit/pagespeed.ts";
import { allChecks, runAudit, sitemapLocs } from "../src/lib/audit/run.ts";
import { auditCallUrl, contactFallback } from "../src/lib/audit/cta.ts";
import { auditEmail } from "../src/lib/email/audit-email.ts";
import type { AuditFacts } from "../src/lib/audit/facts.ts";
import type { AuditReport, Check } from "../src/lib/audit/types.ts";

// ---------------------------------------------------------------------------
// Addresses
// ---------------------------------------------------------------------------
test("addresses are normalized to https and checked like the shortener's", () => {
  const ok = (input: string) => {
    const r = normalizeAuditUrl(input, {});
    assert.ok(r.ok, `${input}: ${!r.ok && r.error}`);
    return r.url.href;
  };
  assert.equal(ok("example.com"), "https://example.com/");
  assert.equal(ok("www.example.com/about"), "https://www.example.com/about");
  assert.equal(ok("  http://Example.com/Page?x=1#top "), "http://example.com/Page?x=1");
  assert.equal(ok("https://shop.example.com.ph"), "https://shop.example.com.ph/");
  for (const bad of ["", "javascript:alert(1)", "ftp://example.com", "127.0.0.1", "http://10.0.0.1/", "localhost:3000", "intranet", "https://user:pw@example.com", "printer.local", "example.com:8443"]) {
    assert.equal(normalizeAuditUrl(bad, {}).ok, false, bad);
  }
});

test("local servers are allowed only for tests off Vercel", () => {
  assert.equal(allowLocal({ AUDIT_ALLOW_LOCAL: "1" }), true);
  assert.equal(allowLocal({ AUDIT_ALLOW_LOCAL: "1", VERCEL: "1" }), false);
  assert.equal(allowLocal({ AUDIT_ALLOW_LOCAL: "1", VERCEL_ENV: "production" }), false);
  assert.equal(allowLocal({}), false);
  assert.ok(checkAuditUrl(new URL("http://localhost:3456/"), { AUDIT_ALLOW_LOCAL: "1" }).ok);
  assert.equal(checkAuditUrl(new URL("http://localhost:3456/"), {}).ok, false);
});

test("cache keys ignore tracking tags, fragments and a trailing slash", () => {
  assert.equal(cacheKey("https://Example.com/a/?utm_source=x&fbclid=1&id=2#top"), "https://example.com/a?id=2");
  assert.equal(cacheKey("https://example.com"), "https://example.com/");
  assert.equal(domainOf("https://www.example.com/x"), "example.com");
});

// ---------------------------------------------------------------------------
// robots.txt
// ---------------------------------------------------------------------------
test("robots.txt: the most specific group applies, the longest rule wins, allow wins ties", () => {
  const robots = parseRobots(`
User-agent: *
Disallow: /private
Allow: /private/ok
Disallow: /*.pdf$

User-agent: HeyJohnryAuditBot
Disallow: /

User-agent: Googlebot
User-agent: Bingbot
Disallow: /search

Sitemap: https://example.com/sitemap.xml
`);
  assert.deepEqual(robots.sitemaps, ["https://example.com/sitemap.xml"]);
  assert.equal(isAllowed(robots, "HeyJohnryAuditBot", "/"), false);
  assert.equal(isAllowed(robots, "Googlebot", "/private"), true, "Googlebot's own group has no /private rule");
  assert.equal(isAllowed(robots, "Googlebot", "/search?q=1"), false);
  assert.equal(isAllowed(robots, "SomeBot", "/private/x"), false);
  assert.equal(isAllowed(robots, "SomeBot", "/private/ok/1"), true);
  assert.equal(isAllowed(robots, "SomeBot", "/files/a.pdf"), false);
  assert.equal(isAllowed(robots, "SomeBot", "/files/a.pdf?x"), true);
  assert.equal(isAllowed(parseRobots(""), "SomeBot", "/anything"), true);
  const tie = parseRobots("User-agent: *\nDisallow: /page\nAllow: /page");
  assert.equal(isAllowed(tie, "x", "/page"), true);
});

// ---------------------------------------------------------------------------
// HTML facts
// ---------------------------------------------------------------------------
const PAGE = `<!doctype html><html lang="en"><head>
<title>Aircon Cleaning in Cebu City | CoolPro</title>
<meta name="description" content="Aircon cleaning in Cebu City from ₱800 per unit. Same-week booking, licensed technicians and a 30-day service warranty on every job.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta property="og:title" content="Aircon cleaning, Cebu"><meta property="og:image" content="/og.jpg"><meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="https://coolpro.example/">
<link rel="icon" href="/favicon.ico"><link rel="apple-touch-icon" href="/apple.png"><link rel="manifest" href="/site.webmanifest">
<link rel="stylesheet" href="/a.css"><link rel="stylesheet" href="/print.css" media="print">
<script src="/legacy.js" nomodule></script><script src="/app.js" async></script><script src="/block.js"></script>
<script type="application/ld+json">{"@context":"https://schema.org","@type":"HVACBusiness","name":"CoolPro","address":{"@type":"PostalAddress","addressLocality":"Cebu City"}}</script>
<script type="application/ld+json">{ broken json </script>
<script>gtag('config', 'G-ABC1234XYZ');</script>
</head><body>
<header><nav><ul><li><a href="/">Home</a></li><li><a href="/contact">Contact</a></li></ul></nav></header>
<main>
<h1>Aircon Cleaning in Cebu City</h1>
<p>We clean aircon units in Cebu City homes and offices.</p>
<h2>Prices</h2><h4>Window type</h4>
<h2>What our customers say</h2>
<img src="/a.jpg" alt="Technician cleaning a split-type aircon" width="800" height="600">
<img src="/b.jpg">
<img src="/c.jpg" alt="">
<a href="https://wa.me/639171234567">WhatsApp us</a> <a href="viber://chat?number=639171234567">Viber</a>
<a href="tel:+639171234567">0917 123 4567</a> <a href="mailto:hello@coolpro.example?subject=Hi">Email</a>
<a href="https://www.facebook.com/coolprocebu">Facebook</a> <a href="https://www.facebook.com/sharer/sharer.php?u=x">Share</a>
<a href="https://maps.app.goo.gl/abc">Map</a> <a href="/privacy-policy">Privacy</a>
<img src="http://insecure.example/x.png" alt="x" width="1" height="1">
<svg><text>should not count</text></svg>
</main>
<footer>© 2019–2025 CoolPro</footer>
</body></html>`;

test("textOf puts spaces between elements", () => {
  assert.equal(textOf(parse("<ul><li>Home</li><li>About</li></ul><p>Hi <b>there</b>, friend</p>")), "Home About Hi there, friend");
});

test("parsePage reads titles, tags, headings, images, links, scripts and structured data", () => {
  const p = parsePage(PAGE, "https://coolpro.example/");
  assert.equal(p.title, "Aircon Cleaning in Cebu City | CoolPro");
  assert.match(p.metaDescription ?? "", /^Aircon cleaning/);
  assert.equal(p.lang, "en");
  assert.equal(p.canonical, "https://coolpro.example/");
  assert.equal(p.og.image, "/og.jpg");
  assert.equal(p.twitter.card, "summary_large_image");
  assert.equal(p.favicon, "https://coolpro.example/favicon.ico");
  assert.equal(p.manifest, "https://coolpro.example/site.webmanifest");
  assert.deepEqual(p.headings.map((h) => h.level), [1, 2, 4, 2]);
  assert.deepEqual(p.images.map((i) => i.alt), ["Technician cleaning a split-type aircon", null, "", "x"]);
  assert.deepEqual(p.images.map((i) => i.hasSize), [true, false, false, true]);
  assert.deepEqual(p.scripts.filter((s) => s.blocking).map((s) => s.src), ["https://coolpro.example/block.js"], "nomodule and async scripts don't block");
  assert.deepEqual(p.stylesheetsInHead, ["https://coolpro.example/a.css"], "print stylesheets don't block");
  assert.equal(p.jsonLd.length, 2);
  assert.deepEqual(p.jsonLd[0].types.sort(), ["HVACBusiness", "PostalAddress"]);
  assert.equal(p.jsonLd[0].hasAddress, true);
  assert.equal(p.jsonLd[1].valid, false);
  assert.deepEqual(p.telLinks, ["tel:+639171234567"]);
  assert.deepEqual(p.schemeLinks, ["viber://chat?number=639171234567"]);
  assert.deepEqual(p.mixedContent, ["http://insecure.example/x.png"]);
  assert.ok(p.links.find((l) => l.href === "https://coolpro.example/contact")?.internal);
  assert.ok(!p.bodyText.includes("should not count"), "SVG text is not page text");
  assert.ok(p.first100Words.startsWith("aircon cleaning in cebu city"), "the first words come from <main>, not the menu");
});

test("top phrases favour repeated multi-word phrases without stop words at the ends", () => {
  const top = topPhrases("aircon cleaning in Cebu. Aircon cleaning prices. Book aircon cleaning today. Aircon repair.");
  assert.equal(top[0].phrase, "aircon cleaning");
  assert.equal(top[0].count, 3);
});

// ---------------------------------------------------------------------------
// Checks
// ---------------------------------------------------------------------------
function facts(over: Partial<AuditFacts> = {}, html = PAGE): AuditFacts {
  return {
    url: "https://coolpro.example/",
    finalUrl: "https://coolpro.example/",
    status: 200,
    headers: { "content-encoding": "br", "strict-transport-security": "max-age=63072000", "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin", "content-security-policy": "default-src 'self'; frame-ancestors 'self'" },
    hops: [{ url: "https://coolpro.example/", status: 200, location: null, headers: {}, ms: 200 }],
    serverMs: 200,
    transferBytes: 9_000,
    htmlBytes: 40_000,
    certificate: { valid: true, daysLeft: 60, issuer: "Let's Encrypt" },
    page: parsePage(html, "https://coolpro.example/"),
    robots: { found: true, allowsGooglebot: true, sitemaps: [] },
    sitemap: { url: "https://coolpro.example/sitemap.xml", containsPage: true, urls: 12 },
    brokenLinks: { checked: 10, broken: [], unverified: 1 },
    images: [{ url: "https://coolpro.example/a.jpg", contentType: "image/jpeg", bytes: 350_000 }],
    assets: [{ url: "https://coolpro.example/a.css", cacheControl: "public, max-age=31536000, immutable" }],
    httpRedirect: { from: "http://coolpro.example/", hops: 1, endsAt: "https://coolpro.example/", ok: true },
    wwwRedirect: { from: "https://www.coolpro.example/", hops: 2, endsAt: "https://coolpro.example/", ok: true },
    webRisk: "safe",
    analytics: ["Google Analytics 4"],
    chat: ["WhatsApp"],
    pagespeed: null,
    now: new Date("2026-12-20T00:00:00Z"),
    ...over,
  };
}
const byId = (checks: Check[], id: string) => {
  const c = checks.find((x) => x.id === id);
  assert.ok(c, `no check ${id}`);
  return c;
};

test("SEO checks: lengths, alt text, structured data, redirects and keyword focus", () => {
  const checks = seoChecks(facts(), "full");
  assert.equal(byId(checks, "seo.title").status, "pass");
  assert.equal(byId(checks, "seo.description").status, "pass");
  assert.equal(byId(checks, "seo.h1").status, "pass");
  assert.equal(byId(checks, "seo.heading_order").status, "warning", "H2 to H4 skips a level");
  assert.equal(byId(checks, "seo.alt").status, "warning");
  assert.equal(byId(checks, "seo.alt").found, '1 of 4 images have no alt attribute (1 marked decorative with alt="").');
  // An empty alt="" is a decorative image on purpose; only a page where every image is empty warns.
  const alt = (html: string) => byId(seoChecks(facts({ page: parsePage(html, "https://coolpro.example/") }), "full"), "seo.alt");
  const decorativeBg = alt('<img src="/bg.jpg" alt="" aria-hidden="true"><img src="/a.jpg" alt="Team photo"><img src="/b.jpg" alt="Office">');
  assert.equal(decorativeBg.status, "pass");
  assert.equal(decorativeBg.found, 'All 3 images have alt text (1 marked decorative with alt="").');
  const allEmpty = alt('<img src="/a.jpg" alt=""><img src="/b.jpg" alt=""><img src="/c.jpg" alt="">');
  assert.equal(allEmpty.status, "warning");
  assert.match(allEmpty.found, /^All 3 images have an empty alt=""/);
  assert.equal(alt('<img src="/a.jpg"><img src="/b.jpg"><img src="/c.jpg" alt="x">').status, "critical");
  assert.equal(byId(checks, "seo.structured_data").status, "critical", "a broken JSON-LD block");
  assert.equal(byId(checks, "seo.redirects").status, "warning", "www takes two hops");
  assert.equal(byId(checks, "seo.keyword_focus").status, "pass");
  assert.deepEqual(mainPhrase("Aircon Cleaning in Cebu City | CoolPro", "coolpro.example"), ["aircon", "cleaning", "cebu"]);
  assert.deepEqual(mainPhrase("CoolPro - Aircon", "coolpro.example"), []);
  // Passed checks carry no fix steps.
  assert.deepEqual(byId(checks, "seo.title").fix, []);
  const noindex = seoChecks(facts({ headers: { "x-robots-tag": "noindex" } }), "full");
  assert.equal(byId(noindex, "seo.indexable").status, "critical");
  const meta = seoChecks(facts(), "meta");
  assert.ok(!meta.some((c) => c.id === "seo.h1" || c.id === "seo.word_count"), "meta mode is the light set");
});

test("speed, mobile and security checks use the thresholds from the brief", () => {
  const speed = speedChecks(facts({ serverMs: 700, htmlBytes: 320 * 1024 }));
  assert.equal(byId(speed, "speed.server_response").status, "warning");
  assert.equal(byId(speedChecks(facts({ serverMs: 1600 })), "speed.server_response").status, "critical");
  assert.equal(byId(speed, "speed.html_size").status, "critical");
  assert.equal(byId(speedChecks(facts({ htmlBytes: 150 * 1024 })), "speed.html_size").status, "warning");
  assert.equal(byId(speed, "speed.images").status, "warning", "one JPEG over 200 KB");
  assert.equal(byId(speed, "speed.render_blocking").status, "warning");
  assert.equal(byId(speedChecks(facts({ headers: {} })), "speed.compression").status, "critical");
  assert.ok(longCache("public, max-age=31536000, immutable") && !longCache("max-age=600") && !longCache("no-store, max-age=999999") && !longCache(null));

  assert.equal(zoomBlocked("width=device-width, initial-scale=1, maximum-scale=1"), true);
  assert.equal(zoomBlocked("width=device-width, user-scalable=no"), true);
  assert.equal(zoomBlocked("width=device-width, initial-scale=1"), false);
  const mobile = mobileChecks(facts());
  assert.equal(byId(mobile, "mobile.viewport").status, "pass");
  assert.equal(byId(mobile, "mobile.home_screen").status, "pass");

  const sec = securityChecks(facts({ certificate: { valid: true, daysLeft: 5 } }));
  assert.equal(byId(sec, "security.certificate").status, "critical");
  assert.equal(byId(sec, "security.mixed_content").status, "warning");
  assert.equal(byId(sec, "security.framing").status, "pass", "frame-ancestors counts");
  assert.equal(byId(securityChecks(facts({ headers: {} })), "security.hsts").status, "warning");
  const http = securityChecks(facts({ finalUrl: "http://coolpro.example/" }));
  assert.equal(byId(http, "security.https").status, "critical");
  assert.ok(!http.some((c) => c.id === "security.hsts"));
});

test("PageSpeed results become speed and mobile checks", () => {
  const lighthouse = {
    categories: { performance: { score: 0.82 } },
    audits: {
      "largest-contentful-paint": { numericValue: 3100 },
      "cumulative-layout-shift": { numericValue: 0.02 },
      "total-blocking-time": { numericValue: 350 },
      "total-byte-weight": { numericValue: 2_500_000 },
      "network-requests": { details: { items: new Array(64).fill({}) } },
      "target-size": { score: 0, scoreDisplayMode: "binary" },
      "meta-viewport": { score: 1, scoreDisplayMode: "binary" },
    },
    fullPageScreenshot: { screenshot: { width: 480, height: 5000 } },
    configSettings: { screenEmulation: { width: 412 } },
  };
  const m = strategyFacts(lighthouse);
  assert.ok(m);
  assert.equal(m.score, 82);
  assert.equal(m.requests, 64);
  assert.equal(m.targetSizeOk, false);
  assert.equal(m.pageWidth, 480);
  const field = fieldFacts({
    loadingExperience: { origin_fallback: true, metrics: { LARGEST_CONTENTFUL_PAINT_MS: { percentile: 1 } } },
    originLoadingExperience: { metrics: { LARGEST_CONTENTFUL_PAINT_MS: { percentile: 2100 }, INTERACTION_TO_NEXT_PAINT: { percentile: 250 }, CUMULATIVE_LAYOUT_SHIFT_SCORE: { percentile: 5 } } },
  });
  assert.deepEqual(field, { origin: true, lcpMs: 2100, inpMs: 250, cls: 0.05 });
  const f = facts({ pagespeed: { mobile: m, desktop: { ...m, score: 97 }, field } });
  const ps = pagespeedChecks(f);
  assert.equal(byId(ps, "speed.psi_mobile").status, "warning");
  assert.equal(byId(ps, "speed.psi_desktop").status, "pass");
  assert.equal(byId(ps, "speed.lcp").status, "pass", "field LCP wins over the lab's");
  assert.equal(byId(ps, "speed.inp").status, "warning");
  assert.equal(byId(ps, "speed.field_data").status, "info");
  const mobile = mobileChecks(f);
  assert.equal(byId(mobile, "mobile.horizontal_scroll").status, "critical");
  assert.equal(byId(mobile, "mobile.tap_targets").status, "warning");

  // The Core Web Vitals panel shows the same numbers and ratings as the checks.
  const agree = (pagespeed: NonNullable<AuditFacts["pagespeed"]>) => {
    const v = vitalsOf(pagespeed);
    const checks = pagespeedChecks(facts({ pagespeed }));
    const status = (id: string) => checks.find((c) => c.id === id)?.status;
    assert.equal(v.mobile?.status, status("speed.psi_mobile"));
    assert.equal(v.desktop?.status, status("speed.psi_desktop"));
    assert.equal(v.lcpMs?.status, status("speed.lcp"));
    assert.equal(v.responsiveness?.status, status("speed.inp"));
    assert.equal(v.cls?.status, status("speed.cls"));
    return v;
  };
  const withField = agree({ mobile: m, desktop: { ...m, score: 97 }, field });
  assert.deepEqual(withField.lcpMs, { value: 2100, status: "pass", source: "site" });
  assert.deepEqual(withField.responsiveness, { value: 250, status: "warning", source: "site", metric: "inp" });
  assert.deepEqual(vitalTiles(withField).map((t) => `${t.short} ${t.value}`), ["Mobile 82", "Desktop 97", "LCP 2.1 s", "INP 250 ms", "CLS 0.05"]);
  const labOnly = agree({ mobile: m, desktop: null, field: null });
  assert.deepEqual(labOnly.lcpMs, { value: 3100, status: "warning", source: "lab" });
  assert.deepEqual(labOnly.responsiveness, { value: 350, status: "warning", source: "lab", metric: "tbt" });
  assert.equal(labOnly.desktop, null);
  assert.deepEqual(vitalTiles(labOnly).map((t) => t.short), ["Mobile", "LCP", "TBT", "CLS"]);
});

test("trust detectors find analytics, chat, profiles, contact, privacy, maps, reviews and the copyright year", () => {
  const p = parsePage(PAGE, "https://coolpro.example/");
  const corpus = { srcs: ["https://connect.facebook.net/en_US/fbevents.js", "https://www.googletagmanager.com/gtm.js?id=GTM-ABCD12"], code: p.inlineScriptText };
  assert.deepEqual(detectAnalytics(corpus), ["Google Analytics 4", "Google Tag Manager", "Meta Pixel"]);
  assert.deepEqual(detectChat(p, { srcs: [], code: "" }).sort(), ["Viber", "WhatsApp"]);
  const internal = parsePage(`<a href="/whatsapp?from=/">Chat</a><a href="/messenger">x</a>`, "https://x.example/");
  assert.deepEqual(detectChat(internal, { srcs: [], code: "" }).sort(), ["Messenger", "WhatsApp"]);
  assert.deepEqual(socialProfiles(p.links), ["Facebook"], "share links aren't profiles");
  assert.equal(findContactLink(p.links, "https://coolpro.example/"), "https://coolpro.example/contact");
  assert.equal(findPrivacyLink(p.links), "https://coolpro.example/privacy-policy");
  assert.equal(findMaps(p), "link");
  assert.match(findTestimonials(p, corpus) ?? "", /What our customers say/);
  assert.match(findTestimonials(parsePage("<h2>What people I've worked with say</h2>", "https://x.example/"), corpus) ?? "", /worked with/);
  assert.equal(findTestimonials(parsePage("<h2>Prices</h2>", "https://x.example/"), { srcs: [], code: "" }), null);
  assert.match(findAddress(p) ?? "", /HVACBusiness/);
  assert.equal(copyrightYear("© 2019–2025 CoolPro"), 2025);
  assert.equal(copyrightYear("Copyright 2026 Acme. All rights reserved."), 2026);
  assert.equal(copyrightYear("(c) 2024"), 2024);
  assert.equal(copyrightYear("Founded 2010"), null);
  const trust = trustChecks(facts(), corpus);
  assert.equal(byId(trust, "trust.copyright").status, "warning", "2025 is out of date in 2026");
  assert.ok(trust.filter((c) => c.id !== "trust.copyright").every((c) => c.status === "pass"), JSON.stringify(trust.filter((c) => c.status !== "pass").map((c) => c.id)));
});

// ---------------------------------------------------------------------------
// Scores
// ---------------------------------------------------------------------------
const mk = (id: string, category: Check["category"], status: Check["status"], weight = 1): Check => ({ id, category, status, weight, title: id, found: "", why: "", fix: [] });

test("grades and scores: pass 1, warning ½, critical 0, notes unscored, weights renormalized", () => {
  assert.deepEqual([90, 89, 80, 79, 70, 69, 60, 59, 0].map(gradeFor), ["A", "B", "B", "C", "C", "D", "D", "F", "F"]);
  const checks = [mk("a", "seo", "pass", 2), mk("b", "seo", "warning", 2), mk("c", "seo", "critical", 1), mk("d", "seo", "info", 5)];
  const seo = categoryScore(checks, "seo");
  assert.equal(seo.score, 60); // (2 + 1 + 0) / 5
  assert.deepEqual([seo.passed, seo.warnings, seo.critical], [1, 1, 1]);
  assert.equal(categoryScore(checks, "speed").score, null);
  // SEO 60 (weight .3) and Security 100 (weight .15) only: (18 + 15) / .45 = 73.3
  const scores = computeScores([...checks, mk("e", "security", "pass")]);
  assert.equal(scores.overall, 73);
  assert.equal(scores.grade, "C");
  assert.match(scores.summary, /SEO \(60\/100\)/);
  const metaOnly = computeScores(checks, ["seo"]);
  assert.equal(metaOnly.categories.length, 1);
});

test("top fixes are critical first, then the heaviest warnings; the list sorts the same way", () => {
  const checks = [mk("w-light", "trust", "warning", 1), mk("pass", "seo", "pass", 9), mk("w-heavy", "seo", "warning", 3), mk("crit", "mobile", "critical", 1), mk("w-mid", "speed", "warning", 2)];
  assert.deepEqual(topFixes(checks).map((c) => c.id), ["crit", "w-heavy", "w-mid"]);
  assert.deepEqual(sortChecks(checks).map((c) => c.id), ["crit", "w-heavy", "w-mid", "w-light", "pass"]);
});

test("sitemaps: url sets, indexes and CDATA", () => {
  assert.deepEqual(sitemapLocs("<urlset><url><loc>https://a.example/</loc></url><url><loc><![CDATA[https://a.example/x?a=1&amp;b=2]]></loc></url></urlset>"), { index: false, locs: ["https://a.example/", "https://a.example/x?a=1&b=2"] });
  assert.equal(sitemapLocs("<sitemapindex><sitemap><loc>https://a.example/s1.xml</loc></sitemap></sitemapindex>").index, true);
});

test("the call link carries the audit UTM tags, and the domain only on Calendly", () => {
  const cal = new URL(auditCallUrl("https://calendly.com/heyjohnry/30min", "coolpro.example"));
  assert.equal(cal.searchParams.get("utm_source"), "audit_tool");
  assert.equal(cal.searchParams.get("utm_medium"), "report");
  assert.equal(cal.searchParams.get("utm_campaign"), "tools");
  assert.equal(cal.searchParams.get("a1"), "Website audit: coolpro.example");
  assert.equal(new URL(auditCallUrl("https://example.com/book", "x.example")).searchParams.get("a1"), null);
  assert.equal(contactFallback(), "/contact?utm_source=audit_tool&utm_medium=report&utm_campaign=tools");
});

test("the report email escapes the audited site's text", () => {
  const f = facts();
  const checks = allChecks(f, { srcs: [], code: "" }, "full");
  const report: AuditReport = {
    id: "00000000-0000-4000-8000-000000000000",
    url: f.url,
    finalUrl: f.finalUrl,
    domain: "coolpro.example",
    createdAt: f.now.toISOString(),
    mode: "full",
    scores: computeScores(checks),
    checks: checks.map((c) => (c.status === "critical" ? { ...c, fix: ["Remove <script>alert(1)</script> & retry"] } : c)),
    preview: { url: f.finalUrl, host: "coolpro.example", title: null, description: null, ogTitle: null, ogDescription: null, ogImage: null, twitterCard: null, twitterTitle: null, twitterDescription: null, twitterImage: null, siteName: null, favicon: null },
    pagespeed: "unavailable",
  };
  const mail = auditEmail({ report, name: "Ana Cruz", shareUrl: "https://heyjohnry.com/tools/website-audit/r/x", callUrl: "https://calendly.com/x", callLabel: "Book a free 30-min call", siteUrl: "https://heyjohnry.com" });
  assert.match(mail.subject, /^Your website audit: coolpro\.example scored \d+\/100 \([A-F]\)$/);
  assert.ok(mail.text.startsWith("Hi Ana,"));
  assert.ok(!mail.html.includes("<script>"));
  assert.ok(mail.html.includes("&lt;script&gt;"));
  assert.equal(mail.filename, "website-audit-coolpro.example.pdf");
});

// ---------------------------------------------------------------------------
// The migration agrees with the code
// ---------------------------------------------------------------------------
test("the audit migration's lists match the code", async () => {
  const sql = readFileSync(new URL("../supabase/migrations/20261220150000_website_audit.sql", import.meta.url), "utf8");
  const { toolCategories, toolsList } = await import("../src/data/tools.ts");
  const categories = /category in \(([^)]*)\)/.exec(sql)?.[1].match(/'([^']+)'/g)?.map((s) => s.slice(1, -1));
  assert.deepEqual(categories, toolCategories.filter((c) => c !== "All"));
  const sources = /source in \(([^)]*)\)/.exec(sql)?.[1].match(/'([^']+)'/g)?.map((s) => s.slice(1, -1));
  const types = readFileSync(new URL("../src/lib/studio/types.ts", import.meta.url), "utf8");
  const leadSources = /LEAD_SOURCES = \[([^\]]*)\]/.exec(types)?.[1].match(/"([^"]+)"/g)?.map((s) => s.slice(1, -1));
  assert.deepEqual(sources, leadSources);
  for (const slug of ["website-audit", "seo-checker", "seo-audit-philippines", "website-speed-test", "meta-tag-checker"]) {
    assert.ok(sql.includes(`"slug":"${slug}"`), `migration row for ${slug}`);
    assert.equal(toolsList.find((t) => t.slug === slug)?.category, "SEO");
  }
  assert.match(sql, /revoke all on table public\.audits from public, anon, authenticated/);
  assert.match(sql, /alter table public\.audits enable row level security/);
});

// ---------------------------------------------------------------------------
// The whole engine against a local server
// ---------------------------------------------------------------------------
function serve(routes: Record<string, (res: import("node:http").ServerResponse) => void>): Promise<{ server: Server; origin: string }> {
  return new Promise((resolve) => {
    const server = createServer((req, res) => {
      const path = (req.url ?? "/").split("?")[0];
      (routes[path] ?? ((r) => { r.writeHead(404, { "Content-Type": "text/plain" }); r.end("not found"); }))(res);
    });
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      resolve({ server, origin: `http://127.0.0.1:${typeof address === "object" && address ? address.port : 0}` });
    });
  });
}

test("runAudit fetches, checks and scores a local site, and respects robots.txt", async () => {
  const previous = process.env.AUDIT_ALLOW_LOCAL;
  process.env.AUDIT_ALLOW_LOCAL = "1";
  delete process.env.WEB_RISK_API_KEY;
  const html = PAGE.replace(/https:\/\/(wa\.me|www\.facebook\.com|maps\.app\.goo\.gl)[^"]*/g, "/x").replace("http://insecure.example/x.png", "/x.png").replace('<a href="/privacy-policy">', '<a href="/missing">Gone</a><a href="/privacy-policy">');
  let base = "";
  const { server, origin } = await serve({
    "/": (res) => {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Content-Encoding": "gzip", "X-Content-Type-Options": "nosniff" });
      res.end(gzipSync(html));
    },
    "/robots.txt": (res) => {
      res.writeHead(200, { "Content-Type": "text/plain" });
      res.end(`User-agent: *\nAllow: /\n\nUser-agent: HeyJohnryAuditBot\nDisallow: /secret\n\nSitemap: ${base}/sitemap.xml\nSitemap: not a url\n`);
    },
    "/sitemap.xml": (res) => {
      res.writeHead(200, { "Content-Type": "application/xml" });
      res.end(`<?xml version="1.0"?><urlset><url><loc>${base}/</loc></url></urlset>`);
    },
    "/contact": (res) => (res.writeHead(200, { "Content-Type": "text/html" }), res.end("<p>contact</p>")),
    "/privacy-policy": (res) => (res.writeHead(200, { "Content-Type": "text/html" }), res.end("<p>privacy</p>")),
    "/x": (res) => (res.writeHead(200, { "Content-Type": "text/html" }), res.end("ok")),
    "/a.jpg": (res) => (res.writeHead(200, { "Content-Type": "image/jpeg", "Content-Length": "250000", "Cache-Control": "max-age=60" }), res.end()),
    "/data.pdf": (res) => (res.writeHead(200, { "Content-Type": "application/pdf" }), res.end("%PDF")),
  });
  base = origin;
  try {
    const outcome = await runAudit(new URL(`${origin}/`), { pagespeed: false, now: new Date("2026-12-20T00:00:00Z") });
    assert.ok(outcome.ok, !outcome.ok ? outcome.error : "");
    const r = outcome.report;
    assert.equal(r.domain, "127.0.0.1");
    assert.equal(r.pagespeed, "unavailable");
    assert.ok(r.checks.length >= 45, `only ${r.checks.length} checks`);
    assert.equal(byId(r.checks, "speed.compression").status, "pass", "the gzip body was read");
    assert.match(byId(r.checks, "seo.broken_links").found, /\/missing \(404\)/);
    assert.equal(byId(r.checks, "security.https").status, "critical");
    assert.ok(r.scores.overall > 0 && r.scores.overall <= 100);
    assert.equal(outcome.facts.analytics[0], "Google Analytics 4");
    assert.equal(byId(r.checks, "seo.sitemap").status, "pass", "the sitemap from robots.txt lists the page");

    const blocked = await runAudit(new URL(`${origin}/secret`), { pagespeed: false });
    assert.equal(blocked.ok, false);
    assert.match(!blocked.ok ? blocked.error : "", /robots\.txt asks bots like ours/);

    const missing = await runAudit(new URL(`${origin}/nope`), { pagespeed: false });
    assert.equal(missing.ok, false);
    assert.match(!missing.ok ? missing.error : "", /status 404/);

    const pdf = await runAudit(new URL(`${origin}/data.pdf`), { pagespeed: false });
    assert.equal(pdf.ok, false);
    assert.match(!pdf.ok ? pdf.error : "", /application\/pdf, not a web page/);
  } finally {
    server.close();
    if (previous === undefined) delete process.env.AUDIT_ALLOW_LOCAL;
    else process.env.AUDIT_ALLOW_LOCAL = previous;
  }
});
