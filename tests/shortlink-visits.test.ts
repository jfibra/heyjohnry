import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  buildStats,
  clickSource,
  countryCode,
  deviceType,
  isAutomated,
  referrerHost,
  summarizeRows,
  windowStart,
  type ClickRow,
} from "../src/lib/shortlinks/clicks.ts";
import { describeHost, escapeHtml, notFoundPage, redirectPage, reportPage, scriptsIn, unsafePage, SHORTENER_FOOTER_URL } from "../src/lib/shortlinks/pages.ts";
import { planVisit, resolveVisit, type VisitContext } from "../src/lib/shortlinks/visit.ts";
import { checkWebRisk, type RiskResult } from "../src/lib/shortlinks/web-risk.ts";
import { withUtmSource } from "../src/lib/shortlinks/rules.ts";
import { REPORT_REASONS, REDIRECT_SECONDS, RETRY_FAILED_CHECK_MS } from "../src/config/link-shortener.ts";

const UA = {
  iphoneSafari: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  androidChrome: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  androidTablet: "Mozilla/5.0 (Linux; Android 13; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  ipad: "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
  windows: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  mac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
  facebookApp: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/470.0.0.40.97;FBBV/1;FBDV/iPhone15,2]",
  linkedinApp: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [LinkedInApp]/9.29.8963",
  instagramApp: "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36 Instagram 350.0.0.0.0 Android",
  duckduckgo: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 DuckDuckGo/7 Safari/605.1.15",
  pinterestApp: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [Pinterest/iOS]",
  cubot: "Mozilla/5.0 (Linux; Android 10; CUBOT X30) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36",
};

const BOTS = [
  "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
  "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
  "Twitterbot/1.0",
  "Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)",
  "Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)",
  "WhatsApp/2.23.20.0 A",
  "TelegramBot (like TwitterBot)",
  "LinkedInBot/1.0 (compatible; Mozilla/5.0; Apache-HttpClient +http://www.linkedin.com)",
  "Mozilla/5.0 (Windows NT 6.1) AppleWebKit/537.36 (KHTML, like Gecko) SkypeUriPreview Preview/0.5",
  "Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Mobile Safari/537.36 Chrome-Lighthouse",
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36",
  "curl/8.7.1",
  "python-requests/2.32.3",
  "node",
  "",
];

test("people count as clicks, including in-app browsers; bots and previews don't", () => {
  for (const [name, ua] of Object.entries(UA)) assert.equal(isAutomated(ua), false, name);
  for (const ua of BOTS) assert.equal(isAutomated(ua), true, ua || "(empty)");
  assert.equal(isAutomated(null), true);
  assert.equal(isAutomated(UA.windows, new Headers({ "sec-purpose": "prefetch;prerender" })), true);
  assert.equal(isAutomated(UA.windows, new Headers({ purpose: "prefetch" })), true);
  assert.equal(isAutomated(UA.windows, new Headers({ accept: "text/html" })), false);
});

test("device type is read from the user agent only", () => {
  assert.equal(deviceType(UA.iphoneSafari), "mobile");
  assert.equal(deviceType(UA.androidChrome), "mobile");
  assert.equal(deviceType(UA.androidTablet), "tablet");
  assert.equal(deviceType(UA.ipad), "tablet");
  assert.equal(deviceType(UA.windows), "desktop");
  assert.equal(deviceType(UA.mac), "desktop");
  assert.equal(deviceType("SmartTV/1.0"), "other");
  assert.equal(deviceType(null), "other");
});

test("source, referrer host and country are reduced to the minimum", () => {
  assert.equal(clickSource(new URLSearchParams("src=qr")), "qr");
  assert.equal(clickSource(new URLSearchParams("src=QR")), "qr");
  assert.equal(clickSource(new URLSearchParams("src=email")), "link");
  assert.equal(clickSource(new URLSearchParams("")), "link");

  assert.equal(referrerHost("https://www.Facebook.com/groups/123?ref=share&fbclid=abc"), "facebook.com");
  assert.equal(referrerHost("https://l.instagram.com/?u=https%3A%2F%2Fheyjohnry.com"), "l.instagram.com");
  assert.equal(referrerHost("android-app://com.google.android.gm/"), null);
  assert.equal(referrerHost("not a url"), null);
  assert.equal(referrerHost(null), null);

  assert.equal(countryCode(new Headers({ "x-vercel-ip-country": "PH" })), "PH");
  assert.equal(countryCode(new Headers({ "x-vercel-ip-country": "ph" })), "PH");
  assert.equal(countryCode(new Headers({ "x-vercel-ip-country": "XX" })), null);
  assert.equal(countryCode(new Headers({ "x-vercel-ip-country": "Philippines" })), null);
  assert.equal(countryCode(new Headers()), null);
});

