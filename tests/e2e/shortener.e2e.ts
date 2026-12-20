/**
 * End-to-end checks of the link shortener against a running server:
 *
 *   SUPABASE_SECRET_KEY=invalid-local-test-key npx next start -p 3456
 *   E2E_BASE_URL=http://localhost:3456 npm run test:e2e
 *
 * With an invalid database key the server keeps links in memory, so nothing
 * is written to the real database. Never point this at the live site: it
 * creates links. Set E2E_WEB_RISK=1 when the server has WEB_RISK_API_KEY, to
 * also check that Google's phishing test page is refused.
 */
import { test, before } from "node:test";
import assert from "node:assert/strict";

const BASE = (process.env.E2E_BASE_URL ?? "http://localhost:3456").replace(/\/$/, "");

before(() => {
  if (/heyjohnry\.com/i.test(BASE)) throw new Error("Refusing to create test links on the live site.");
});

async function shorten(body: unknown) {
  const res = await fetch(`${BASE}/api/shorten`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Forwarded-For": `198.51.100.${Math.floor(Math.random() * 250)}` },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
  return { status: res.status, data: (await res.json()) as Record<string, unknown> };
}

const unique = () => `e2e-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;

test("a self-loop is refused", async () => {
  const r = await shorten({ url: "https://heyjohnry.com/s/x", customSlug: unique() });
  assert.equal(r.status, 422);
  assert.match(String(r.data.error), /short link/);
});

test("a private IP is refused", async () => {
  for (const url of ["http://192.168.1.1/admin", "http://127.0.0.1:3456/", "http://localhost/"]) {
    const r = await shorten({ url });
    assert.equal(r.status, 422, url);
  }
});

test("another shortener is refused", async () => {
  assert.equal((await shorten({ url: "https://bit.ly/3abcdef" })).status, 422);
});

test("'admin' and 'tools' are refused as names", async () => {
  for (const name of ["admin", "Tools"]) {
    const r = await shorten({ url: "https://example.com/", customSlug: name });
    assert.equal(r.status, 409, name);
  }
});

test("bad input is a 400 with a message, never a 500", async () => {
  for (const body of [{ url: "javascript:alert(1)" }, { url: "data:text/html,hi" }, { url: "" }, {}, "not json", { url: "https://example.com", customSlug: "a b/../x" }]) {
    const r = await shorten(body);
    assert.equal(r.status, 400, JSON.stringify(body));
    assert.equal(typeof r.data.error, "string");
  }
});

test("a valid link is created, redirects, has private stats and no internal id", async () => {
  const name = unique();
  const r = await shorten({ url: "https://example.com/e2e?x=1", customSlug: name.toUpperCase() });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  assert.deepEqual(Object.keys(r.data).sort(), ["created_at", "destination_url", "short_url", "slug", "stats_url"]);
  assert.equal(r.data.slug, name);
  assert.equal(r.data.short_url, `https://heyjohnry.com/s/${name}`);
  assert.equal(r.data.destination_url, "https://example.com/e2e?x=1");

  const hop = await fetch(`${BASE}/s/${name}`, { redirect: "manual" });
  assert.equal(hop.status, 307);
  assert.equal(hop.headers.get("location"), "https://example.com/e2e?x=1");
  assert.match(hop.headers.get("x-robots-tag") ?? "", /noindex/);

  // The same name again, in any case, is taken.
  assert.equal((await shorten({ url: "https://example.com/", customSlug: name })).status, 409);

  const statsPath = new URL(String(r.data.stats_url)).pathname + new URL(String(r.data.stats_url)).search;
  const stats = await fetch(`${BASE}${statsPath}`);
  const html = await stats.text();
  assert.equal(stats.status, 200);
  assert.match(html, /Total clicks/);
  assert.match(html, /noindex/);
  const wrongKey = await (await fetch(`${BASE}/s/${name}/stats?key=wrong`)).text();
  assert.match(wrongKey, /Stats not found/);
});

test("an unknown short link goes back to the shortener with a notice", async () => {
  const res = await fetch(`${BASE}/s/${unique()}`, { redirect: "manual" });
  assert.ok([302, 307, 308].includes(res.status));
  assert.match(res.headers.get("location") ?? "", /\/tools\/link-shortener\?error=not_found/);
});

test("Google's phishing test page is refused", { skip: process.env.E2E_WEB_RISK !== "1" }, async () => {
  const r = await shorten({ url: "https://testsafebrowsing.appspot.com/s/phishing.html" });
  assert.equal(r.status, 422);
  assert.match(String(r.data.error), /Web Risk/);
});
