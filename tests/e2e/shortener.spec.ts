import { test, expect, type APIRequestContext, type BrowserContext, type Page } from "@playwright/test";

/**
 * The link shortener and its /s/ pages, end to end, against a local server
 * (see playwright.config.ts). Analytics requests are intercepted and
 * recorded, never sent; example.com is answered locally.
 */

test.describe.configure({ mode: "serial" });

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";

let ipCounter = 0;
/** A different client address per request, so the API's rate limit doesn't interfere. */
const clientIp = () => `198.51.100.${(ipCounter++ % 250) + 1}`;
const unique = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;

async function shorten(request: APIRequestContext, body: unknown) {
  const res = await request.post("/api/shorten", {
    headers: { "Content-Type": "application/json", "X-Forwarded-For": clientIp() },
    // Raw bytes: Playwright would JSON-encode a string that isn't valid JSON.
    data: Buffer.from(typeof body === "string" ? body : JSON.stringify(body)),
  });
  return { status: res.status(), data: (await res.json()) as Record<string, unknown> };
}

/** Stops analytics leaving the machine and answers example.com locally. Returns the GA4 hits sent. */
async function guard(context: BrowserContext): Promise<URL[]> {
  const ga: URL[] = [];
  await context.route(/^https:\/\/([a-z0-9-]+\.)*(google-analytics\.com|analytics\.google\.com|googletagmanager\.com)\//, (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/g/collect")) ga.push(url);
    return route.fulfill({ status: 204, body: "" });
  });
  await context.route("https://www.google.com/g/collect**", (route) => route.fulfill({ status: 204, body: "" }));
  await context.route("**/api/collect**", (route) => route.fulfill({ status: 204, body: "" }));
  await context.route("**/_vercel/**", (route) => route.fulfill({ status: 204, body: "" }));
  await context.route(/^https:\/\/(www\.)?example\.(com|org)\//, (route) =>
    route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>Example destination</title><h1>Example destination</h1>" }),
  );
  return ga;
}

const localPath = (absolute: unknown) => {
  const url = new URL(String(absolute));
  return url.pathname + url.search;
};

async function statValue(page: Page, label: string) {
  return (await page.locator("dt", { hasText: label }).locator("xpath=following-sibling::dd[1]").innerText()).trim();
}

let main: { slug: string; stats: string };

test("the API refuses bad input with clear messages, never a 500", async ({ request }) => {
  const cases: [unknown, number, RegExp][] = [
    [{ url: "https://heyjohnry.com/s/abc" }, 422, /short link/],
    [{ url: "http://192.168.1.1/admin" }, 422, /IP address/],
    [{ url: "http://localhost/" }, 422, /public website/],
    [{ url: "https://bit.ly/3abcdef" }, 422, /shortener/],
    [{ url: "https://example.com/", customSlug: "admin" }, 409, /reserved/],
    [{ url: "https://example.com/", customSlug: "Tools" }, 409, /reserved/],
    [{ url: "javascript:alert(1)" }, 400, /http/],
    [{ url: "data:text/html,hi" }, 400, /http/],
    [{ url: "" }, 400, /./],
    [{}, 400, /./],
    ["not json", 400, /JSON/],
    [{ url: "https://example.com", customSlug: "a b/../x" }, 400, /letters, numbers/],
    [{ url: "https://example.com", addUtmSource: "yes" }, 400, /addUtmSource/],
  ];
  for (const [body, status, message] of cases) {
    const r = await shorten(request, body);
    expect(r.status, JSON.stringify(body)).toBe(status);
    expect(String(r.data.error)).toMatch(message);
  }
});

test("a valid link is created without exposing its internal id", async ({ request }) => {
  const name = unique("e2e");
  const r = await shorten(request, { url: "https://example.com/e2e?x=1", customSlug: name.toUpperCase() });
  expect(r.status).toBe(201);
  expect(Object.keys(r.data).sort()).toEqual(["created_at", "destination_url", "short_url", "slug", "stats_url"]);
  expect(r.data.slug).toBe(name);
  expect(r.data.short_url).toBe(`https://heyjohnry.com/s/${name}`);
  expect(r.data.destination_url).toBe("https://example.com/e2e?x=1");
  expect((await shorten(request, { url: "https://example.com/", customSlug: name })).status).toBe(409);
  main = { slug: name, stats: localPath(r.data.stats_url) };
});

