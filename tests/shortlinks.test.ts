import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  SLUG_MAX,
  URL_MAX,
  checkDestination,
  hasBlockedWord,
  isBlockedAddress,
  parseDestination,
  randomSlug,
  validateCustomSlug,
} from "../src/lib/shortlinks/rules.ts";
import { MAX_HOPS, requestOnce, vetDestination, type HopResult } from "../src/lib/shortlinks/destination.ts";
import { THREAT_TYPES, WEB_RISK_ENDPOINT, checkWebRisk } from "../src/lib/shortlinks/web-risk.ts";
import { BLOCKED_SLUG_WORDS, RESERVED_SLUGS, SHORTENER_HOSTS, SITE_HOSTS } from "../src/config/link-shortener.ts";

const url = (s: string) => new URL(s);
const refused = (r: { ok: boolean }) => !r.ok;

// ---------------------------------------------------------------------------
// Destination shape
// ---------------------------------------------------------------------------

test("only http and https are accepted, as a 400 (never a 500)", () => {
  for (const input of ["javascript:alert(1)", "JavaScript:alert(1)", "data:text/html,hi", "vbscript:x", "file:///etc/passwd", "mailto:a@b.com", "ftp://example.com/x"]) {
    const r = parseDestination(input);
    assert.ok(!r.ok && r.status === 400, input);
  }
  for (const input of [undefined, null, 42, "", "   "]) {
    const r = parseDestination(input);
    assert.ok(!r.ok && r.status === 400, String(input));
  }
});

test("a missing https:// is added; the 2,048-character limit applies", () => {
  const r = parseDestination("example.com/page?x=1");
  assert.ok(r.ok && r.url.href === "https://example.com/page?x=1");
  const long = parseDestination(`https://example.com/${"a".repeat(URL_MAX)}`);
  assert.ok(!long.ok && long.status === 400);
  assert.ok(parseDestination(`https://example.com/${"a".repeat(1900)}`).ok);
});

test("links to this site's short links are refused (self-loops and chains)", () => {
  for (const s of ["https://heyjohnry.com/s/x", "https://www.heyjohnry.com/s/other", "http://HEYJOHNRY.COM/S/abc", "https://heyjohnry.com./s/x", "https://heyjohnry.com/s"]) {
    const r = checkDestination(url(s));
    assert.ok(!r.ok && r.status === 422, s);
  }
  // Other pages on the site are fine.
  assert.ok(checkDestination(url("https://heyjohnry.com/tools/qr-code-generator")).ok);
  assert.ok(checkDestination(url("https://heyjohnry.com/services")).ok);
});

test("links to other shorteners are refused, but not unrelated subdomains", () => {
  for (const s of ["https://bit.ly/3abc", "https://www.bit.ly/3abc", "https://tinyurl.com/x", "https://t.co/x", "https://is.gd/x", "https://cutt.ly/x", "https://shorturl.at/x", "https://goo.su/x"]) {
    const r = checkDestination(url(s));
    assert.ok(!r.ok && r.status === 422, s);
  }
  assert.ok(checkDestination(url("https://maps.app.goo.gl/abc123")).ok);
  assert.ok(checkDestination(url("https://bitly-fan-site.com/")).ok);
});

test("IP addresses, local names and credentials are refused", () => {
  for (const s of [
    "http://192.168.1.1/admin",
    "http://127.0.0.1/",
    "http://2130706433/", // 127.0.0.1 written as a number
    "http://0x7f.1/",
    "http://[::1]/",
    "http://[::ffff:127.0.0.1]/",
    "http://8.8.8.8/", // public, but still an IP address
    "http://localhost:3000/",
    "http://printer.local/",
    "http://intranet/",
    "http://app.internal/",
    "https://user:pass@example.com/",
    "https://paypal.com@evil.example/",
  ]) {
    const r = checkDestination(url(s));
    assert.ok(!r.ok && r.status === 422, s);
  }
});

// ---------------------------------------------------------------------------
// IP ranges
// ---------------------------------------------------------------------------