test("stats cover every day in the window and fold small entries into Other", () => {
  const now = new Date("2026-12-20T15:00:00Z");
  assert.equal(windowStart(now, 30).toISOString(), "2026-11-21T00:00:00.000Z");
  const rows: ClickRow[] = [
    { clicked_at: "2026-11-20T23:59:59Z", source: "link", country: "PH", device_type: "mobile", referrer_host: null }, // outside
    { clicked_at: "2026-11-21T00:00:00Z", source: "link", country: "PH", device_type: "mobile", referrer_host: "facebook.com" },
    { clicked_at: "2026-12-20T01:00:00Z", source: "qr", country: "PH", device_type: "mobile", referrer_host: null },
    { clicked_at: "2026-12-20T02:00:00Z", source: "qr", country: "US", device_type: "desktop", referrer_host: null },
    ...["AU", "SG", "JP", "CA", "GB", "DE"].map((country) => ({
      clicked_at: "2026-12-19T10:00:00Z", source: "link", country, device_type: "tablet", referrer_host: "x.com",
    })),
  ];
  const stats = buildStats(summarizeRows(rows, now, 30), now, 30);
  assert.equal(stats.perDay.length, 30);
  assert.equal(stats.perDay[0]!.day, "2026-11-21");
  assert.equal(stats.perDay[29]!.day, "2026-12-20");
  assert.equal(stats.perDay[0]!.n, 1);
  assert.equal(stats.perDay[28]!.n, 6);
  assert.equal(stats.perDay[29]!.n, 2);
  assert.equal(stats.total, 9);
  assert.equal(stats.qr, 2);
  assert.equal(stats.link, 7);
  assert.equal(stats.countries[0]!.label, "Philippines");
  assert.equal(stats.countries[0]!.n, 2);
  assert.equal(stats.countries.length, 6, "top five plus Other");
  assert.deepEqual(stats.countries.at(-1), { label: "Other", n: 9 - stats.countries.slice(0, 5).reduce((s, c) => s + c.n, 0) });
  assert.deepEqual(stats.devices.map((d) => d.label), ["Tablet", "Phone", "Computer"]);
  assert.equal(stats.referrers[0]!.label, "x.com");
  assert.ok(stats.referrers.some((r) => r.label === "Direct, apps and QR scans"));

  // Rows beyond the ten the database returns still land in Other.
  const fromDb = buildStats(
    { days: [{ day: "2026-12-20", n: 100 }], sources: [{ source: "link", n: 100 }], countries: [{ country: "PH", n: 60 }], devices: [], referrers: [] },
    now,
    30,
  );
  assert.deepEqual(fromDb.countries, [{ label: "Philippines", n: 60 }, { label: "Other", n: 40 }]);
});

test("each visit gets the right page, and the safety check is repeated after a day", () => {
  const now = new Date("2026-12-20T12:00:00Z");
  const base = { destination_url: "https://example.com/a", active: true, risk_status: "safe", last_checked_at: "2026-12-20T00:00:00Z" };
  assert.deepEqual(planVisit(null, now), { kind: "gone" });
  assert.equal(planVisit({ ...base, active: false }, now).kind, "gone");
  assert.equal(planVisit({ ...base, expires_at: "2026-12-19T00:00:00Z" }, now).kind, "gone");
  assert.equal(planVisit({ ...base, expires_at: "2027-01-01T00:00:00Z" }, now).kind, "go");
  assert.equal(planVisit({ ...base, destination_url: "https://heyjohnry.com/s/other" }, now).kind, "gone");
  assert.equal(planVisit({ ...base, destination_url: "http://192.168.1.1/" }, now).kind, "gone");
  assert.equal(planVisit({ ...base, destination_url: "not a url" }, now).kind, "gone");
  // Unsafe links explain themselves even after being turned off.
  assert.deepEqual(planVisit({ ...base, active: false, risk_status: "unsafe" }, now), { kind: "unsafe", destination: "https://example.com/a" });

  const go = (link: Parameters<typeof planVisit>[0]) => {
    const plan = planVisit(link, now);
    assert.equal(plan.kind, "go");
    return plan.kind === "go" ? plan.recheck : null;
  };
  assert.equal(go(base), false, "checked 12 hours ago");
  assert.equal(go({ ...base, last_checked_at: "2026-12-19T11:59:59Z" }), true, "checked over a day ago");
  assert.equal(go({ ...base, risk_status: "unchecked", last_checked_at: null }), true, "never checked");
  const beforeMigration = { destination_url: base.destination_url, active: true };
  assert.equal(go(beforeMigration), false, "nowhere to save the result before the migration");
});

