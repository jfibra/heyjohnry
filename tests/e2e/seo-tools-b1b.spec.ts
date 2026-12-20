import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";

/**
 * Part B batch 1, second PR, end to end: broken link checker, schema markup
 * generator and SERP snippet preview. The link checks target small sites this
 * spec serves on 127.0.0.1 and localhost (allowed by the test server with
 * AUDIT_ALLOW_LOCAL=1, only on non-standard ports), so nothing leaves this
 * machine.
 */

test.skip(Boolean(process.env.E2E_BASE_URL), "Needs the local test server, which may crawl a local site.");
test.describe.configure({ mode: "serial" });
test.setTimeout(90_000);

const BASE = "http://localhost:3456";
const PAGES = [
  { path: "/tools/broken-link-checker", title: "Broken Link Checker: Find 404s Across Your Site", h1: "Broken Link Checker" },
  { path: "/tools/schema-markup-generator", title: "Schema Markup Generator: Free JSON-LD for Google", h1: "Schema Markup Generator" },
  { path: "/tools/serp-snippet-preview", title: "SERP Preview Tool: Check Title and Description Length", h1: "SERP Snippet Preview" },
];

let ip = 120;
async function guard(context: BrowserContext) {
  await context.setExtraHTTPHeaders({ "X-Forwarded-For": `198.51.100.${ip++}` });
  await context.addInitScript(() => {
    try {
      localStorage.setItem("hj_analytics", "denied");
    } catch {}
    const w = window as unknown as { __events: unknown[][]; gtag: (...args: unknown[]) => void };
    w.__events = [];
    w.gtag = (...args: unknown[]) => void w.__events.push(args);
  });
  await context.route(/^https:\/\/([a-z0-9-]+\.)*(google-analytics\.com|analytics\.google\.com|googletagmanager\.com)\//, (r) => r.fulfill({ status: 204, body: "" }));
  await context.route("**/api/collect**", (r) => r.fulfill({ status: 204, body: "" }));
  await context.route("**/_vercel/**", (r) => r.fulfill({ status: 204, body: "" }));
}

const toolEvents = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __events: unknown[][] }).__events.filter((e) => e[0] === "event" && e[1] === "tool_use").map((e) => e[2] as Record<string, string>),
  );

let site: Server;
let other: Server;
let SITE = "";
let OTHER = "";
test.beforeAll(async () => {
  other = createServer((req, res) => {
    const path = new URL(req.url ?? "/", "http://x").pathname;
    res.writeHead(path === "/profile" ? 403 : path === "/partner" ? 200 : 404, { "Content-Type": "text/html" });
    res.end();
  });
  await new Promise<void>((done) => other.listen(0, "localhost", done));
  OTHER = `http://localhost:${(other.address() as AddressInfo).port}`;

  site = createServer((req, res) => {
    const path = new URL(req.url ?? "/", "http://x").pathname;
    const html = (status: number, body: string) => {
      res.writeHead(status, { "Content-Type": "text/html; charset=utf-8" });
      res.end(`<!doctype html><html><head><title>Site</title></head><body>${body}</body></html>`);
    };
    switch (path) {
      case "/robots.txt":
        res.writeHead(200, { "Content-Type": "text/plain" });
        return res.end("User-agent: *\nDisallow: /private/\n");
      case "/":
        return html(200, `<a href="/about">About us</a> <a href="/gone">Spring promo</a> <a href="/menu.pdf">Menu</a> <a href="/private/x">Members</a> <a href="${OTHER}/partner">Partner</a> <a href="${OTHER}/profile">Our profile</a> <a href="${OTHER}/old">Old partner</a>`);
      case "/about":
        return html(200, '<a href="/">Home</a> <a href="/gone">Last spring\'s promo</a>');
      case "/menu.pdf":
        res.writeHead(200, { "Content-Type": "application/pdf" });
        return res.end();
      default:
        return html(404, "not found");
    }
  });
  await new Promise<void>((done) => site.listen(0, "127.0.0.1", done));
  SITE = `http://127.0.0.1:${(site.address() as AddressInfo).port}`;
});
test.afterAll(async () => {
  await Promise.all([new Promise((r) => site.close(r)), new Promise((r) => other.close(r))]);
});

