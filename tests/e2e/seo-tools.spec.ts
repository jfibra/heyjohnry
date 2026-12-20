import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";

/**
 * Part B batch 1, end to end: robots.txt generator and tester, XML sitemap
 * generator and redirect checker. The crawls and redirect checks target a
 * small site this spec serves on 127.0.0.1 (the test server allows that with
 * AUDIT_ALLOW_LOCAL=1, and only on a non-standard port), so nothing leaves
 * this machine. Each test uses its own X-Forwarded-For address so the
 * per-visitor limits don't collide.
 */

test.skip(Boolean(process.env.E2E_BASE_URL), "Needs the local test server, which may crawl a local site.");
test.describe.configure({ mode: "serial" });
test.setTimeout(90_000);

const BASE = "http://localhost:3456";
const PAGES = [
  { path: "/tools/robots-txt-generator", title: "Robots.txt Generator & Tester: Block AI Crawlers", h1: "Robots.txt Generator and Tester" },
  { path: "/tools/xml-sitemap-generator", title: "Free XML Sitemap Generator: Crawl Up to 500 Pages", h1: "XML Sitemap Generator" },
  { path: "/tools/redirect-checker", title: "Redirect Checker: See Every 301 and 302 Hop", h1: "Redirect Checker" },
];

let ip = 60;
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