test("private, loopback, link-local, CGNAT, multicast and reserved addresses are blocked", () => {
  for (const ip of [
    "0.0.0.0", "10.0.0.1", "10.255.255.255", "100.64.0.1", "100.127.255.255", "127.0.0.1", "169.254.169.254",
    "172.16.0.1", "172.31.255.255", "192.0.0.8", "192.0.2.1", "192.168.0.1", "198.18.0.1", "198.51.100.7",
    "203.0.113.9", "224.0.0.1", "239.255.255.250", "240.0.0.1", "255.255.255.255",
    "::", "::1", "fc00::1", "fd12:3456::1", "fe80::1", "ff02::1", "2001:db8::1", "::ffff:10.0.0.1", "::ffff:7f00:1",
    "64:ff9b::a00:1", "2002:c0a8:101::1", "not-an-ip",
  ]) {
    assert.equal(isBlockedAddress(ip), true, ip);
  }
  for (const ip of ["8.8.8.8", "1.1.1.1", "172.15.255.255", "172.32.0.1", "100.63.255.255", "100.128.0.1", "93.184.216.34", "2606:4700:4700::1111", "2a00:1450:4009:81f::200e"]) {
    assert.equal(isBlockedAddress(ip), false, ip);
  }
});

// ---------------------------------------------------------------------------
// Custom names
// ---------------------------------------------------------------------------

test("invalid custom names are refused, not silently changed", () => {
  for (const input of ["a b/../x", "a b", "spring sale", "hello!", "ñandu", "x", "", "a".repeat(SLUG_MAX + 1), "café"]) {
    const r = validateCustomSlug(input);
    assert.ok(!r.ok && r.status === 400, JSON.stringify(input));
  }
  assert.ok(!validateCustomSlug(123).ok);
  const ok = validateCustomSlug("  Spring-Sale_2027 ");
  assert.ok(ok.ok && ok.slug === "spring-sale_2027");
  assert.ok(validateCustomSlug("a".repeat(SLUG_MAX)).ok);
});

test("reserved names return 409, case-insensitively", () => {
  for (const input of ["admin", "ADMIN", "tools", "Tools", "api", "go", "_next", "sitemap", "about", "studio", "links"]) {
    const r = validateCustomSlug(input);
    assert.ok(!r.ok && r.status === 409, input);
  }
});

test("blocked words are refused as whole parts of a name only", () => {
  for (const input of ["fuck", "free-fuck", "my_shit_list", "f-u-c-k", "putangina", "gago-ka"]) {
    assert.ok(hasBlockedWord(input), input);
    const r = validateCustomSlug(input);
    assert.ok(!r.ok && r.status === 422, input);
  }
  for (const input of ["class", "grasshopper", "scunthorpe", "assessment", "cocktail-menu", "sussex", "therapist"]) {
    assert.ok(validateCustomSlug(input).ok, input);
  }
});

test("random names are 6 characters, valid and varied", () => {
  const seen = new Set<string>();
  for (let i = 0; i < 500; i++) {
    const s = randomSlug();
    assert.match(s, /^[a-z2-9]{6}$/);
    assert.ok(validateCustomSlug(s).ok);
    seen.add(s);
  }
  assert.ok(seen.size > 490);
});

test("every top-level route of the site is a reserved name", () => {
  const app = join(import.meta.dirname, "..", "src", "app");
  const NOT_ROUTES = new Set(["layout", "not-found", "globals", "page", "loading", "error", "template", "default", "global-error", "content-icons", "HomeClient"]);
  const names = new Set<string>();
  const collect = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) {
        if (/^\(.*\)$/.test(entry)) collect(full); // route group: its children are top-level routes
        else if (!/^\[/.test(entry)) names.add(entry);
      } else {
        const base = entry.replace(/\.[^.]+$/, "");
        if (!NOT_ROUTES.has(base)) names.add(base);
      }
    }
  };
  collect(app);
  const reserved = new Set<string>(RESERVED_SLUGS);
  // Names with characters a custom name can't contain (llms.txt) can't collide.
  const missing = [...names].filter((n) => /^[a-z0-9_-]+$/i.test(n) && !reserved.has(n.toLowerCase()));
  assert.deepEqual(missing, [], "add these to RESERVED_SLUGS in src/config/link-shortener.ts");
});

// ---------------------------------------------------------------------------
// DNS and redirects
// ---------------------------------------------------------------------------