test("the redirect page shows where the link goes, counts down and opens it", async ({ context, page }) => {
  const ga = await guard(context);
  const response = await page.goto(`/s/${main.slug}`);
  expect(response?.status()).toBe(200);
  expect(response?.headers()["x-robots-tag"]).toMatch(/noindex/);
  expect(response?.headers()["cache-control"]).toMatch(/no-store/);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex,nofollow");
  await expect(page.locator("h1")).toHaveText("Redirecting you to your link in 3 seconds");
  await expect(page.locator(".domain")).toHaveText("example.com");
  await expect(page.locator(".url")).toHaveText("https://example.com/e2e?x=1");
  await expect(page.getByRole("link", { name: "Short link made with the free HeyJohnry link shortener" })).toHaveAttribute(
    "href",
    "/tools/link-shortener?utm_source=shortlink&utm_medium=interstitial&utm_campaign=tools",
  );
  await expect(page.getByRole("link", { name: "Report this link" })).toHaveAttribute("href", `/s/${main.slug}/report`);
  await expect(page.locator("h1")).toHaveText("Redirecting you to your link in 2 seconds", { timeout: 2000 });
  await page.waitForURL("https://example.com/e2e?x=1", { timeout: 5000 });
  await expect(page.locator("h1")).toHaveText("Example destination");

  expect(ga).toHaveLength(1);
  const hit = ga[0]!.searchParams;
  expect(hit.get("en")).toBe("short_link_redirect");
  expect(hit.get("tid")).toMatch(/^G-[A-Z0-9]+$/);
  expect(hit.get("ep.slug")).toBe(main.slug);
  expect(hit.get("ep.source")).toBe("link");
  expect(hit.get("ep.destination_domain")).toBe("example.com");
  expect(hit.get("cid")).toMatch(/^\d+\.\d+$/);
});

test("Go now opens the link at once; Cancel stops the countdown", async ({ context, page }) => {
  await guard(context);
  await page.goto(`/s/${main.slug}`);
  await page.getByRole("link", { name: "Go now" }).click();
  await page.waitForURL("https://example.com/e2e?x=1", { timeout: 1500 });

  await page.goto(`/s/${main.slug}`);
  await page.getByRole("link", { name: "Cancel" }).click();
  await expect(page.locator("h1")).toHaveText("Redirect cancelled");
  await expect(page.getByText("Redirect cancelled. Use “Go now” if you still want to open the link.")).toBeVisible();
  await page.waitForTimeout(3500);
  expect(new URL(page.url()).pathname).toBe(`/s/${main.slug}`);
});

test("the visitor's analytics opt-out is respected", async ({ context, page }) => {
  const ga = await guard(context);
  await context.addInitScript(() => window.localStorage.setItem("hj_analytics", "denied"));
  await page.goto(`/s/${main.slug}`);
  await page.waitForURL("https://example.com/e2e?x=1", { timeout: 5000 });
  expect(ga).toHaveLength(0);
});

test("without JavaScript the page still redirects after 3 seconds", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  await guard(context);
  const page = await context.newPage();
  await page.goto(`/s/${main.slug}`);
  await expect(page.locator(".domain")).toHaveText("example.com");
  await page.waitForURL("https://example.com/e2e?x=1", { timeout: 6000 });
  await context.close();
});

test("QR scans and phone visits show up in the private stats; previews don't count", async ({ browser, context, page, request }) => {
  const phone = await browser.newContext({ userAgent: IPHONE, viewport: { width: 390, height: 844 } });
  const ga = await guard(phone);
  const phonePage = await phone.newPage();
  await phonePage.goto(`/s/${main.slug}?src=qr`);
  await phonePage.waitForURL(/example\.com/, { timeout: 5000 });
  expect(ga[0]?.searchParams.get("ep.source")).toBe("qr");
  await phone.close();

  // A link-preview fetcher is sent straight to the destination and not counted.
  const preview = await request.get(`/s/${main.slug}`, {
    headers: { "User-Agent": "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)" },
    maxRedirects: 0,
  });
  expect(preview.status()).toBe(307);
  expect(preview.headers()["location"]).toBe("https://example.com/e2e?x=1");

  await guard(context);
  // So far: 4 desktop visits (redirect, Go now, Cancel, opt-out), 1 without JavaScript, 1 QR scan on a phone.
  await expect
    .poll(async () => {
      await page.goto(main.stats);
      return statValue(page, "Clicks, all time");
    })
    .toBe("6");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  expect(await statValue(page, "Last 30 days")).toBe("6");
  expect(await statValue(page, "From QR codes")).toBe("1");
  await expect(page.getByRole("heading", { name: "Devices" }).locator("xpath=..")).toContainText("Phone");
  await expect(page.getByRole("heading", { name: "Devices" }).locator("xpath=..")).toContainText("Computer");
  await expect(page.getByRole("img", { name: /Clicks per day for the last 30 days: 6 clicks in total/ })).toBeVisible();
  await page.getByText("Show the numbers").click();
  await expect(page.locator("tbody tr").first().locator("td").last()).toHaveText("6");

  const wrongKey = await page.goto(`/s/${main.slug}/stats?key=wrong`);
  expect(wrongKey?.status()).toBe(200);
  await expect(page.locator("h1")).toHaveText("Stats not found");
});