// What the route does for each visit: resolveVisit is the code /s/<name> runs.
function visitContext(overrides: Partial<VisitContext> & { risk?: RiskResult } = {}) {
  const lookups: string[] = [];
  const saved: string[] = [];
  const ctx: VisitContext = {
    now: new Date("2026-12-20T12:00:00Z"),
    automated: false,
    checkWebRisk: async (url) => {
      lookups.push(url);
      return overrides.risk ?? { status: "safe", threats: [] };
    },
    saveCheck: async (status) => {
      saved.push(status);
    },
    failedChecks: new Map(),
    ...overrides,
  };
  return { ctx, lookups, saved };
}

const PREVIEW_UA = "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)";

test("a faked link-preview user agent can't get past a turned-off, expired or flagged link", async () => {
  assert.equal(isAutomated(PREVIEW_UA), true);
  const live = { id: "l1", destination_url: "https://example.com/a", active: true, risk_status: "safe", last_checked_at: "2026-12-20T00:00:00Z" };
  const blocked: [string, Parameters<typeof resolveVisit>[0], string][] = [
    ["unknown", null, "not-found"],
    ["turned off", { ...live, active: false }, "not-found"],
    ["turned off after reports", { ...live, active: false, risk_status: "safe" }, "not-found"],
    ["expired", { ...live, expires_at: "2026-12-19T00:00:00Z" }, "not-found"],
    ["against today's rules", { ...live, destination_url: "http://192.168.1.1/" }, "not-found"],
    ["flagged unsafe", { ...live, active: false, risk_status: "unsafe" }, "unsafe"],
    ["flagged unsafe, still marked active", { ...live, risk_status: "unsafe" }, "unsafe"],
  ];
  for (const [name, link, expected] of blocked) {
    for (const automated of [true, false]) {
      const { ctx, lookups, saved } = visitContext({ automated });
      const outcome = await resolveVisit(link, ctx);
      assert.equal(outcome.kind, expected, `${name}, automated=${automated}`);
      assert.deepEqual([lookups, saved], [[], []], `${name}: nothing looked up or saved`);
    }
  }
  const unsafe = await resolveVisit({ ...live, active: false, risk_status: "unsafe" }, visitContext({ automated: true }).ctx);
  assert.deepEqual(unsafe, { kind: "unsafe", destination: "https://example.com/a" });

  // Only a live link sends a preview fetcher straight on (uncounted, so no check is spent on it).
  const { ctx, lookups } = visitContext({ automated: true });
  const preview = await resolveVisit({ ...live, last_checked_at: null }, ctx);
  assert.equal(preview.kind, "preview");
  assert.deepEqual(lookups, []);
});