test("each page has its title, H1, structured data, guide and related tools", async ({ page, context }) => {
  await guard(context);
  for (const p of PAGES) {
    await page.goto(p.path);
    await expect(page).toHaveTitle(p.title);
    await expect(page.locator("h1")).toHaveText(p.h1);
    const types = await page.locator('script[type="application/ld+json"]').evaluateAll((els) => els.flatMap((el) => [JSON.parse(el.textContent || "[]")].flat().map((d: { "@type": string }) => d["@type"])));
    expect(types).toEqual(expect.arrayContaining(["WebApplication", "BreadcrumbList", "FAQPage"]));
    await expect(page.getByRole("heading", { name: "Frequently asked questions" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Related free tools" }).getByRole("link")).toHaveCount(3);
    await expect(page.getByRole("navigation", { name: "SEO tools" }).getByRole("link", { name: "Free website audit" })).toBeVisible();
  }
});

test("broken link checker: lists broken links with their pages and text, downloads a CSV", async ({ page, context }) => {
  await guard(context);
  await page.goto("/tools/broken-link-checker");
  await page.fill("#links-url", SITE);
  await page.getByRole("button", { name: "Check links" }).click();
  const summary = page.getByTestId("links-summary");
  await expect(summary).toBeVisible({ timeout: 60_000 });
  await expect(summary.locator("h2")).toHaveText("2 broken links found");
  await expect(summary).toContainText("Read 3 pages on 127.0.0.1:");
  await expect(summary).toContainText("found 8 different links: 4 work, 2 are broken and 1 couldn't be checked.");
  await expect(summary).toContainText("1 on your site is blocked by robots.txt, so it wasn't tested.");

  const items = page.getByTestId("link-result");
  await expect(items).toHaveCount(2);
  const gone = items.filter({ hasText: `${SITE}/gone` });
  await expect(gone).toContainText("Not found (404)");
  await expect(gone).toContainText("Your site");
  await expect(gone).toContainText(/On http:\/\/127\.0\.0\.1:\d+\/(about)? as “(Spring promo|Last spring's promo)”/);
  await gone.getByText("And 1 more page").click();
  await expect(items.filter({ hasText: `${OTHER}/old` })).toContainText("Other site");

  await page.getByRole("button", { name: /^Couldn't check/ }).click();
  await expect(items).toHaveCount(1);
  await expect(items.first()).toContainText("Refuses automated checks (403)");

  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download CSV" }).click()]);
  expect(download.suggestedFilename()).toBe("broken-links-127.0.0.1.csv");
  const csv = readFileSync((await download.path())!, "utf8").trim().split("\r\n");
  expect(csv[0]).toBe('"Link","Result","Status","Details","Same site","Found on page","Link text"');
  expect(csv).toHaveLength(1 + 2 + 1 + 1); // /gone on two pages, the old partner link, the 403
  expect(await toolEvents(page)).toEqual([{ tool_name: "broken-link-checker", tool_option: "all-links" }]);
});

test("one crawl of a site at a time, across the sitemap generator and the link checker", async ({ request }) => {
  const first = request.post("/api/tools/sitemap", { data: { url: SITE }, headers: { "X-Forwarded-For": "198.51.100.230" } });
  await new Promise((r) => setTimeout(r, 400));
  const second = await request.post("/api/tools/broken-links", { data: { url: SITE }, headers: { "X-Forwarded-For": "198.51.100.231" } });
  expect(second.status()).toBe(429);
  expect((await second.json()).error).toBe("Another crawl of 127.0.0.1 is running right now. To keep the load on the site low, only one runs at a time. Try again in a few minutes.");
  expect((await first).status()).toBe(200);
  const after = await request.post("/api/tools/broken-links", { data: { url: SITE, checkOtherSites: false }, headers: { "X-Forwarded-For": "198.51.100.232" } });
  expect(after.status(), "free again once the first crawl ends").toBe(200);
  expect(await after.text()).toContain('"type":"result"');
});

test("the link checker API refuses local, private and non-web addresses", async ({ request }) => {
  const headers = { "X-Forwarded-For": "198.51.100.240" };
  for (const [url, error] of [
    ["http://localhost/", "Enter the address of a public website, like example.com."],
    ["http://169.254.169.254/latest/meta-data/", "Use the website's domain name, not an IP address."],
    ["http://[::1]/", "Use the website's domain name, not an IP address."],
    ["file:///etc/passwd", "Enter a website address that starts with http:// or https://, or just the domain."],
  ]) {
    const res = await request.post("/api/tools/broken-links", { data: { url }, headers });
    expect(res.status(), url).toBe(400);
    expect((await res.json()).error, url).toBe(error);
  }
});

test("schema markup generator: event with time zone, product without ratings, FAQ notice, copy", async ({ page, context }) => {
  await guard(context);
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
  await page.goto("/tools/schema-markup-generator");
  const output = page.getByTestId("schema-output");
  const issues = page.getByTestId("schema-issues");
  await expect(output).toContainText('"@type": "LocalBusiness"');
  await expect(issues).toContainText("Business name is required by Google.");

  await page.getByRole("button", { name: "Event", exact: true }).click();
  await expect(page.getByTestId("schema-notice")).toContainText("Google shows event results only in some countries");
  await page.fill("#Event-name", "Web Design Workshop");
  await page.fill("#Event-startDate", "2027-02-14T09:00");
  await page.selectOption("#Event-attendance", "online");
  await expect(page.locator("#Event-streetAddress")).toHaveCount(0);
  await page.fill("#Event-onlineUrl", "https://example.com/live");
  await expect(output).toContainText('"startDate": "2027-02-14T09:00+08:00"');
  await expect(output).toContainText('"@type": "VirtualLocation"');
  await expect(issues).not.toContainText("required by Google");
  await page.getByRole("button", { name: "Copy code" }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied.startsWith('<script type="application/ld+json">')).toBe(true);
  expect(JSON.parse(copied.replace(/^<script[^>]*>/, "").replace(/<\/script>$/, "")).name).toBe("Web Design Workshop");

  await page.getByRole("button", { name: "Product", exact: true }).click();
  await page.fill("#Product-name", "Ceramic mug");
  await page.fill("#Product-price", "₱1,499");
  await expect(issues).toContainText("Price: digits only");
  await page.fill("#Product-price", "1499.00");
  await expect(output).toContainText('"price": 1499');
  await expect(output).not.toContainText("aggregateRating");
  await expect(page.getByTestId("schema-notice")).toContainText("genuine customer reviews");

  await page.getByRole("button", { name: "Event", exact: true }).click();
  await expect(page.locator("#Event-name")).toHaveValue("Web Design Workshop");
  await page.getByRole("button", { name: "FAQ page" }).click();
  await expect(page.getByTestId("schema-notice")).toContainText("Google stopped showing FAQ rich results in May 2026");
  await page.getByRole("button", { name: "Add question" }).click();
  await expect(page.getByRole("group", { name: "Question 2" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Test in Google's Rich Results Test" })).toHaveAttribute("href", "https://search.google.com/test/rich-results");
  expect(await toolEvents(page)).toEqual([{ tool_name: "schema-markup-generator", tool_option: "Event:copy" }]);
});

test("SERP preview: measures, cuts long titles, previews on phones, copies tags", async ({ page, context }) => {
  await guard(context);
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
  await page.goto("/tools/serp-snippet-preview");
  await expect(page.getByTestId("serp-title")).toHaveText("Your page title appears here");

  const long = "Free Website Audit for Small Businesses in the Philippines: SEO, Speed, Mobile and Security";
  await page.fill("#serp-title", long);
  await expect(page.getByTestId("serp-title-meter-verdict")).toHaveText("Too long: Google will likely cut it off.");
  const shown = await page.getByTestId("serp-title").textContent();
  expect(shown!.endsWith(" ...")).toBe(true);
  expect(long.startsWith(shown!.slice(0, -4))).toBe(true);

  await page.fill("#serp-title", "Free Website Audit: SEO, Speed and Security");
  await expect(page.getByTestId("serp-title-meter-verdict")).toHaveText("Fits: Google should show it in full.");
  await expect(page.getByTestId("serp-title")).toHaveText("Free Website Audit: SEO, Speed and Security");

  const description = "Check your website's SEO, speed, mobile layout and security in one free report, with a score out of 100 and your top three fixes.";
  await page.fill("#serp-description", description);
  await expect(page.getByTestId("serp-description-meter-verdict")).toHaveText("Fits on desktop; phones will cut the end.");
  await page.fill("#serp-url", "heyjohnry.com/tools/website-audit");
  await page.fill("#serp-query", "website audit");
  const preview = page.getByTestId("serp-preview");
  await expect(preview).toContainText("https://heyjohnry.com › tools › website-audit");
  await expect(preview.locator("b").first()).toHaveText("website");

  await page.getByRole("button", { name: "Phone" }).click();
  await expect(page.getByTestId("serp-description")).toHaveText(/ \.\.\.$/);

  await page.getByRole("button", { name: "Copy tags" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    `<title>Free Website Audit: SEO, Speed and Security</title>\n<meta name="description" content="${description}">`,
  );
  expect(await toolEvents(page)).toEqual([
    { tool_name: "serp-snippet-preview", tool_option: "desktop" },
    { tool_name: "serp-snippet-preview", tool_option: "copy-tags" },
  ]);
});