test("unknown links get a friendly 404 page", async ({ context, page }) => {
  await guard(context);
  const response = await page.goto(`/s/${unique("nope")}`);
  expect(response?.status()).toBe(404);
  expect(response?.headers()["x-robots-tag"]).toMatch(/noindex/);
  await expect(page.locator("h1")).toHaveText("This short link doesn't exist or has been turned off");
  await expect(page.getByRole("link", { name: "Make your own short link" })).toHaveAttribute("href", "/tools/link-shortener");
});

test("visitors can report a link; three reports turn it off", async ({ context, page, request, baseURL }) => {
  await guard(context);
  const name = unique("report");
  expect((await shorten(request, { url: "https://example.org/", customSlug: name })).status).toBe(201);

  // 1: from the redirect page's link, in the browser.
  await page.goto(`/s/${name}`);
  await page.getByRole("link", { name: "Report this link" }).click();
  await expect(page.locator("h1")).toHaveText("Report this short link");
  await page.getByLabel("Spam").check();
  await page.getByRole("button", { name: "Send report" }).click();
  await expect(page.locator("h1")).toHaveText("Thanks, your report was received");

  const report = (ip: string, origin = baseURL!) =>
    request.post(`/s/${name}/report`, {
      form: { reason: "phishing" },
      headers: { "X-Forwarded-For": ip, Origin: origin, Accept: "application/json" },
      maxRedirects: 0,
    });
  // Another site can't send reports for its visitors.
  const crossSite = await report("203.0.113.9", "https://evil.example");
  expect(crossSite.status()).toBe(403);
  // A bad reason is refused.
  const bad = await request.post(`/s/${name}/report`, {
    form: { reason: "because" },
    headers: { "X-Forwarded-For": "203.0.113.10", Origin: baseURL!, Accept: "application/json" },
    maxRedirects: 0,
  });
  expect(bad.status()).toBe(400);
  expect((await bad.json()).error).toMatch(/Choose/);
  // 2, then the same visitor again (refused), then 3.
  expect((await report("203.0.113.1")).status()).toBe(303);
  const again = await report("203.0.113.1");
  expect(again.status()).toBe(409);
  expect((await again.json()).error).toMatch(/already reported/);
  expect((await report("203.0.113.2")).status()).toBe(303);

  const off = await page.goto(`/s/${name}`);
  expect(off?.status()).toBe(404);
  // A faked link-preview user agent doesn't get past it either.
  for (const ua of ["facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)", "Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)", ""]) {
    const preview = await request.get(`/s/${name}`, { headers: { "User-Agent": ua }, maxRedirects: 0 });
    expect(preview.status(), ua || "(no user agent)").toBe(404);
    expect(preview.headers()["location"]).toBeUndefined();
    expect(await preview.text()).not.toContain("example.org");
  }
});

test("the tool adds utm_source only when asked, and Make QR tags the code", async ({ context, page }) => {
  await guard(context);
  const name = unique("ui");
  await page.goto("/tools/link-shortener");
  await page.locator("#destination-url").fill("example.com/utm-test?q=a%20b");
  await page.locator("#custom-name").fill(name);
  await expect(page.getByLabel(/Add utm_source=heyjohnry to my link/)).not.toBeChecked();
  await page.getByLabel(/Add utm_source=heyjohnry to my link/).check();
  await page.getByRole("button", { name: /Shorten URL/ }).click();
  await expect(page.getByText(`https://heyjohnry.com/s/${name}`, { exact: true })).toBeVisible();
  await expect(page.getByText("https://example.com/utm-test?q=a%20b&utm_source=heyjohnry", { exact: true })).toBeVisible();
  await expect(page.getByText(/shown only once/)).toBeVisible();

  await page.getByRole("link", { name: "Make QR" }).click();
  await page.waitForURL(/\/tools\/qr-code-generator\?url=/);
  expect(new URL(page.url()).searchParams.get("url")).toBe(`https://heyjohnry.com/s/${name}?src=qr`);
  await expect(page.locator("#qr-url")).toHaveValue(`https://heyjohnry.com/s/${name}?src=qr`);
});