const PUBLIC = "93.184.216.34";
function fakeNet(dns: Record<string, string[] | Error>, hops: Record<string, HopResult | Error>) {
  const requested: string[] = [];
  return {
    requested,
    deps: {
      resolve: async (host: string) => {
        const r = dns[host] ?? [PUBLIC];
        if (r instanceof Error) throw r;
        return r;
      },
      request: async (u: URL) => {
        requested.push(u.href);
        const r = hops[u.href] ?? { status: 200, location: null };
        if (r instanceof Error) throw r;
        return r;
      },
    },
  };
}

test("a domain that resolves to a private address is refused", async () => {
  const { deps } = fakeNet({ "evil.example": ["10.0.0.5"] }, {});
  const r = await vetDestination(url("https://evil.example/"), deps);
  assert.ok(!r.ok && r.status === 422);
  const mixed = fakeNet({ "mixed.example": [PUBLIC, "127.0.0.1"] }, {});
  assert.ok(refused(await vetDestination(url("https://mixed.example/"), mixed.deps)));
});

test("a domain that doesn't exist is refused", async () => {
  const { deps } = fakeNet({ "nope.example": Object.assign(new Error("ENOTFOUND"), { code: "ENOTFOUND" }) }, {});
  const r = await vetDestination(url("https://nope.example/"), deps);
  assert.ok(!r.ok && r.status === 422 && /couldn't find/.test(r.error));
});

test("every redirect is checked: to a shortener, to a short link, to a private host", async () => {
  const toShortener = fakeNet({}, { "https://a.example/": { status: 301, location: "https://bit.ly/x" } });
  assert.ok(refused(await vetDestination(url("https://a.example/"), toShortener.deps)));

  const toSelf = fakeNet({}, { "https://a.example/": { status: 302, location: "https://heyjohnry.com/s/a" } });
  assert.ok(refused(await vetDestination(url("https://a.example/"), toSelf.deps)));

  const toPrivate = fakeNet({ "internal.example": ["192.168.0.10"] }, { "https://a.example/": { status: 302, location: "https://internal.example/admin" } });
  assert.ok(refused(await vetDestination(url("https://a.example/"), toPrivate.deps)));

  const toIp = fakeNet({}, { "https://a.example/": { status: 307, location: "http://169.254.169.254/latest/meta-data" } });
  assert.ok(refused(await vetDestination(url("https://a.example/"), toIp.deps)));

  const toJs = fakeNet({}, { "https://a.example/": { status: 302, location: "javascript:alert(1)" } });
  assert.ok(refused(await vetDestination(url("https://a.example/"), toJs.deps)));
});

test("redirects are followed up to 5 hops; more is refused", async () => {
  const chain = (n: number) => {
    const hops: Record<string, HopResult> = {};
    for (let i = 0; i < n; i++) hops[`https://a.example/${i}`] = { status: 301, location: `/${i + 1}` };
    return fakeNet({}, hops);
  };
  const ok = await vetDestination(url("https://a.example/0"), chain(MAX_HOPS).deps);
  assert.ok(ok.ok && ok.finalUrl.href === `https://a.example/${MAX_HOPS}` && ok.url.href === "https://a.example/0");
  const tooMany = await vetDestination(url("https://a.example/0"), chain(MAX_HOPS + 1).deps);
  assert.ok(!tooMany.ok && /more than 5/.test(tooMany.error));
});

test("a site that is down is still accepted; a blocked connection is not", async () => {
  const down = fakeNet({}, { "https://a.example/": Object.assign(new Error("timeout"), { code: "ETIMEDOUT" }) });
  const r = await vetDestination(url("https://a.example/"), down.deps);
  assert.ok(r.ok && r.followed === false);
  const blockedAtConnect = fakeNet({}, { "https://a.example/": Object.assign(new Error("blocked"), { code: "EBLOCKED" }) });
  assert.ok(refused(await vetDestination(url("https://a.example/"), blockedAtConnect.deps)));
});

test("only ports 80 and 443 are fetched", async () => {
  const net = fakeNet({}, {});
  const r = await vetDestination(url("https://a.example:8443/x"), net.deps);
  assert.ok(r.ok && r.followed === false);
  assert.deepEqual(net.requested, []);
});

test("the real request refuses to connect to a private address (checked at connect time)", async () => {
  const server = createServer((_req, res) => res.writeHead(302, { Location: "https://example.com/" }).end());
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as { port: number };
  try {
    await assert.rejects(requestOnce(url(`http://localhost:${port}/`), AbortSignal.timeout(3000)), (err: { code?: string }) => err.code === "EBLOCKED");
  } finally {
    server.close();
  }
});

// ---------------------------------------------------------------------------
// Google Web Risk
// ---------------------------------------------------------------------------

function riskFetch(byUri: Record<string, number | object | Error>) {
  const calls: URL[] = [];
  const fn = (async (input: string | URL | Request) => {
    const u = new URL(String(input));
    calls.push(u);
    const r = byUri[u.searchParams.get("uri")!] ?? {};
    if (r instanceof Error) throw r;
    if (typeof r === "number") return new Response("error", { status: r });
    return Response.json(r);
  }) as typeof fetch;
  return { fn, calls };
}

test("Web Risk: no key means unchecked, without calling Google", async () => {
  const f = riskFetch({});
  assert.deepEqual(await checkWebRisk(["https://a.example/"], { key: null, fetch: f.fn }), { status: "unchecked", threats: [] });
  assert.equal(f.calls.length, 0);
});

test("Web Risk: the request asks for the three threat types and encodes the URL", async () => {
  const f = riskFetch({});
  const r = await checkWebRisk(["https://a.example/p?q=1&r=2"], { key: "k", fetch: f.fn });
  assert.equal(r.status, "safe");
  const call = f.calls[0];
  assert.equal(`${call.origin}${call.pathname}`, WEB_RISK_ENDPOINT);
  assert.deepEqual(call.searchParams.getAll("threatTypes"), [...THREAT_TYPES]);
  assert.equal(call.searchParams.get("uri"), "https://a.example/p?q=1&r=2");
  assert.equal(call.searchParams.get("key"), "k");
});

test("Web Risk: a listed URL is unsafe, even if only the final one is", async () => {
  const phishing = "https://testsafebrowsing.appspot.com/s/phishing.html";
  const f = riskFetch({ [phishing]: { threat: { threatTypes: ["SOCIAL_ENGINEERING"], expireTime: "2027-01-01T00:00:00Z" } } });
  const r = await checkWebRisk(["https://a.example/", phishing], { key: "k", fetch: f.fn });
  assert.deepEqual(r, { status: "unsafe", threats: ["SOCIAL_ENGINEERING"] });
});

test("Web Risk: API errors and timeouts leave the link unchecked", async () => {
  for (const failure of [500, 403, new Error("network")]) {
    const f = riskFetch({ "https://a.example/": failure });
    assert.equal((await checkWebRisk(["https://a.example/"], { key: "k", fetch: f.fn })).status, "unchecked");
  }
  // The same URL twice is looked up once.
  const f = riskFetch({});
  await checkWebRisk(["https://a.example/", "https://a.example/"], { key: "k", fetch: f.fn });
  assert.equal(f.calls.length, 1);
});

// ---------------------------------------------------------------------------
// The migration that turned off older links uses the same lists
// ---------------------------------------------------------------------------

test("the safety migration's lists match src/config/link-shortener.ts", () => {
  const sql = readFileSync(join(import.meta.dirname, "..", "supabase", "migrations", "20261220090000_short_links_safety.sql"), "utf8");
  const after = (marker: string) => {
    const at = sql.indexOf(`-- ${marker}`);
    assert.ok(at >= 0, marker);
    const list = /array\[([^\]]*)\]/.exec(sql.slice(at))![1];
    return [...list.matchAll(/'([^']*)'/g)].map((m) => m[1]);
  };
  assert.deepEqual(after("SITE_HOSTS"), [...SITE_HOSTS]);
  assert.deepEqual(after("SHORTENER_HOSTS"), [...SHORTENER_HOSTS]);
  // Names reserved after that one-time clean-up ran are enforced for new links only (rules.ts).
  const reservedLater = ["whatsapp", "wa", "unsubscribe"];
  assert.deepEqual(after("RESERVED_SLUGS"), RESERVED_SLUGS.filter((s) => !reservedLater.includes(s)));
  assert.deepEqual(after("BLOCKED_SLUG_WORDS"), [...BLOCKED_SLUG_WORDS]);
});
