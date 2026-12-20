import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { createServer as createHttpsServer, type Server as HttpsServer } from "node:https";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

/**
 * Part B batch 1, third PR, end to end: word and character counter, and the
 * HTTP header and SSL checker. The header checks target servers this spec
 * runs on 127.0.0.1 and localhost (allowed by the test server with
 * AUDIT_ALLOW_LOCAL=1, only on non-standard ports), so nothing leaves this
 * machine. The HTTPS one uses a throwaway self-signed certificate.
 */

test.skip(Boolean(process.env.E2E_BASE_URL), "Needs the local test server, which checks local sites.");
test.describe.configure({ mode: "serial" });
test.setTimeout(60_000);

const BASE = "http://localhost:3456";
const PAGES = [
  { path: "/tools/word-counter", title: "Word Counter: Characters, Reading Time, Keyword Density", h1: "Word and Character Counter" },
  { path: "/tools/http-header-checker", title: "HTTP Header Checker and SSL Certificate Checker", h1: "HTTP Header and SSL Checker" },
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

let site: Server;
let secure: HttpsServer | null = null;
let SITE = "";
let SECURE = "";
let certDir = "";
test.beforeAll(async () => {
  site = createServer((req, res) => {
    const path = new URL(req.url ?? "/", "http://x").pathname;
    if (path === "/") {
      res.writeHead(301, { Location: "/final" });
      return res.end();
    }
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": "default-src 'self'; script-src 'self' 'unsafe-inline'",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "SAMEORIGIN",
      "X-XSS-Protection": "1; mode=block",
      Server: "Apache/2.4.41 (Ubuntu)",
      "X-Powered-By": "PHP/8.1.2",
    });
    res.end("<!doctype html><title>Final</title>");
  });
  await new Promise<void>((done) => site.listen(0, "127.0.0.1", done));
  SITE = `http://127.0.0.1:${(site.address() as AddressInfo).port}`;

  certDir = mkdtempSync(join(tmpdir(), "hj-e2e-tls-"));
  try {
    execFileSync("openssl", [
      "req", "-x509", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:prime256v1", "-nodes", "-days", "30",
      "-subj", "/CN=localhost/O=Test Org", "-addext", "subjectAltName=DNS:localhost",
      "-keyout", join(certDir, "key.pem"), "-out", join(certDir, "cert.pem"),
    ], { stdio: "ignore" });
  } catch {
    return;
  }
  secure = createHttpsServer({ key: readFileSync(join(certDir, "key.pem")), cert: readFileSync(join(certDir, "cert.pem")) }, (_req, res) => {
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
      "Content-Security-Policy": "default-src 'self'; frame-ancestors 'none'",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
    });
    res.end("ok");
  });
  await new Promise<void>((done) => secure!.listen(0, "localhost", done));
  SECURE = `https://localhost:${(secure.address() as AddressInfo).port}`;
});
test.afterAll(async () => {
  await Promise.all([new Promise((r) => site.close(r)), secure ? new Promise((r) => secure!.close(r)) : null]);
  rmSync(certDir, { recursive: true, force: true });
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

test("word counter: counts, platform limits, keyword density and focus keyword", async ({ page, context }) => {
  await guard(context);
  await page.goto("/tools/word-counter");
  const text = "Free SEO tools for small businesses. Our free SEO tools are fast!\n\nTry the SEO tools today at heyjohnry.com 🎉 #seo #tools @johnry";
  await page.fill("#counter-text", text);

  await expect(page.getByTestId("stat-words")).toHaveText("23");
  await expect(page.getByTestId("stat-characters")).toHaveText("129");
  await expect(page.getByTestId("stat-characters-no-spaces")).toHaveText("106");
  await expect(page.getByTestId("stat-sentences")).toHaveText("3");
  await expect(page.getByTestId("stat-paragraphs")).toHaveText("2");
  await expect(page.getByTestId("stat-reading")).toHaveText("6 sec");
  await expect(page.getByTestId("stat-longest-sentence")).toHaveText("11 words");

  // X counts the link as 23 and the emoji as 2: 140, not 129.
  await expect(page.getByTestId("limit-x")).toContainText("140 of 280 characters");
  await expect(page.getByTestId("limit-x")).toHaveAttribute("data-state", "fits");
  await expect(page.getByTestId("limit-instagram")).toContainText("2 of 30 hashtags · 1 of 20 @ tags");
  await expect(page.getByTestId("limit-linkedin-message")).toHaveText("Fits, with 2,871 characters to spare.");
  await expect(page.getByTestId("limit-title")).toHaveAttribute("data-state", "over");
  await expect(page.getByTestId("limit-description")).toHaveAttribute("data-state", "fits");

  const table = page.getByTestId("density-table");
  await expect(table.locator("tbody tr").first()).toHaveText(/seo\s*4\s*17\.4%/);
  await expect(table.locator("tbody td:first-child").filter({ hasText: /^(the|for|at)$/ })).toHaveCount(0);
  await page.getByRole("button", { name: "2-word phrases" }).click();
  await expect(table.locator("tbody tr")).toHaveCount(2);
  await expect(table.locator("tbody tr").first()).toHaveText(/seo tools\s*4\s*17\.4%/);
  await page.getByRole("checkbox", { name: /Ignore common words/ }).uncheck();
  await page.getByRole("button", { name: "Single words" }).click();
  await expect(table.locator("tbody td:first-child").filter({ hasText: /^for$/ })).toHaveCount(1);

  await page.fill("#focus-keyword", "SEO tools");
  await expect(page.getByTestId("focus-result")).toHaveText("“SEO tools” appears 4 times, 17.4% of your words.");

  // Too many hashtags for Instagram, too long for X.
  await page.fill("#counter-text", Array.from({ length: 31 }, (_, i) => `#tag${i}`).join(" ") + " " + "word ".repeat(20));
  await expect(page.getByTestId("limit-instagram-message")).toHaveText("1 hashtag too many.");
  await expect(page.getByTestId("limit-x")).toHaveAttribute("data-state", "over");

  await page.getByRole("button", { name: "Clear" }).click();
  await expect(page.getByTestId("stat-words")).toHaveText("0");
  await expect(page.locator("#counter-text")).toBeFocused();
  expect(await toolEvents(page)).toEqual([
    { tool_name: "word-counter", tool_option: "type" },
    { tool_name: "word-counter", tool_option: "focus-keyword" },
  ]);
});

test("header checker: follows the redirect, grades headers, flags versions, no HTTPS", async ({ page, context }) => {
  await guard(context);
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
  await page.goto("/tools/http-header-checker");
  await page.fill("#headers-url", SITE);
  await page.getByRole("button", { name: "Check headers" }).click();

  const summary = page.getByTestId("headers-summary");
  await expect(summary).toBeVisible({ timeout: 30_000 });
  await expect(summary).toContainText("200 OK");
  await expect(summary).toContainText(`${SITE}/final`);
  await expect(summary).toContainText("1 redirect first");
  await expect(page.getByTestId("headers-score")).toHaveText("2 of 5 key security headers set well");

  const finding = (id: string) => page.locator(`[data-testid="header-finding"][data-id="${id}"]`);
  await expect(finding("hsts")).toHaveAttribute("data-grade", "missing");
  await expect(finding("hsts")).toContainText("isn't served over HTTPS");
  await expect(finding("csp")).toHaveAttribute("data-grade", "warn");
  await expect(finding("csp")).toContainText("'unsafe-inline'");
  await expect(finding("framing")).toHaveAttribute("data-grade", "good");
  await expect(finding("nosniff")).toHaveAttribute("data-grade", "good");
  await expect(finding("referrer")).toHaveAttribute("data-grade", "missing");
  await expect(finding("xss")).toHaveAttribute("data-grade", "warn");
  await expect(page.getByTestId("disclosures")).toContainText("Server: Apache/2.4.41 (Ubuntu)");
  await expect(page.getByTestId("disclosures")).toContainText("X-Powered-By: PHP/8.1.2");

  await expect(page.getByTestId("certificate-verdict")).toContainText("This address doesn't use HTTPS.");
  await expect(page.getByTestId("all-headers")).toContainText("x-content-type-options");
  await page.getByRole("button", { name: "Copy headers" }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("x-frame-options: SAMEORIGIN");
  expect(await toolEvents(page)).toEqual([
    { tool_name: "http-header-checker", tool_option: "bot" },
    { tool_name: "http-header-checker", tool_option: "copy-headers" },
  ]);
});

test("header checker: reads an HTTPS certificate and reports a self-signed one", async ({ page, context }) => {
  test.skip(!secure, "openssl isn't installed");
  await guard(context);
  await page.goto("/tools/http-header-checker");
  await page.fill("#headers-url", SECURE);
  await page.getByRole("button", { name: "Phone browser" }).click();
  await page.getByRole("button", { name: "Check headers" }).click();

  await expect(page.getByTestId("headers-score")).toHaveText("5 of 5 key security headers set well", { timeout: 30_000 });
  await expect(page.locator('[data-testid="header-finding"][data-id="hsts"]')).toContainText("The header has everything the HSTS preload list asks for.");
  const cert = page.getByTestId("certificate");
  await expect(page.getByTestId("certificate-verdict")).toHaveText("The certificate is self-signed, so browsers don't trust it.");
  await expect(page.getByTestId("certificate-verdict")).toHaveAttribute("data-grade", "bad");
  await expect(cert).toContainText("localhost (Test Org)");
  await expect(cert).toContainText("ECDSA P-256, ecdsa-with-SHA256");
  await expect(cert).toContainText(/TLSv1\.[23]/);
  await expect(page.getByTestId("certificate-chain").locator("li")).toHaveCount(1);
  await expect(page.getByTestId("disclosures")).toHaveCount(0);
  expect(await toolEvents(page)).toEqual([{ tool_name: "http-header-checker", tool_option: "phone" }]);
});

test("the header checker API refuses local, private and non-web addresses", async ({ request }) => {
  const headers = { "X-Forwarded-For": "198.51.100.250" };
  for (const [url, error] of [
    ["http://localhost/", "Enter the address of a public website, like example.com."],
    ["https://localhost/", "Enter the address of a public website, like example.com."],
    ["http://169.254.169.254/latest/meta-data/", "Use the website's domain name, not an IP address."],
    ["http://10.0.0.1/", "Use the website's domain name, not an IP address."],
    ["http://[::1]/", "Use the website's domain name, not an IP address."],
    ["file:///etc/passwd", "Enter a website address that starts with http:// or https://, or just the domain."],
    ["ftp://example.com/", "Enter a website address that starts with http:// or https://, or just the domain."],
  ]) {
    const res = await request.post("/api/tools/headers", { data: { url }, headers });
    expect(res.status(), url).toBe(400);
    expect((await res.json()).error, url).toBe(error);
  }
});