test("if the click-time Web Risk check hits its quota or times out, the visitor goes on and the link stays unchecked", async () => {
  const link = { id: "l2", destination_url: "https://example.com/a?b=1", active: true, risk_status: "unchecked", last_checked_at: null };
  // Google's reply when a quota is used up.
  const quota: typeof fetch = async () =>
    new Response(JSON.stringify({ error: { code: 429, message: "Quota exceeded for quota metric 'Lookup API requests'", status: "RESOURCE_EXHAUSTED" } }), {
      status: 429,
      headers: { "Content-Type": "application/json" },
    });
  // A lookup that never answers: only the timeout ends it.
  const hang: typeof fetch = (_input, init) =>
    new Promise((_resolve, reject) => init?.signal?.addEventListener("abort", () => reject(init.signal!.reason)));

  for (const [name, fakeFetch] of [["quota (429)", quota], ["timeout", hang]] as const) {
    let calls = 0;
    const counted: typeof fetch = (input, init) => {
      calls++;
      return fakeFetch(input, init);
    };
    const { ctx, saved } = visitContext({
      checkWebRisk: (url) => checkWebRisk([url], { key: "test-key", fetch: counted, timeoutMs: 50 }),
    });
    const started = Date.now();
    const outcome = await resolveVisit(link, ctx);
    assert.equal(outcome.kind, "redirect-page", `${name}: the visitor gets the normal redirect page`);
    assert.equal(outcome.kind === "redirect-page" && outcome.destination.href, "https://example.com/a?b=1");
    assert.ok(Date.now() - started < 1000, `${name}: the wait is bounded by the timeout`);
    assert.deepEqual(saved, [], `${name}: nothing saved, so risk_status stays "unchecked" and last_checked_at stays empty`);
    assert.equal(calls, 1);

    // Clicks in the next few minutes don't spend quota on the same link again…
    ctx.now = new Date(ctx.now.getTime() + RETRY_FAILED_CHECK_MS - 1000);
    assert.equal((await resolveVisit(link, ctx)).kind, "redirect-page");
    assert.equal(calls, 1, `${name}: no second lookup within ${RETRY_FAILED_CHECK_MS / 60000} minutes`);
    // …and then it's tried again.
    ctx.now = new Date(ctx.now.getTime() + 2000);
    assert.equal((await resolveVisit(link, ctx)).kind, "redirect-page");
    assert.equal(calls, 2, `${name}: tried again after ${RETRY_FAILED_CHECK_MS / 60000} minutes`);
    assert.deepEqual(saved, []);
  }
});

test("a completed click-time check is saved: safe goes on, unsafe gets the warning and is turned off", async () => {
  const stale = { id: "l3", destination_url: "https://example.com/a", active: true, risk_status: "safe", last_checked_at: "2026-12-19T11:00:00Z" };
  const safe = visitContext();
  assert.equal((await resolveVisit(stale, safe.ctx)).kind, "redirect-page");
  assert.deepEqual([safe.lookups, safe.saved], [["https://example.com/a"], ["safe"]]);

  const unsafe = visitContext({ risk: { status: "unsafe", threats: ["SOCIAL_ENGINEERING"] } });
  assert.deepEqual(await resolveVisit(stale, unsafe.ctx), { kind: "unsafe", destination: "https://example.com/a" });
  assert.deepEqual(unsafe.saved, ["unsafe"]);

  // Checked within the day: no lookup.
  const fresh = visitContext();
  assert.equal((await resolveVisit({ ...stale, last_checked_at: "2026-12-20T11:00:00Z" }, fresh.ctx)).kind, "redirect-page");
  assert.deepEqual([fresh.lookups, fresh.saved], [[], []]);
});

