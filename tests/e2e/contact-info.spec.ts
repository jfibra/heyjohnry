import { test, expect, type BrowserContext, type Page } from "@playwright/test";

/**
 * Contact details: every tel: link calls +63 934 869 1050, every WhatsApp
 * link goes through /whatsapp?from=<page> and ends on wa.me/639193103370, and
 * the redirect itself (/whatsapp, /wa). Runs against the local server or, with
 * a production config, heyjohnry.com: the hj_analytics=denied cookie means the
 * redirect sends no Google Analytics event, and other analytics is blocked.
 */

const TEL = "tel:+639348691050";
const SCHEMA_PHONE = "+63-934-869-1050";
const WA = "https://wa.me/639193103370";
const DEFAULT_URL = `${WA}?text=Hi%20Johnry%2C%20I%20found%20you%20on%20heyjohnry.com`;

const PAGES = [
  "/",
  "/contact",
  "/about",
  "/services",
  "/services/nextjs-development",
  "/services/saas-mvp-development",
  "/web-developer-cebu",
  "/hire-filipino-web-developer",
  "/privacy",
  "/projects",
  "/tools",
  "/news",
  "/links",
];

async function guard(context: BrowserContext, baseURL: string) {
  await context.addInitScript(() => localStorage.setItem("hj_analytics", "denied"));
  await context.addCookies([{ name: "hj_analytics", value: "denied", url: baseURL }]);
  await context.route(/^https:\/\/([a-z0-9-]+\.)*(google-analytics\.com|analytics\.google\.com|googletagmanager\.com)\//, (r) => r.fulfill({ status: 204, body: "" }));
  await context.route("**/api/collect**", (r) => r.fulfill({ status: 204, body: "" }));
  await context.route("**/_vercel/**", (r) => r.fulfill({ status: 204, body: "" }));
  // Never leave for WhatsApp itself.
  await context.route(/^https:\/\/(wa\.me|([a-z0-9-]+\.)*whatsapp\.com)\//, (r) => r.abort());
}

test.beforeEach(async ({ context, baseURL }) => guard(context, baseURL!));

async function hrefs(page: Page, selector: string) {
  return page.locator(selector).evaluateAll((links) => links.map((a) => a.getAttribute("href") ?? ""));
}

/** Location of the redirect, without following it. */
async function redirectOf(page: Page, href: string) {
  const res = await page.request.get(href, { maxRedirects: 0 });
  return { status: res.status(), location: res.headers()["location"], headers: res.headers() };
}

const WHATSAPP_LINKS = 'a[href*="wa.me"], a[href*="whatsapp.com"], a[href^="/whatsapp"], a[href^="/wa?"], a[href="/wa"]';

for (const path of PAGES) {
  test(`${path}: calls go to +63 934 869 1050, WhatsApp to wa.me/639193103370`, async ({ page }) => {
    await page.goto(path);

    const tels = await hrefs(page, 'a[href^="tel:"]');
    if (path !== "/links") expect(tels.length, "phone links on the page").toBeGreaterThan(0);
    for (const tel of tels) expect(tel).toBe(TEL);

    const whatsapp = await hrefs(page, WHATSAPP_LINKS);
    expect(whatsapp.length, "WhatsApp links on the page").toBeGreaterThan(0);
    for (const href of new Set(whatsapp)) {
      expect(href, "goes through /whatsapp, credited to this page").toBe(`/whatsapp?from=${path}`);
      const { status, location } = await redirectOf(page, href);
      expect(status).toBe(302);
      expect(location).toBe(DEFAULT_URL);
    }

    // JSON-LD: every telephone is the new number.
    const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
    const phones: string[] = [];
    const walk = (node: unknown) => {
      if (Array.isArray(node)) node.forEach(walk);
      else if (node && typeof node === "object") {
        for (const [key, value] of Object.entries(node)) {
          if (key === "telephone") phones.push(String(value));
          else walk(value);
        }
      }
    };
    blocks.forEach((block) => walk(JSON.parse(block)));
    for (const phone of phones) expect(phone).toBe(SCHEMA_PHONE);

    // The old number appears only as WhatsApp, inside a /whatsapp link.
    const strays = await page.evaluate(() => {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const found: string[] = [];
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = node.textContent ?? "";
        if (node.parentElement?.closest("script, style, noscript, template")) continue;
        if (!/919\D?310\D?3370/.test(text)) continue;
        const card = node.parentElement?.closest("a");
        if (!card?.getAttribute("href")?.startsWith("/whatsapp")) found.push(text.trim());
      }
      return found;
    });
    expect(strays, "old number outside a WhatsApp link").toEqual([]);

    if (path !== "/links") {
      await expect(page.getByText("+63 934 869 1050").first()).toBeAttached();
    }
  });
}

test("the Quick Message panel's WhatsApp link goes through /whatsapp", async ({ page }) => {
  await page.goto("/about");
  await page.getByRole("button", { name: "Toggle quick contact chat" }).click();
  const link = page.getByRole("link", { name: /WhatsApp \(\+63 919 310 3370\)/ });
  await expect(link).toHaveAttribute("href", "/whatsapp?from=/about");
  expect((await redirectOf(page, "/whatsapp?from=/about")).location).toBe(DEFAULT_URL);
});

test("footer shows the call number and the WhatsApp number separately", async ({ page }) => {
  await page.goto("/contact");
  const footer = page.locator("footer");
  await expect(footer.getByRole("link", { name: "+63 934 869 1050" }).first()).toHaveAttribute("href", TEL);
  await expect(footer.getByRole("link", { name: "+63 919 310 3370 (WhatsApp)" }).first()).toHaveAttribute("href", "/whatsapp?from=/contact");
  await expect(page.getByRole("link", { name: "+63 919 310 3370 (WhatsApp)" }).first()).toBeVisible();
});

test("/whatsapp and /wa: 302 to wa.me with the default message, noindex, never cached", async ({ page }) => {
  for (const path of ["/whatsapp", "/wa", "/whatsapp?from=/contact", "/wa?from=/links"]) {
    const { status, location, headers } = await redirectOf(page, path);
    expect(status, path).toBe(302);
    expect(location, path).toBe(DEFAULT_URL);
    expect(headers["x-robots-tag"], path).toBe("noindex");
    expect(headers["cache-control"], path).toContain("no-store");
  }
  const head = await page.request.head("/whatsapp", { maxRedirects: 0 });
  expect(head.status()).toBe(302);
  expect(head.headers()["location"]).toBe(DEFAULT_URL);
});

test("?text= passes a custom message through, encoded, cut at 500 characters", async ({ page }) => {
  const custom = await redirectOf(page, "/whatsapp?text=Hi, I need a website quote");
  expect(custom.location).toBe(`${WA}?text=Hi%2C%20I%20need%20a%20website%20quote`);

  const tricky = "Price? 50% & more #1 + ñ 🙂";
  const encoded = await redirectOf(page, `/wa?text=${encodeURIComponent(tricky)}`);
  expect(new URL(encoded.location).searchParams.get("text")).toBe(tricky);

  const long = await redirectOf(page, `/whatsapp?text=${"a".repeat(600)}`);
  expect(new URL(long.location).searchParams.get("text")).toBe("a".repeat(500));
});

test("the sitemap leaves out /whatsapp and /wa", async ({ page }) => {
  const xml = await (await page.request.get("/sitemap.xml")).text();
  expect(xml).toContain("<loc>");
  expect(xml).not.toMatch(/<loc>[^<]*\/(whatsapp|wa)(\?[^<]*)?<\/loc>/);
});

test("the stored analytics choice is copied into the cookie the redirect reads", async ({ page, context }) => {
  await context.clearCookies();
  await page.goto("/contact");
  await expect
    .poll(async () => (await context.cookies()).find((c) => c.name === "hj_analytics")?.value)
    .toBe("denied");
});
