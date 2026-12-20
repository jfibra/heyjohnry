import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { unzipSync } from "fflate";

/**
 * OG image generator (Phase 4, batch 7): templates, sizes, uploads, Google
 * Fonts, share previews and meta tags, end to end on the local server.
 * Analytics requests are intercepted.
 */

async function guard(context: BrowserContext) {
  await context.addInitScript(() => localStorage.setItem("hj_analytics", "denied"));
  await context.route(/^https:\/\/([a-z0-9-]+\.)*(google-analytics\.com|analytics\.google\.com|googletagmanager\.com)\//, (r) => r.fulfill({ status: 204, body: "" }));
  await context.route("**/api/collect**", (r) => r.fulfill({ status: 204, body: "" }));
  await context.route("**/_vercel/**", (r) => r.fulfill({ status: 204, body: "" }));
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
}

test.beforeEach(async ({ context }) => guard(context));

const PAGE = "/tools/og-image-generator";
const canvas = (page: Page) => page.locator("canvas").first();
const dims = (page: Page) => canvas(page).evaluate((c: HTMLCanvasElement) => `${c.width}x${c.height}`);
/** A fingerprint of the drawn image. */
const fingerprint = (page: Page) =>
  canvas(page).evaluate((c: HTMLCanvasElement) => {
    const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
    let h = 2166136261;
    for (let i = 0; i < d.length; i += 4 * 37) h = Math.imul(h ^ ((d[i] >> 4) * 31 + (d[i + 1] >> 4) * 7 + (d[i + 2] >> 4)), 16777619);
    return h >>> 0;
  });
const pixel = (page: Page, x: number, y: number) =>
  canvas(page).evaluate((c: HTMLCanvasElement, [px, py]) => Array.from(c.getContext("2d")!.getImageData(px, py, 1, 1).data), [x, y] as const);
const pngSize = (b: Buffer | Uint8Array) => {
  const buf = Buffer.from(b);
  return `${buf.readUInt32BE(16)}x${buf.readUInt32BE(20)}`;
};
/** A solid-color PNG made in the page. */
const solidPng = async (page: Page, color: string, w: number, h: number) =>
  Buffer.from(
    await page.evaluate(
      ([c, width, height]) => {
        const cv = document.createElement("canvas");
        cv.width = Number(width);
        cv.height = Number(height);
        const ctx = cv.getContext("2d")!;
        ctx.fillStyle = String(c);
        ctx.fillRect(0, 0, cv.width, cv.height);
        return cv.toDataURL("image/png").split(",")[1];
      },
      [color, w, h] as const,
    ),
    "base64",
  );

test("ten templates each draw their own design", async ({ page }) => {
  await page.goto(PAGE);
  await page.getByRole("tab", { name: "Design" }).click();
  const radios = page.getByRole("radiogroup", { name: "Template" }).getByRole("radio");
  await expect(radios).toHaveCount(10);
  const seen = new Set<number>();
  for (const name of ["glow", "minimal", "bold", "split", "photo", "centered", "editorial", "terminal", "quote", "frame"]) {
    await page.getByRole("radio", { name: `Template: ${name}` }).click();
    await expect(page.getByRole("radio", { name: `Template: ${name}` })).toHaveAttribute("aria-checked", "true");
    await expect.poll(async () => seen.has(await fingerprint(page))).toBe(false);
    seen.add(await fingerprint(page));
    expect(await dims(page)).toBe("1200x630");
  }
  // Thumbnails are drawn for the picker.
  await expect(radios.locator("img")).toHaveCount(10);
});

test("sizes for X, LinkedIn and Pinterest; PNG, JPG and a ZIP of all four", async ({ page }) => {
  await page.goto(PAGE);
  for (const [name, size] of [
    [/^Size: x \(twitter\)/i, "1200x675"],
    [/^Size: linkedin/i, "1200x627"],
    [/^Size: pinterest/i, "1000x1500"],
    [/^Size: open graph/i, "1200x630"],
  ] as const) {
    await page.getByRole("radio", { name }).click();
    await expect.poll(() => dims(page)).toBe(size);
  }
  await page.getByRole("radio", { name: /^Size: pinterest/i }).click();
  const [png] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download 1000×1500 PNG" }).click()]);
  expect(png.suggestedFilename()).toBe("pinterest-pin-1000x1500.png");
  expect(pngSize(await readFile((await png.path())!))).toBe("1000x1500");

  await page.getByRole("radio", { name: "Format: jpg" }).click();
  const [jpg] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download 1000×1500 JPG" }).click()]);
  expect(jpg.suggestedFilename()).toBe("pinterest-pin-1000x1500.jpg");
  expect([...(await readFile((await jpg.path())!)).subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff]);

  await page.getByRole("radio", { name: "Format: png" }).click();
  const [zip] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "All 4 sizes (ZIP)" }).click()]);
  expect(zip.suggestedFilename()).toBe("social-images.zip");
  const files = unzipSync(new Uint8Array(await readFile((await zip.path())!)));
  expect(Object.fromEntries(Object.entries(files).map(([n, d]) => [n, pngSize(d)]))).toEqual({
    "og-image-1200x630.png": "1200x630",
    "x-image-1200x675.png": "1200x675",
    "linkedin-image-1200x627.png": "1200x627",
    "pinterest-pin-1000x1500.png": "1000x1500",
  });
});