test("the redirect page escapes everything, works without JavaScript and stays light", () => {
  const destination = new URL(`https://example.com/a?q="</script><script>alert(1)</script>&x='y'`);
  const html = redirectPage({ slug: "spring-sale", destination, source: "qr", ga: { id: "G-TEST123", mode: "notice", respectGpc: true } });
  assert.match(html, /<meta name="robots" content="noindex,nofollow">/);
  assert.match(html, new RegExp(`<noscript><meta http-equiv="refresh" content="${REDIRECT_SECONDS};url=https://example.com/a\\?`));
  assert.match(html, /Redirecting you to your link in <span id="n">3<\/span> <span id="u">seconds<\/span>/);
  assert.match(html, /<p class="domain">example\.com<\/p>/);
  assert.match(html, /id="go" href="https:\/\/example\.com\/a\?/);
  assert.match(html, /id="cancel"/);
  assert.ok(html.includes(`href="${escapeHtml(SHORTENER_FOOTER_URL)}"`));
  assert.ok(SHORTENER_FOOTER_URL.includes("utm_source=shortlink&utm_medium=interstitial&utm_campaign=tools"));
  assert.match(html, /href="\/s\/spring-sale\/report">Report this link</);
  // Exactly one script element: the URL can't close it or open another.
  assert.equal(html.match(/<script>/g)?.length, 1);
  assert.equal(html.match(/<\/script>/g)?.length, 1);
  assert.ok(html.includes('"source":"qr"'));
  assert.ok(html.includes('"tid"') === false, "GA parameters are built in the browser");
  const js = html.slice(html.indexOf("<script>") + 8, html.indexOf("</script>"));
  assert.ok(Buffer.byteLength(js) < 15_000, `inline script is ${Buffer.byteLength(js)} bytes`);
  assert.doesNotThrow(() => new Function(js), "the inline script parses");
  // Without a GA stream the event is simply not sent.
  assert.ok(redirectPage({ slug: "a1", destination: new URL("https://example.com/"), source: "link", ga: null }).includes('"ga":null'));
});

test("look-alike and non-Latin domains are decoded and flagged", () => {
  const cyrillicA = describeHost(new URL("https://аpple.com/")); // first letter is Cyrillic
  assert.equal(cyrillicA.ascii, "xn--pple-43d.com");
  assert.equal(cyrillicA.unicode, "аpple.com");
  assert.equal(cyrillicA.punycode, true);
  assert.equal(cyrillicA.mixedScripts, true);
  const html = redirectPage({ slug: "x1", destination: new URL("https://аpple.com/"), source: "link", ga: null });
  assert.match(html, /class="warn"/);
  assert.match(html, /mixes letters from different alphabets/);
  assert.ok(html.includes("xn--pple-43d.com"));

  const japanese = describeHost(new URL("https://例え.テスト/"));
  assert.equal(japanese.punycode, true);
  assert.equal(japanese.mixedScripts, false);
  assert.deepEqual([...scriptsIn("日本語のサイト")], ["Kana"]);
  assert.match(redirectPage({ slug: "x2", destination: new URL("https://例え.テスト/"), source: "link", ga: null }), /uses non-Latin characters/);

  const plain = describeHost(new URL("https://www.example.com/"));
  assert.equal(plain.punycode || plain.mixedScripts, false);
  assert.doesNotMatch(redirectPage({ slug: "x3", destination: new URL("https://www.example.com/"), source: "link", ga: null }), /class="warn"/);
});

test("the unsafe warning shows the destination as text, never as a link", () => {
  const html = unsafePage({ slug: "bad", destination: "https://evil.example/<b>login</b>" });
  assert.match(html, /flagged as unsafe/);
  assert.ok(html.includes("https://evil.example/&lt;b&gt;login&lt;/b&gt;"));
  assert.doesNotMatch(html, /href="https:\/\/evil/);
  assert.doesNotMatch(html, /<script/);
  assert.match(html, /href="\/">Back to safety</);
  assert.match(html, /href="\/s\/bad\/report">Report</);
  assert.match(notFoundPage(), /href="\/tools\/link-shortener">Make your own short link</);
});

test("the report form offers every reason and posts back to itself", () => {
  const html = reportPage({ slug: "spring-sale", host: "example.com", state: { kind: "form", error: "Choose <one>" } });
  for (const key of Object.keys(REPORT_REASONS)) assert.match(html, new RegExp(`value="${key}"`));
  assert.match(html, /<form method="post" action="\/s\/spring-sale\/report">/);
  assert.ok(html.includes("Choose &lt;one&gt;"));
  assert.match(reportPage({ slug: "spring-sale", host: null, state: { kind: "sent" } }), /your report was received/);
});

test("the utm_source option adds one tag and leaves the rest of the link alone", () => {
  assert.equal(withUtmSource(new URL("https://example.com/")).href, "https://example.com/?utm_source=heyjohnry");
  assert.equal(
    withUtmSource(new URL("https://example.com/p?q=hello%20world&x=a+b#top")).href,
    "https://example.com/p?q=hello%20world&x=a+b&utm_source=heyjohnry#top",
  );
  assert.equal(withUtmSource(new URL("https://example.com/?utm_source=newsletter")).href, "https://example.com/?utm_source=newsletter");
});

test("the migration accepts exactly the report reasons the form offers", () => {
  const sql = readFileSync(new URL("../supabase/migrations/20261220120000_short_link_clicks_reports.sql", import.meta.url), "utf8");
  const reasons = sql.match(/reason in \(([^)]*)\)/)?.[1]?.match(/'([a-z]+)'/g)?.map((r) => r.slice(1, -1));
  assert.deepEqual(reasons?.sort(), Object.keys(REPORT_REASONS).sort());
  assert.match(sql, /device_type in \('mobile', 'tablet', 'desktop', 'other'\)/);
  assert.match(sql, /source in \('link', 'qr'\)/);
});
