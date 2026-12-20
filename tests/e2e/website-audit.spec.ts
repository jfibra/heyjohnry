import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo, Server } from "node:net";
import { header, startSink, type Mail } from "./smtp-sink";

/**
 * The free website audit, end to end, auditing pages of the local test
 * server itself (playwright.config.ts sets AUDIT_ALLOW_LOCAL=1 and empty
 * Web Risk and PageSpeed keys, so nothing about these audits leaves this
 * machine, and the invalid database key keeps audits in the server's
 * memory). Mail goes to the SMTP sink. Each test uses its own
 * X-Forwarded-For address so the per-visitor limits don't collide.
 */

test.skip(Boolean(process.env.E2E_BASE_URL), "Needs the local test server, which may audit itself.");
test.describe.configure({ mode: "serial" });
test.setTimeout(90_000);

const BASE = "http://localhost:3456";
const TARGET = `${BASE}/tools/json-formatter`;
const PAGES = [
  { path: "/tools/website-audit", title: "Free Website Audit: SEO, Speed & Security Checker", h1: "Free Website Audit" },
  { path: "/tools/seo-checker", title: "SEO Checker: Free On-Page SEO Check for Any URL", h1: "Free SEO Checker" },
  { path: "/tools/seo-audit-philippines", title: "SEO Audit Philippines: Free Check for PH Business Sites", h1: "Free SEO Audit for Businesses in the Philippines" },
  { path: "/tools/website-speed-test", title: "Website Speed Test: Free Core Web Vitals Checker", h1: "Free Website Speed Test" },
  { path: "/tools/meta-tag-checker", title: "Meta Tag Checker: Preview Google, Facebook & X Cards", h1: "Meta Tag Checker" },
];

