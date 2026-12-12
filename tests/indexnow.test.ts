// Run with: npm test  (node --test, no extra dependencies)
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  INDEXNOW_ENDPOINT,
  INDEXNOW_MAX_URLS,
  chunk,
  getIndexNowKey,
  normalizeUrls,
  submissionDisabledReason,
  submitToIndexNow,
  type IndexNowLogger,
} from "../src/lib/indexnow.ts";

const KEY = "0123456789abcdef0123456789abcdef";
const PROD = { VERCEL_ENV: "production", INDEXNOW_KEY: KEY };

function quietLogger() {
  const lines: string[] = [];
  const logger: IndexNowLogger = { info: (m) => lines.push(`info ${m}`), warn: (m) => lines.push(`warn ${m}`), error: (m) => lines.push(`error ${m}`) };
  return { logger, lines };
}

function mockFetch(statuses: number[], headers: Record<string, string> = {}) {
  const calls: { url: string; init: RequestInit; body: { host: string; key: string; keyLocation: string; urlList: string[] } }[] = [];
  const fn = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init!, body: JSON.parse(String(init!.body)) });
    const status = statuses[Math.min(calls.length - 1, statuses.length - 1)];
    return new Response(null, { status, headers });
  }) as typeof fetch;
  return { fn, calls };
}

test("normalizes paths and URLs to absolute https://heyjohnry.com URLs", () => {
  const { urls } = normalizeUrls([
    "/news/hello",
    "news-without-slash",
    "http://heyjohnry.com/projects/",
    "https://www.heyjohnry.com/about#team",
    "https://HEYJOHNRY.com",
    "/tools?ref=x",
  ]);
  assert.deepEqual(urls, [
    "https://heyjohnry.com/news/hello",
    "https://heyjohnry.com/projects",
    "https://heyjohnry.com/about",
    "https://heyjohnry.com/",
    "https://heyjohnry.com/tools?ref=x",
  ]);
});

test("removes duplicates, keeping the first occurrence", () => {
  const { urls } = normalizeUrls(["/news", "https://heyjohnry.com/news", "/news/", "https://www.heyjohnry.com/news", "/"]);
  assert.deepEqual(urls, ["https://heyjohnry.com/news", "https://heyjohnry.com/"]);
});

test("rejects URLs that are not public pages on heyjohnry.com", () => {
  const input = [
    "https://example.com/news",
    "https://heyjohnry.com.evil.com/x",
    "https://evilheyjohnry.com/",
    "//example.com/x",
    "mailto:hello@heyjohnry.com",
    "ftp://heyjohnry.com/x",
    "https://user:pass@heyjohnry.com/x",
    "https://heyjohnry.com:8443/x",
    "/api/contact",
    "/studio/website",
    "news-without-slash",
  ];
  const { urls, rejected } = normalizeUrls(input);
  assert.deepEqual(urls, []);
  assert.equal(rejected.length, input.length);
});

test("batches at 10,000 URLs per request", () => {
  assert.equal(INDEXNOW_MAX_URLS, 10_000);
  const sizes = chunk(Array.from({ length: 25_001 }, (_, i) => i)).map((b) => b.length);
  assert.deepEqual(sizes, [10_000, 10_000, 5_001]);
});

test("only the production deployment submits unless forced", () => {
  assert.equal(submissionDisabledReason({ VERCEL_ENV: "production" }), null);
  assert.equal(submissionDisabledReason({ VERCEL_ENV: "preview" }), "preview deployment");
  assert.equal(submissionDisabledReason({ NODE_ENV: "development" }), "development");
  assert.equal(submissionDisabledReason({ NODE_ENV: "production" }), "not the production deployment");
  assert.equal(submissionDisabledReason({ NODE_ENV: "development" }, true), null);
});

test("development and preview never call fetch", async () => {
  for (const env of [{ NODE_ENV: "development", INDEXNOW_KEY: KEY }, { VERCEL_ENV: "preview", INDEXNOW_KEY: KEY }]) {
    const { fn, calls } = mockFetch([200]);
    const { logger, lines } = quietLogger();
    const result = await submitToIndexNow(["/news"], { fetch: fn, env, logger });
    assert.equal(calls.length, 0);
    assert.equal(result.submitted, 0);
    assert.ok(result.skipped);
    assert.match(lines.join("\n"), /skipped .*would submit 1 URL/);
  }
});