test("background image and logo uploads are drawn, and can be removed", async ({ page }) => {
  await page.goto(PAGE);
  await page.getByRole("tab", { name: "Images" }).click();
  const before = await pixel(page, 1150, 20);

  await page.getByTestId("background-input").setInputFiles({ name: "red.png", mimeType: "image/png", buffer: await solidPng(page, "#ff0000", 800, 400) });
  await expect(page.getByTestId("background-name")).toHaveText("red.png");
  // Glow tints the photo with its background color (70%): red still shows through.
  await expect.poll(async () => (await pixel(page, 1150, 20))[0] - before[0]).toBeGreaterThan(40);
  const slider = page.getByRole("slider", { name: "Background color over the photo" });
  await slider.fill("95");
  await expect.poll(async () => (await pixel(page, 1150, 20))[0]).toBeLessThan(30);

  // The logo sits at the start of the footer row.
  await page.getByTestId("logo-input").setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: await solidPng(page, "#00ff00", 200, 200) });
  await expect.poll(async () => (await pixel(page, 100, 567))[1]).toBeGreaterThan(200);
  await page.getByRole("button", { name: "Remove the logo" }).click();
  await expect.poll(async () => (await pixel(page, 100, 567))[1]).toBeLessThan(120);
  await page.getByRole("button", { name: "Remove the background image" }).click();
  await expect(page.getByTestId("background-name")).toHaveCount(0);

  // Files that aren't images are refused with a message.
  await page.getByTestId("logo-input").setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hello") });
  await expect(page.getByRole("alert").filter({ hasText: "notes.txt" })).toContainText("notes.txt is not an image");
});

test("Google Fonts load from this site when chosen and the image is redrawn", async ({ page }) => {
  const external: string[] = [];
  page.on("request", (r) => {
    if (/fonts\.(googleapis|gstatic)\.com/.test(r.url())) external.push(r.url());
  });
  await page.goto(PAGE);
  await page.getByRole("tab", { name: "Design" }).click();
  const loaded = (name: string) => page.evaluate((n) => [...document.fonts].some((f) => f.family.includes(n) && f.status === "loaded"), name);
  expect(await loaded("Playfair")).toBe(false);
  const before = await fingerprint(page);
  await page.locator("#og-title-font").selectOption("playfair");
  await expect.poll(() => loaded("Playfair")).toBe(true);
  await expect.poll(() => fingerprint(page)).not.toBe(before);
  await page.locator("#og-body-font").selectOption("jetbrains");
  await expect.poll(() => loaded("JetBrains")).toBe(true);
  expect(external).toEqual([]);
});

test("share previews for Facebook, X, LinkedIn, Slack and WhatsApp", async ({ page }) => {
  await page.goto(PAGE);
  const previews = page.getByTestId("share-preview");
  await expect(previews.locator("figcaption")).toHaveText(["Facebook", "X (Twitter)", "LinkedIn", "Slack", "WhatsApp"]);
  for (const p of await previews.all()) {
    await expect(p.locator("img").first()).toHaveAttribute("src", /^blob:/);
    await expect(p).toContainText("Building Modern Web Apps");
  }
  await page.locator("#og-meta-title").fill("Shared title for the page");
  await page.locator("#og-meta-description").fill("What people see under the title");
  await page.locator("#og-page-url").fill("www.example.org/blog/post");
  await expect(previews.nth(0)).toContainText("Shared title for the page");
  await expect(previews.nth(0)).toContainText("What people see under the title");
  await expect(previews.nth(0)).toContainText("example.org");
  await expect(previews.nth(1)).toContainText("From example.org");

  // The preview image follows the design.
  const src = await previews.nth(0).locator("img").getAttribute("src");
  await page.getByRole("tab", { name: "Design" }).click();
  await page.getByRole("radio", { name: "Template: bold" }).click();
  await expect.poll(() => previews.nth(0).locator("img").getAttribute("src")).not.toBe(src);
});

test("meta tags follow the fields and the size, in HTML and Next.js, and copy", async ({ page }) => {
  await page.goto(PAGE);
  await page.locator("#og-title").fill(`Tips & "tricks" for launch day`);
  const html = page.getByTestId("meta-html");
  await expect(html).toContainText(`<meta property="og:title" content="Tips &amp; &quot;tricks&quot; for launch day" />`);
  await expect(html).toContainText(`<meta property="og:image" content="https://heyjohnry.com/og-image-1200x630.png" />`);
  await page.getByRole("radio", { name: /^Size: x \(twitter\)/i }).click();
  await expect(html).toContainText(`<meta property="og:image" content="https://heyjohnry.com/x-image-1200x675.png" />`);
  await expect(html).toContainText(`<meta property="og:image:height" content="675" />`);
  await page.locator("#og-handle").fill("https://x.com/someone");
  await expect(html).toContainText(`<meta name="twitter:site" content="@someone" />`);
  await page.locator("#og-image-url").fill("cdn.example.com/card.png");
  await expect(html).toContainText(`<meta name="twitter:image" content="https://cdn.example.com/card.png" />`);

  await page.getByRole("button", { name: "Copy tags" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await html.textContent());

  await page.getByRole("tab", { name: "Next.js" }).click();
  const next = page.getByTestId("meta-next");
  await expect(next).toBeVisible();
  await expect(next).toContainText("openGraph: {");
  await expect(next).toContainText(`images: [{ url: "https://cdn.example.com/card.png", width: 1200, height: 675`);
  await page.getByRole("button", { name: "Copy tags" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await next.textContent());
});

test("a low-contrast text color is flagged until the colors are reset", async ({ page }) => {
  await page.goto(PAGE);
  await page.getByRole("tab", { name: "Design" }).click();
  await expect(page.getByTestId("contrast-warning")).toHaveCount(0);
  await page.getByRole("textbox", { name: "Text", exact: true }).fill("#1a1f2b");
  await expect(page.getByTestId("contrast-warning")).toContainText("Text contrast is");
  await page.getByRole("button", { name: "Reset colors and fonts to the template's" }).click();
  await expect(page.getByTestId("contrast-warning")).toHaveCount(0);
});