/** A small site: pages, a robots.txt, redirects and a redirect to a private address. */
let site: Server;
let SITE = "";
test.beforeAll(async () => {
  site = createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://site.test");
    const html = (status: number, body: string, head = "", headers: Record<string, string> = {}) => {
      res.writeHead(status, { "Content-Type": "text/html; charset=utf-8", ...headers });
      res.end(`<!doctype html><html><head><title>Site</title>${head}</head><body>${body}</body></html>`);
    };
    const go = (status: number, location: string) => {
      res.writeHead(status, { Location: location, "Cache-Control": "max-age=60" });
      res.end();
    };
    switch (url.pathname) {
      case "/robots.txt":
        res.writeHead(200, { "Content-Type": "text/plain" });
        return res.end("User-agent: *\nDisallow: /private/\n\nUser-agent: GPTBot\nDisallow: /\n");
      case "/":
        return html(200, '<a href="/about">About</a> <a href="/services">Services</a> <a href="/old">Old</a> <a href="/draft">Draft</a> <a href="/private/x">P</a> <a href="/gone">Gone</a> <a href="/?sort=price">Sorted</a>');
      case "/about":
        return html(200, '<a href="/team">Team</a>');
      case "/services":
      case "/team":
        return html(200, "ok");
      case "/draft":
        return html(200, "draft", '<meta name="robots" content="noindex">');
      case "/old":
        return go(301, "/services");
      case "/r1":
        return go(301, "/r2");
      case "/r2":
        return go(302, "/services");
      case "/to-private":
        return go(301, "http://10.0.0.1/admin");
      case "/to-localhost":
        return go(302, "http://localhost/");
      default:
        return html(404, "not found");
    }
  });
  await new Promise<void>((done) => site.listen(0, "127.0.0.1", done));
  SITE = `http://127.0.0.1:${(site.address() as AddressInfo).port}`;
});
test.afterAll(async () => {
  await new Promise((resolve) => site.close(resolve));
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

test("robots.txt generator: AI preset, download, then test the draft", async ({ page, context }) => {
  await guard(context);
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
  await page.goto("/tools/robots-txt-generator");
  await page.fill("#robots-site", "shop.example.com");
  await page.getByRole("button", { name: "Block AI training" }).click();
  const output = page.getByTestId("robots-output");
  await expect(output).toContainText("User-agent: *\nDisallow:\n\n# AI crawlers\nUser-agent: GPTBot\nUser-agent: ClaudeBot");
  await expect(output).toContainText("Sitemap: https://shop.example.com/sitemap.xml");
  await page.getByRole("button", { name: "Copy" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("User-agent: Google-Extended");
  expect(await toolEvents(page)).toEqual([{ tool_name: "robots-txt-generator", tool_option: "block-ai:copy" }]);

  await page.getByLabel(/^OAI-SearchBot/).check();
  await expect(output).toContainText("User-agent: OAI-SearchBot");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download" }).click()]);
  expect(download.suggestedFilename()).toBe("robots.txt");
  const file = readFileSync((await download.path())!, "utf8");
  expect(file).toMatch(/User-agent: CCBot\nUser-agent: OAI-SearchBot\nDisallow: \/\n/);
  expect((await toolEvents(page)).at(-1)).toEqual({ tool_name: "robots-txt-generator", tool_option: "custom:download" });

  await page.getByRole("button", { name: "Block everything" }).click();
  await expect(page.getByTestId("robots-notes")).toContainText("blocks every crawler from the whole site");
  await page.getByRole("button", { name: "WordPress" }).click();
  await page.getByRole("button", { name: "Test this file" }).click();
  await expect(page.getByRole("tab", { name: "Test" })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#robots-text")).toHaveValue(/Allow: \/wp-admin\/admin-ajax\.php/);
  await page.fill("#robots-path", "https://shop.example.com/wp-admin/options.php");
  await page.getByRole("button", { name: "Test", exact: true }).click();
  const result = page.getByTestId("robots-result");
  await expect(result).toContainText("Blocked");
  await expect(result).toContainText('Rule "Disallow: /wp-admin/" on line 2, in the group for User-agent: *.');
  await page.fill("#robots-path", "/wp-admin/admin-ajax.php");
  await expect(result).toContainText("Allowed");
  await expect(result.locator("tbody tr")).toHaveCount(12);
});

test("robots.txt tester: fetches a live file and explains each crawler's result", async ({ page, context }) => {
  await guard(context);
  await page.goto("/tools/robots-txt-generator");
  await page.getByRole("tab", { name: "Test" }).click();
  await page.fill("#robots-fetch", `${SITE}/private/report`);
  await page.getByRole("button", { name: "Fetch robots.txt" }).click();
  await expect(page.getByTestId("robots-fetched")).toHaveText(`Found ${SITE}/robots.txt.`);
  await expect(page.locator("#robots-path")).toHaveValue("/private/report");
  await page.getByRole("button", { name: "Test", exact: true }).click();
  const result = page.getByTestId("robots-result");
  await expect(result).toContainText("Googlebot may not crawl /private/report");
  const row = (name: string) => result.locator("tbody tr").filter({ has: page.getByRole("rowheader", { name, exact: true }) });
  await expect(row("GPTBot")).toContainText("BlockedDisallow: /");
  await page.fill("#robots-path", "/about");
  await expect(row("Googlebot")).toContainText("Allowednone");
  await expect(row("GPTBot")).toContainText("Blocked");
  expect(await toolEvents(page)).toEqual([{ tool_name: "robots-txt-generator", tool_option: "tester:fetch" }]);
});

test("XML sitemap generator: crawls the site, leaves out what Google shouldn't index, downloads sitemap.xml", async ({ page, context }) => {
  await guard(context);
  await page.goto("/tools/xml-sitemap-generator");
  await page.fill("#sitemap-url", SITE);
  await page.getByRole("button", { name: "Generate sitemap" }).click();
  const summary = page.getByTestId("sitemap-summary");
  await expect(summary).toBeVisible({ timeout: 60_000 });
  await expect(summary.locator("h2")).toHaveText("4 pages for your sitemap");
  await expect(summary).toContainText("Checked 8 addresses on 127.0.0.1:");
  await expect(summary).toContainText("1 links with ?parameters were skipped.");
  const xml = page.getByTestId("sitemap-xml");
  for (const path of ["/", "/about", "/services", "/team"]) await expect(xml).toContainText(`<loc>${SITE}${path}</loc>`);
  await expect(xml).not.toContainText("/draft");
  await page.getByRole("button", { name: /^Left out/ }).click();
  const list = page.getByTestId("sitemap-pages");
  await expect(list).toContainText(`${SITE}/oldRedirects to ${SITE}/services`);
  await expect(list).toContainText(`${SITE}/draftnoindex (robots meta tag)`);
  await expect(list).toContainText(`${SITE}/private/xBlocked by robots.txt (Disallow: /private/)`);
  await page.getByRole("button", { name: /^Errors/ }).click();
  await expect(list).toContainText(`${SITE}/goneStatus 404`);
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download sitemap.xml" }).click()]);
  expect(download.suggestedFilename()).toBe("sitemap.xml");
  const file = readFileSync((await download.path())!, "utf8");
  expect(file.match(/<loc>/g)).toHaveLength(4);
  expect(file).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
  expect(await toolEvents(page)).toEqual([{ tool_name: "xml-sitemap-generator", tool_option: "skip-parameters" }]);
});

test("redirect checker: every hop with its status, change and headers", async ({ page, context }) => {
  await guard(context);
  await page.goto("/tools/redirect-checker");
  await page.fill("#redirect-url", `${SITE}/r1`);
  await page.getByRole("button", { name: "Phone browser" }).click();
  await page.getByRole("button", { name: "Check redirects" }).click();
  const summary = page.getByTestId("redirect-summary");
  await expect(summary.locator("h2")).toHaveText("2 redirects to the final page");
  await expect(summary).toContainText(`Ends at ${SITE}/services`);
  await expect(summary).toContainText("2 redirects in a row.");
  await expect(summary).toContainText("One redirect is temporary (302).");
  const hops = page.getByTestId("redirect-hop");
  await expect(hops).toHaveCount(3);
  await expect(hops.nth(0)).toContainText("301 Moved Permanently");
  await expect(hops.nth(0)).toContainText("Permanent redirect");
  await expect(hops.nth(0)).toContainText("new path");
  await expect(hops.nth(1)).toContainText("302 Found");
  await expect(hops.nth(2)).toContainText("200 OK");
  await hops.nth(0).getByText(/^Response headers/).click();
  await expect(hops.nth(0).locator("dl")).toContainText("cache-controlmax-age=60");
  expect(await toolEvents(page)).toEqual([{ tool_name: "redirect-checker", tool_option: "phone" }]);
});

test("the tool APIs refuse local, private and non-web addresses, typed or reached by a redirect", async ({ request }) => {
  const headers = { "X-Forwarded-For": "198.51.100.200" };
  const typed: [string, string][] = [
    ["http://localhost/", "Enter the address of a public website, like example.com."],
    ["http://10.0.0.1/", "Use the website's domain name, not an IP address."],
    ["http://169.254.169.254/latest/meta-data/", "Use the website's domain name, not an IP address."],
    ["http://192.168.1.1/", "Use the website's domain name, not an IP address."],
    ["http://[::1]/", "Use the website's domain name, not an IP address."],
    ["file:///etc/passwd", "Enter a website address that starts with http:// or https://, or just the domain."],
    ["ftp://example.com/", "Enter a website address that starts with http:// or https://, or just the domain."],
  ];
  for (const api of ["/api/tools/robots-txt", "/api/tools/redirects", "/api/tools/sitemap"]) {
    for (const [url, error] of typed) {
      const res = await request.post(api, { data: { url }, headers });
      expect(res.status(), `${api} ${url}`).toBe(400);
      expect((await res.json()).error, `${api} ${url}`).toBe(error);
    }
  }
  // A local test page that redirects to a private IP or to localhost on port 80 stops there.
  const port = new URL(SITE).port;
  for (const [path, shown] of [
    ["/to-private", "10.0.0.1"],
    ["/to-localhost", "localhost"],
  ]) {
    const res = await request.post("/api/tools/redirects", { data: { url: `${SITE}${path}` }, headers });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.error).toBe(`The page redirects to ${shown}, which isn't a public website, so the check stopped there.`);
    expect(body.hops).toHaveLength(1);
    expect(body.hops[0].url).toBe(`http://127.0.0.1:${port}${path}`);
    expect(body.finalUrl).toBeNull();
  }
});