test("a missing or malformed key skips without calling fetch", async () => {
  assert.equal(getIndexNowKey({ INDEXNOW_KEY: "not-hex" }), null);
  assert.equal(getIndexNowKey({ INDEXNOW_KEY: ` ${KEY.toUpperCase()} ` }), KEY);
  const { fn, calls } = mockFetch([200]);
  const result = await submitToIndexNow(["/news"], { fetch: fn, env: { VERCEL_ENV: "production" }, logger: quietLogger().logger });
  assert.equal(calls.length, 0);
  assert.equal(result.skipped, "INDEXNOW_KEY is not set");
});

test("posts the IndexNow JSON body to api.indexnow.org", async () => {
  const { fn, calls } = mockFetch([200]);
  const result = await submitToIndexNow(["/news/a", "https://heyjohnry.com/news/a", "https://other.com/x"], { fetch: fn, env: PROD, logger: quietLogger().logger });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, INDEXNOW_ENDPOINT);
  assert.equal(calls[0].init.method, "POST");
  assert.equal((calls[0].init.headers as Record<string, string>)["Content-Type"], "application/json; charset=utf-8");
  assert.deepEqual(calls[0].body, {
    host: "heyjohnry.com",
    key: KEY,
    keyLocation: `https://heyjohnry.com/${KEY}.txt`,
    urlList: ["https://heyjohnry.com/news/a"],
  });
  assert.equal(result.submitted, 1);
  assert.deepEqual(result.rejected, ["https://other.com/x"]);
});

test("sends one request per 10,000 URLs", async () => {
  const { fn, calls } = mockFetch([202]);
  const paths = Array.from({ length: 20_500 }, (_, i) => `/p/${i}`);
  const result = await submitToIndexNow(paths, { fetch: fn, env: PROD, logger: quietLogger().logger });
  assert.deepEqual(calls.map((c) => c.body.urlList.length), [10_000, 10_000, 500]);
  assert.equal(result.submitted, 20_500);
});

test("400, 403 and 422 are logged once and never retried", async () => {
  for (const status of [400, 403, 422]) {
    const { fn, calls } = mockFetch([status]);
    const { logger, lines } = quietLogger();
    const result = await submitToIndexNow(["/news"], { fetch: fn, env: PROD, logger, sleep: async () => {} });
    assert.equal(calls.length, 1);
    assert.equal(result.submitted, 0);
    assert.equal(result.batches[0].status, status);
    assert.match(lines.join("\n"), new RegExp(`error \\[indexnow\\] failed \\(${status}\\)`));
  }
});

test("429 backs off (honouring Retry-After) and retries", async () => {
  const { fn, calls } = mockFetch([429, 200], { "Retry-After": "7" });
  const waits: number[] = [];
  const result = await submitToIndexNow(["/news"], { fetch: fn, env: PROD, logger: quietLogger().logger, retryDelaysMs: [1000, 2000], sleep: async (ms) => void waits.push(ms) });
  assert.equal(calls.length, 2);
  assert.deepEqual(waits, [7000]);
  assert.equal(result.submitted, 1);
});

test("gives up after the retries and still resolves", async () => {
  const { fn, calls } = mockFetch([429]);
  const result = await submitToIndexNow(["/news"], { fetch: fn, env: PROD, logger: quietLogger().logger, retryDelaysMs: [1, 1], sleep: async () => {} });
  assert.equal(calls.length, 3);
  assert.equal(result.submitted, 0);
  assert.equal(result.batches[0].ok, false);
});

test("never throws, even when fetch rejects", async () => {
  const failing = (async () => {
    throw new Error("socket hang up");
  }) as unknown as typeof fetch;
  const { logger, lines } = quietLogger();
  const result = await submitToIndexNow(["/news"], { fetch: failing, env: PROD, logger, retryDelaysMs: [1], sleep: async () => {} });
  assert.equal(result.submitted, 0);
  assert.match(result.batches[0].message, /network error: socket hang up/);
  assert.match(lines.join("\n"), /failed \(no response\)/);
});

test("forced submissions (CLI scripts) work outside production", async () => {
  const { fn, calls } = mockFetch([200]);
  const result = await submitToIndexNow(["/"], { fetch: fn, env: { INDEXNOW_KEY: KEY }, force: true, logger: quietLogger().logger });
  assert.equal(calls.length, 1);
  assert.equal(result.submitted, 1);
});