let ip = 10;
async function guard(context: BrowserContext) {
  await context.setExtraHTTPHeaders({ "X-Forwarded-For": `203.0.113.${ip++}` });
  await context.addInitScript(() => {
    try {
      localStorage.setItem("hj_analytics", "denied");
    } catch {}
    // Collect GA4 events instead of sending them.
    const w = window as unknown as { __events: unknown[][]; gtag: (...args: unknown[]) => void };
    w.__events = [];
    w.gtag = (...args: unknown[]) => void w.__events.push(args);
  });
  await context.route(/^https:\/\/([a-z0-9-]+\.)*(google-analytics\.com|analytics\.google\.com|googletagmanager\.com)\//, (r) => r.fulfill({ status: 204, body: "" }));
  await context.route("**/api/collect**", (r) => r.fulfill({ status: 204, body: "" }));
  await context.route("**/_vercel/**", (r) => r.fulfill({ status: 204, body: "" }));
  await context.route(/^https:\/\/calendly\.com\//, (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<title>Calendly</title>" }));
}

const events = (page: Page) => page.evaluate(() => (window as unknown as { __events: unknown[][] }).__events.filter((e) => e[0] === "event").map((e) => ({ name: e[1] as string, params: e[2] as Record<string, unknown> })));

async function audit(page: Page, path: string, url: string) {
  await page.goto(path);
  await page.fill("#audit-url", url);
  await page.locator("[data-testid=audit-form] button[type=submit]").click();
  await expect(page.getByTestId("audit-report")).toBeVisible({ timeout: 60_000 });
}

const mails: Mail[] = [];
let sink: Server;
test.beforeAll(async () => {
  sink = await startSink(mails);
});
test.afterAll(async () => {
  await new Promise((resolve) => sink.close(resolve));
});

test("an audit shows the score, categories, top fixes and every check, and the PDF downloads", async ({ page, context }) => {
  await guard(context);
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
  await page.goto("/tools/website-audit");
  await expect(page.locator("h1")).toHaveText("Free Website Audit");
  await page.fill("#audit-url", TARGET);
  await page.locator("[data-testid=audit-form] button[type=submit]").click();
  await expect(page.getByTestId("audit-progress")).toBeVisible();
  await expect(page.getByTestId("audit-report")).toBeVisible({ timeout: 60_000 });

  const score = Number(await page.getByTestId("audit-score").textContent());
  expect(score).toBeGreaterThanOrEqual(0);
  expect(score).toBeLessThanOrEqual(100);
  await expect(page.getByTestId("audit-grade")).toHaveText(/^Grade [ABCDF]$/);
  await expect(page.getByTestId("audit-summary")).not.toBeEmpty();
  for (const c of ["seo", "speed", "mobile", "security", "trust"]) await expect(page.getByTestId(`category-${c}`)).toBeVisible();
  expect(await page.getByTestId("audit-check").count()).toBeGreaterThanOrEqual(45);
  await expect(page.getByTestId("audit-passed")).not.toHaveAttribute("open", "");
  await expect(page.getByText("Google PageSpeed results aren't included")).toBeVisible();

  // Plain-language fixes: every warning or critical check has what was found and at least one step.
  for (const item of await page.locator("[data-testid=audit-check][data-status=critical], [data-testid=audit-check][data-status=warning]").all()) {
    await expect(item.getByText("How to fix")).toBeVisible();
  }

  // A category tab shows only its checks.
  await page.getByRole("group", { name: "Show checks for" }).getByRole("button", { name: "Security" }).click();
  const ids = await page.locator("[data-testid=audit-check]").evaluateAll((els) => els.map((e) => e.getAttribute("data-id")));
  expect(ids.length).toBeGreaterThan(5);
  expect(ids.every((id) => id?.startsWith("security."))).toBe(true);

  // Previews and the call link with UTM tags and the audited domain.
  await expect(page.getByTestId("audit-previews").getByText("Google search result")).toBeVisible();
  const cta = new URL((await page.getByTestId("audit-cta").getAttribute("href")) ?? "", BASE);
  expect(cta.hostname).toBe("calendly.com");
  expect(Object.fromEntries(cta.searchParams)).toMatchObject({ utm_source: "audit_tool", utm_medium: "report", utm_campaign: "tools", a1: "Website audit: localhost" });
  await expect(page.getByTestId("audit-cta")).toHaveText(/Book a free 30-min call/);
  const [popup] = await Promise.all([page.waitForEvent("popup"), page.getByTestId("audit-cta").click()]);
  await popup.close();

  // PDF: needs an email address, then downloads a real PDF.
  await page.getByRole("button", { name: "Download PDF" }).click();
  await expect(page.getByText("Enter a valid email address first.")).toBeVisible();
  await page.fill("#audit-email", "visitor@example.test");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PDF" }).click()]);
  expect(download.suggestedFilename()).toBe("website-audit-localhost.pdf");
  const pdf = readFileSync((await download.path())!);
  expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");

  const sent = await events(page);
  expect(sent.map((e) => e.name)).toEqual(expect.arrayContaining(["audit_start", "audit_complete", "audit_cta_click", "audit_pdf"]));
  const complete = sent.find((e) => e.name === "audit_complete")!;
  expect(complete.params.grade).toMatch(/^[ABCDF]$/);
  expect(complete.params.score_bucket).toMatch(/^\d+-\d+$/);
  expect(JSON.stringify(sent)).not.toContain("json-formatter");
  expect(JSON.stringify(sent)).not.toContain("visitor@example.test");

  // The share link opens the same report, not indexed.
  await page.getByRole("button", { name: "Copy share link" }).click();
  const shareUrl = await page.evaluate(() => navigator.clipboard.readText());
  expect(shareUrl).toMatch(/\/tools\/website-audit\/r\/[0-9a-f-]{36}$/);
  await page.goto(shareUrl);
  await expect(page.locator("h1")).toContainText("localhost");
  await expect(page.getByTestId("audit-score")).toHaveText(String(score));
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("the report can be emailed with the PDF attached", async ({ page, context }) => {
  await guard(context);
  await audit(page, "/tools/website-audit", TARGET);
  await expect(page.getByText("saved result from the last 24 hours")).toBeVisible();
  await page.fill("#audit-email", "owner@example.test");
  await page.fill("#audit-name", "Ana Cruz");
  await page.getByLabel("Johnry may contact me about these results.").check();
  const before = mails.length;
  await page.getByRole("button", { name: "Email me this report" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Sent to owner@example.test" })).toBeVisible({ timeout: 30_000 });
  await expect.poll(() => mails.length).toBe(before + 1);
  const mail = mails[mails.length - 1];
  expect(mail.envelopeTo).toEqual(["owner@example.test"]);
  expect(header(mail.raw, "Subject")).toMatch(/^Your website audit: localhost scored \d+\/100 \([ABCDF]\)$/);
  expect(mail.raw).toMatch(/Content-Type: application\/pdf;?\s*name=(\"?)website-audit-localhost\.pdf\1/);
  const sent = await events(page);
  expect(sent.find((e) => e.name === "audit_email")?.params).toMatchObject({ consent: true });
});

test("the SEO checker and speed test open on their tab; the meta tag checker only checks tags", async ({ page, context }) => {
  await guard(context);
  await audit(page, "/tools/seo-checker", TARGET);
  await expect(page.getByRole("group", { name: "Show checks for" }).getByRole("button", { name: "SEO" })).toHaveAttribute("aria-pressed", "true");
  await audit(page, "/tools/website-speed-test", TARGET);
  await expect(page.getByRole("group", { name: "Show checks for" }).getByRole("button", { name: "Speed" })).toHaveAttribute("aria-pressed", "true");

  await audit(page, "/tools/meta-tag-checker", `${BASE}/tools/utm-builder`);
  const ids = await page.locator("[data-testid=audit-check]").evaluateAll((els) => els.map((e) => e.getAttribute("data-id")));
  expect(ids.length).toBeGreaterThan(5);
  expect(ids.every((id) => id?.startsWith("seo."))).toBe(true);
  expect(ids).not.toContain("seo.h1");
  await expect(page.getByTestId("audit-previews")).toBeVisible();
  await expect(page.getByTestId("audit-compare")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Run the full website audit", exact: true })).toHaveAttribute("href", /\/tools\/website-audit\?url=/);
});

test("compare with a competitor shows both sites' scores", async ({ page, context }) => {
  await guard(context);
  await audit(page, "/tools/website-audit", TARGET);
  await page.fill("#audit-compare-url", `${BASE}/tools/password-generator`);
  await page.getByTestId("audit-compare").getByRole("button", { name: "Compare" }).click();
  const table = page.getByTestId("audit-compare").locator("table");
  await expect(table).toBeVisible({ timeout: 60_000 });
  await expect(table.locator("tbody tr")).toHaveCount(7);
  expect((await events(page)).some((e) => e.name === "audit_compare")).toBe(true);
});

test("bad addresses, missing pages and expired share links get plain messages", async ({ page, context }) => {
  await guard(context);
  await page.goto("/tools/website-audit");
  for (const [input, message] of [
    ["not a website", "Enter the address of a public website"],
    ["http://192.168.1.1/", "not an IP address"],
    [`${BASE}/this-page-does-not-exist`, "status 404"],
  ] as const) {
    await page.fill("#audit-url", input);
    await page.locator("[data-testid=audit-form] button[type=submit]").click();
    await expect(page.getByTestId("audit-error")).toContainText(message, { timeout: 30_000 });
  }
  const res = await page.goto("/tools/website-audit/r/00000000-0000-4000-8000-000000000000");
  expect(res?.status()).toBe(404);
});

test("a visitor's sixth fresh audit in an hour is refused", async ({ request }) => {
  const headers = { "X-Forwarded-For": "198.51.100.77", "Content-Type": "application/json" };
  for (let i = 1; i <= 5; i++) {
    const res = await request.post("/api/audit", { headers, data: { url: `${BASE}/missing-${i}` } });
    expect(res.status()).toBe(200);
    expect(await res.text()).toContain('"type":"error"');
  }
  const sixth = await request.post("/api/audit", { headers, data: { url: `${BASE}/missing-6` } });
  expect(sixth.status()).toBe(429);
  expect((await sixth.json()).error).toMatch(/limit of 5 checks an hour/);
});

test("the API refuses localhost, private and reserved IPs, IPv6 and other schemes, typed or reached by a redirect", async ({ request }) => {
  // The test server is in test mode, which allows only itself (localhost on a non-standard port).
  let n = 1;
  const post = (url: string) =>
    request.post("/api/audit", { headers: { "X-Forwarded-For": `192.0.2.${n++}`, "Content-Type": "application/json" }, data: { url } });

  const ip = "Use the website's domain name, not an IP address.";
  const local = "Enter the address of a public website, like example.com.";
  const scheme = "Enter a website address that starts with http:// or https://, or just the domain.";
  const typed: [string, string][] = [
    ["localhost", local],
    ["http://localhost/", local],
    ["https://localhost:443/", local],
    ["127.0.0.1", ip],
    ["http://127.0.0.1/", ip],
    ["10.0.0.1", ip],
    ["172.16.0.1", ip],
    ["172.31.255.254", ip],
    ["192.168.1.1", ip],
    ["169.254.169.254", ip],
    ["http://169.254.169.254/latest/meta-data/", ip],
    ["169.254.1.1", ip],
    ["http://[::1]/", ip],
    ["http://[::ffff:127.0.0.1]/", ip],
    ["http://[fd00::1]/", ip],
    ["http://[fe80::1]/", ip],
    ["file:///etc/passwd", scheme],
    ["ftp://example.com/", scheme],
    ["metadata.google.internal", local],
  ];
  for (const [input, message] of typed) {
    const res = await post(input);
    expect(res.status(), input).toBe(400);
    expect((await res.json()).error, input).toBe(message);
  }

  // A stand-in for a public site that redirects. The audit must stop at the redirect.
  const seen: string[] = [];
  const site = createServer((req, res) => {
    seen.push(req.url ?? "");
    const target = new URL(req.url ?? "/", "http://x").searchParams.get("u");
    if (target) res.writeHead(302, { Location: target }).end();
    else res.writeHead(404).end();
  });
  await new Promise<void>((done) => site.listen(0, "127.0.0.1", done));
  const origin = `http://127.0.0.1:${(site.address() as AddressInfo).port}`;
  try {
    const redirects: [string, string][] = [
      ["http://localhost/", "localhost"],
      ["http://127.0.0.1/", "127.0.0.1"],
      ["http://10.0.0.1/", "10.0.0.1"],
      ["http://172.16.0.1/", "172.16.0.1"],
      ["http://192.168.1.1/", "192.168.1.1"],
      ["http://169.254.169.254/latest/meta-data/", "169.254.169.254"],
      ["http://[::1]/", "[::1]"],
      ["http://[fd00::1]/", "[fd00::1]"],
      ["http://[fe80::1]/", "[fe80::1]"],
      ["file:///etc/passwd", "file:///etc/passwd"],
      ["ftp://example.com/x", "ftp://example.com/x"],
      ["http://metadata.google.internal/", "metadata.google.internal"],
    ];
    for (const [target, shown] of redirects) {
      seen.length = 0;
      const path = `/go?u=${encodeURIComponent(target)}`;
      const res = await post(`${origin}${path}`);
      expect(res.status(), target).toBe(200);
      const lines = (await res.text()).trim().split("\n").map((line) => JSON.parse(line) as { type: string; error?: string });
      expect(lines.find((l) => l.type === "error")?.error, target).toBe(`The page redirects to ${shown}, which isn't a public website, so the audit stopped there.`);
      expect(lines.some((l) => l.type === "result"), target).toBe(false);
      // robots.txt, then the page; nothing after the redirect.
      expect(seen, target).toEqual(["/robots.txt", path]);
    }
  } finally {
    await new Promise((done) => site.close(done));
  }
});

test("the five pages have their own title, H1, schema and links to each other", async ({ page, context, request }) => {
  await guard(context);
  for (const p of PAGES) {
    await page.goto(p.path);
    await expect(page).toHaveTitle(p.title);
    await expect(page.locator("h1")).toHaveText(p.h1);
    const types = await page.locator('script[type="application/ld+json"]').evaluateAll((els) => els.flatMap((e) => [JSON.parse(e.textContent ?? "{}")].flat().flatMap((d) => (d["@graph"] ?? [d]).map((x: { "@type": string }) => x["@type"]))));
    for (const t of ["WebApplication", "BreadcrumbList", "FAQPage"]) expect(types, `${p.path} ${t}`).toContain(t);
    const nav = page.getByRole("navigation", { name: "SEO tools" });
    for (const other of PAGES.filter((o) => o.path !== p.path)) await expect(nav.locator(`a[href="${other.path}"]`)).toHaveCount(1);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `https://heyjohnry.com${p.path}`);
  }
  // The sitemap and the /tools hub list tools from the database (developer_tools), which gains the
  // five rows with the 20261220150000_website_audit.sql migration; share links never appear there.
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).not.toContain("/tools/website-audit/r/");
});
