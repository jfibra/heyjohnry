import { test, expect, type BrowserContext } from "@playwright/test";

/**
 * "Discovered – currently not indexed" fixes, end to end: long-form case
 * studies (src/data/caseStudyBodies.ts, shown while Studio's text is empty),
 * measured compressor size pages and honest lastmod dates in sitemap.xml.
 */

test.skip(Boolean(process.env.E2E_BASE_URL), "Checks the local fallback content.");

const PROJECTS = [
  "oc-hospital-beds",
  "peptide-punch",
  "chiloquin-lawn-care",
  "chiloquin-equipment-rentals",
  "barako-brews",
  "peptide-health-digest",
  "inspira-peptides",
  "sugar-splash",
  "discount-peptides",
  "signature-outsourcing",
];

async function guard(context: BrowserContext) {
  await context.addInitScript(() => {
    try {
      localStorage.setItem("hj_analytics", "denied");
    } catch {}
  });
  await context.route(/^https:\/\/([a-z0-9-]+\.)*(google-analytics\.com|analytics\.google\.com|googletagmanager\.com)\//, (r) => r.fulfill({ status: 204, body: "" }));
  await context.route("**/api/collect**", (r) => r.fulfill({ status: 204, body: "" }));
  await context.route("**/_vercel/**", (r) => r.fulfill({ status: 204, body: "" }));
}

test("every case study has 500 to 800 words and no author notes on the page", async ({ page, context }) => {
  await guard(context);
  for (const slug of PROJECTS) {
    const res = await page.goto(`/projects/${slug}`);
    expect(res?.status(), slug).toBe(200);
    const html = await page.content();
    expect(html, slug).not.toContain("TODO-JOHNRY");
    await expect(page.getByText("Case Study", { exact: true }), slug).toBeVisible();
    // The case study itself: everything in <main> before the "More case studies" strip.
    const words = await page.locator("main").evaluate((main) => {
      const text = (main as HTMLElement).innerText.split(/\n\s*More case studies\s*\n/i)[0];
      return (text.match(/[A-Za-z0-9][A-Za-z0-9'’\-.,]*/g) ?? []).length;
    });
    expect(words, slug).toBeGreaterThanOrEqual(500);
    expect(words, slug).toBeLessThanOrEqual(800);
  }
  await page.goto("/projects/chiloquin-equipment-rentals");
  await expect(page.getByRole("heading", { name: "Built around three machines" })).toBeVisible();
  await expect(page.getByText("its tracks retract to 39 inches", { exact: false })).toBeVisible();
});

test("each compressor size page shows its own measured results", async ({ page, context }) => {
  await guard(context);
  const expected: Record<string, string[]> = {
    "100kb": ["98.5 KB", "95.9 KB, resized to 2,646 × 1,442"],
    "200kb": ["151.8 KB", "199.8 KB"],
    "1mb": ["570.6 KB (original kept)", "308.2 KB"],
  };
  for (const [size, cells] of Object.entries(expected)) {
    await page.goto(`/tools/image-compressor/${size}`);
    const table = page.getByRole("table", { name: /measured in Chrome on 21 December 2026/ });
    await expect(table, size).toHaveCount(1);
    await expect(table.locator("tbody tr"), size).toHaveCount(3);
    for (const cell of cells) await expect(table.getByRole("cell", { name: cell, exact: true }), `${size}: ${cell}`).toBeVisible();
    await expect(table.getByRole("rowheader", { name: /Desktop screenshot, 2,940 × 1,602 px/ })).toBeVisible();
  }
});

test("sitemap lastmod dates are content dates, never the time the sitemap was made", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  const entries = new Map([...xml.matchAll(/<url>\s*<loc>([^<]+)<\/loc>(?:\s*<lastmod>([^<]+)<\/lastmod>)?/g)].map((m) => [new URL(m[1]).pathname, m[2] ?? null]));
  const day = (path: string) => entries.get(path)?.slice(0, 10) ?? null;
  expect(day("/tools/json-formatter")).toBe("2026-12-21");
  expect(day("/tools/image-compressor/100kb")).toBe("2026-12-21");
  expect(day("/tools/image-compressor")).toBe("2026-12-20");
  expect(day("/services/nextjs-development")).toBe("2026-12-20");
  expect(day("/web-developer-cebu")).toBe("2026-12-20");
  // The template date, or the Studio date if the project was edited later.
  expect(day("/projects/oc-hospital-beds")! >= "2026-12-21").toBe(true);
  const recent = [...entries].filter(([, lm]) => lm && Date.now() - Date.parse(lm) < 10 * 60_000);
  expect(recent, "lastmod set to the generation time").toEqual([]);
  const missing = [...entries].filter(([path, lm]) => !lm && /^\/(tools|services)\//.test(path));
  expect(missing).toEqual([]);
});
