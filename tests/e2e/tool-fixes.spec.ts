import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { crc32, deflateSync } from "node:zlib";
import { unzipSync, strFromU8 } from "fflate";

/**
 * Phase 4 bug fixes in the browser tools, end to end on the local server
 * (see playwright.config.ts). Everything here runs client-side; analytics
 * requests are intercepted.
 */

async function guard(context: BrowserContext) {
  await context.addInitScript(() => localStorage.setItem("hj_analytics", "denied"));
  await context.route(/^https:\/\/([a-z0-9-]+\.)*(google-analytics\.com|analytics\.google\.com|googletagmanager\.com)\//, (r) => r.fulfill({ status: 204, body: "" }));
  await context.route("**/api/collect**", (r) => r.fulfill({ status: 204, body: "" }));
  await context.route("**/_vercel/**", (r) => r.fulfill({ status: 204, body: "" }));
}

test.beforeEach(async ({ context }) => guard(context));

/** An RGBA PNG whose pixel color comes from `color(x, y)`. */
function png(width: number, height: number, color: (x: number, y: number) => [number, number, number, number]): Buffer {
  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) raw.set(color(x, y), y * stride + 1 + x * 4);
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(12 + data.length);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), 8 + data.length);
    return out;
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

/** Width and height from a PNG's IHDR. */
function pngSize(data: Uint8Array): { width: number; height: number } {
  expect(Array.from(data.slice(0, 8))).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

/** Reads one pixel of a canvas on the page. */
async function pixel(page: Page, selector: string, x: number, y: number): Promise<number[]> {
  return page.locator(selector).evaluate((c: HTMLCanvasElement, [px, py]) => Array.from(c.getContext("2d")!.getImageData(px, py, 1, 1).data), [x, y]);
}

const near = (actual: number[], expected: number[], tolerance = 24) =>
  expect(actual.slice(0, 3).every((v, i) => Math.abs(v - expected[i]) <= tolerance), `pixel ${actual} should be close to ${expected}`).toBe(true);

// ---------------------------------------------------------------------------

test("JSON formatter keeps big integers exactly and reports errors with line and column", async ({ page }) => {
  await page.goto("/tools/json-formatter");
  const input = page.getByLabel("Input JSON");
  const output = page.getByLabel("Formatted output");

  const source = '{"id":12345678901234567890,"price":1.10,"big":1e400,"list":[1,-0.0]}';
  await input.fill(source);
  await page.getByRole("button", { name: "Beautify (2 Spaces)" }).click();
  await expect(output).toHaveValue(
    '{\n  "id": 12345678901234567890,\n  "price": 1.10,\n  "big": 1e400,\n  "list": [\n    1,\n    -0.0\n  ]\n}',
  );
  await expect(page.getByText("Valid JSON", { exact: true })).toBeVisible();
  await expect(page.getByText("Valid JSON Schema")).toHaveCount(0);
  await expect(page.getByTestId("lossy-notice")).toContainText("12345678901234567890");

  await page.getByRole("button", { name: "Minify (1 Line)" }).click();
  await expect(output).toHaveValue(source);

  // Round trip: the formatted output, minified again, is the original text.
  await input.fill((await output.inputValue()).replace(",", ",\n   "));
  await page.getByRole("button", { name: "Minify (1 Line)" }).click();
  await expect(output).toHaveValue(source);

  // An error clears the old output and points at the line.
  await input.fill('{\n  "a": 1,\n  "b": [1, 2,],\n}');
  await page.getByRole("button", { name: "Beautify (2 Spaces)" }).click();
  const alert = page.getByRole("alert").filter({ hasText: "Line" });
  await expect(alert).toContainText(/Line 3, column \d+/);
  await expect(alert).toContainText("Trailing comma");
  await expect(output).toHaveValue("");
  await expect(input).toHaveAttribute("aria-invalid", "true");

  await alert.getByRole("button", { name: /Auto-fix/ }).click();
  await expect(output).toHaveValue('{\n  "a": 1,\n  "b": [\n    1,\n    2\n  ]\n}');
  await expect(page.getByText(/Removed 2 trailing commas/)).toBeVisible();
});

test("password generator includes every selected character type and keeps one type on", async ({ page }) => {
  await page.goto("/tools/password-generator");
  const sets = {
    upper: { label: "Uppercase (A-Z)", re: /[A-Z]/ },
    lower: { label: "Lowercase (a-z)", re: /[a-z]/ },
    digits: { label: "Numbers (0-9)", re: /[0-9]/ },
    symbols: { label: "Symbols (!@#$%)", re: /[^A-Za-z0-9]/ },
  } as const;
  type Key = keyof typeof sets;

  async function select(keys: Key[]) {
    // Tick the wanted ones first, so the last-one guard never blocks the change.
    for (const k of keys) await page.getByLabel(sets[k].label).check();
    for (const k of Object.keys(sets) as Key[]) if (!keys.includes(k)) await page.getByLabel(sets[k].label).uncheck();
  }

  async function generate(count: number): Promise<string[]> {
    return page.evaluate(async (n) => {
      const button = document.querySelector<HTMLButtonElement>('button[aria-label="Generate a new password"]')!;
      const out = document.querySelector('[data-testid="password-output"]')!;
      const seen: string[] = [];
      for (let i = 0; i < n; i++) {
        const before = out.textContent;
        button.click();
        for (let t = 0; t < 50 && out.textContent === before; t++) await new Promise((r) => setTimeout(r, 0));
        seen.push(out.textContent ?? "");
      }
      return seen;
    }, count);
  }

  const combos: Key[][] = [
    ["upper", "lower", "digits", "symbols"],
    ["upper", "digits"],
    ["lower", "symbols"],
    ["upper", "lower", "digits"],
  ];
  await page.locator("#password-length").fill("8");
  for (const combo of combos) {
    await select(combo);
    const passwords = await generate(300);
    expect(new Set(passwords).size).toBeGreaterThan(290);
    for (const pw of passwords) {
      expect(pw).toHaveLength(8);
      for (const k of combo) expect(pw, `${pw} lacks ${k} (selected: ${combo.join(", ")})`).toMatch(sets[k].re);
      for (const k of Object.keys(sets) as Key[]) if (!combo.includes(k)) expect(pw, `${pw} has unselected ${k}`).not.toMatch(sets[k].re);
    }
  }

  // The last ticked type can't be turned off.
  await select(["digits"]);
  await page.getByLabel(sets.digits.label).click();
  await expect(page.getByLabel(sets.digits.label)).toBeChecked();
  await expect(page.locator("#password-sets-notice")).toHaveText("Pick at least one character type.");
  for (const pw of await generate(50)) expect(pw).toMatch(/^[0-9]{8}$/);
});

test("image compressor never offers a file bigger than the original", async ({ page }) => {
  await page.goto("/tools/image-compressor");
  await page.getByRole("button", { name: "Set quality" }).click();
  await page.getByRole("group", { name: "Save as" }).getByRole("button", { name: "JPG" }).click();

  // Flat two-color blocks: PNG stores this in a few hundred bytes, JPG can't.
  const original = png(800, 800, (x, y) => ((Math.floor(x / 100) + Math.floor(y / 100)) % 2 ? [228, 10, 45, 255] : [255, 255, 255, 255]));
  await page.locator('input[type="file"]').setInputFiles({ name: "flat-blocks.png", mimeType: "image/png", buffer: original });

  const kept = page.getByTestId("kept-original");
  await expect(kept).toBeVisible({ timeout: 20_000 });
  await expect(kept).toContainText("Already optimized, original kept");
  await expect(kept).toContainText(/as JPG it would be/);

  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download compressed flat-blocks.png" }).click()]);
  expect(download.suggestedFilename()).toBe("flat-blocks.png");
  const saved = await readFile((await download.path())!);
  expect(saved.equals(original)).toBe(true);

  // A photo-like image that does get smaller is still compressed.
  let seed = 42;
  const rand = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) >>> 24;
  const noisy = png(400, 300, () => [rand(), rand(), rand(), 255]);
  await page.locator('input[type="file"]').setInputFiles({ name: "noisy.png", mimeType: "image/png", buffer: noisy });
  const [download2] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download compressed noisy.png" }).click({ timeout: 20_000 }),
  ]);
  const saved2 = await readFile((await download2.path())!);
  expect(saved2.length).toBeLessThan(noisy.length);
});

test("image resizer crops, fits or stretches to a new shape instead of always stretching", async ({ page }) => {
  await page.goto("/tools/image-resizer");
  // 1600 × 900: red left of x=350, green in the middle 900 px, blue right of x=1250.
  const source = png(1600, 900, (x) => (x < 350 ? [255, 0, 0, 255] : x < 1250 ? [0, 255, 0, 255] : [0, 0, 255, 255]));
  await page.locator('input[type="file"]').setInputFiles({ name: "wide.png", mimeType: "image/png", buffer: source });
  await page.getByRole("button", { name: /Instagram square/ }).click();

  const canvas = 'canvas[aria-label^="Preview of the resized image, 1080 by 1080"]';
  await expect(page.locator(canvas)).toBeVisible();
  await expect(page.getByRole("button", { name: "Crop", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("crop-box")).toBeVisible();

  // Crop (default): the centered square is all green, nothing squashed.
  await expect.poll(async () => (await pixel(page, canvas, 5, 540))[1]).toBeGreaterThan(230);
  near(await pixel(page, canvas, 5, 540), [0, 255, 0]);
  near(await pixel(page, canvas, 1074, 540), [0, 255, 0]);

  // Moving the crop box all the way left brings the red edge in.
  const box = page.getByTestId("crop-box");
  await box.focus();
  for (let i = 0; i < 8; i++) await box.press("Shift+ArrowLeft");
  await expect.poll(async () => (await pixel(page, canvas, 5, 540))[0]).toBeGreaterThan(200);
  near(await pixel(page, canvas, 1074, 540), [0, 255, 0]);

  // Fit: whole image, white bands above and below.
  await page.getByRole("button", { name: "Fit", exact: true }).click();
  await expect.poll(() => pixel(page, canvas, 540, 5)).toEqual([255, 255, 255, 255]);
  near(await pixel(page, canvas, 5, 540), [255, 0, 0]);
  near(await pixel(page, canvas, 1074, 540), [0, 0, 255]);

  // Stretch, only when asked: red and blue fill the edges top to bottom.
  await page.getByRole("button", { name: "Stretch", exact: true }).click();
  await expect.poll(async () => (await pixel(page, canvas, 5, 5))[0]).toBeGreaterThan(200);
  near(await pixel(page, canvas, 1074, 1074), [0, 0, 255]);

  // The download has the preset's exact size.
  await page.getByRole("button", { name: "Crop", exact: true }).click();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download Resized Image" }).click()]);
  expect(pngSize(await readFile((await download.path())!))).toEqual({ width: 1080, height: 1080 });
});

test("UTM builder replaces existing tags and requires source, medium and campaign", async ({ page }) => {
  await page.goto("/tools/utm-builder");
  const copy = page.getByRole("button", { name: "Copy Full Campaign URL" });
  // The form starts with example values: clear them.
  for (const id of ["source", "medium", "campaign", "term", "content"]) await page.locator(`#utm-${id}`).fill("");
  await page.locator("#utm-url").fill("https://example.com/page?utm_source=old&UTM_Medium=x&ref=1#top");
  await expect(copy).toBeDisabled();
  await expect(page.getByTestId("utm-result")).toHaveText("Your tagged link appears here.");

  await page.locator("#utm-source").fill("newsletter");
  await page.locator("#utm-medium").fill("email");
  await expect(copy).toBeDisabled();
  await expect(page.locator("#utm-required-note")).toContainText("Campaign Name");
  await expect(page.getByRole("button", { name: "Shorten", exact: true })).toBeDisabled();

  await page.locator("#utm-campaign").fill("spring sale");
  await expect(copy).toBeEnabled();
  const result = page.getByTestId("utm-result");
  await expect(result).toHaveText("https://example.com/page?ref=1&utm_source=newsletter&utm_medium=email&utm_campaign=spring_sale#top");
  await expect(page.getByRole("status").filter({ hasText: "utm_source" })).toContainText("old");
  await expect(page.getByRole("link", { name: "Shorten", exact: true })).toBeVisible();

  await page.locator("#utm-medium").fill("");
  await expect(copy).toBeDisabled();
});

test("color palette generator explains invalid colors and accepts CSS formats", async ({ page }) => {
  await page.goto("/tools/color-palette-generator");
  const field = page.locator("#base-hex");
  const help = page.locator("#base-hex-help");

  await field.fill("zzz");
  await field.blur();
  await expect(help).toContainText('"zzz" isn\'t a color');
  await expect(field).toHaveAttribute("aria-invalid", "true");

  await field.fill("#12345");
  await expect(help).toContainText("has 5");

  for (const ok of ["teal", "rgb(0 128 128)", "hsl(180, 100%, 25%)", "#0F8", "#00808080"]) {
    await field.fill(ok);
    await expect(field, ok).not.toHaveAttribute("aria-invalid", "true");
  }
});

test("OG image generator keeps the tagline and footer clear of a very long title", async ({ page }) => {
  await page.goto("/tools/og-image-generator");
  const canvas = page.locator("canvas").first();
  type W = Window & { snaps?: Record<string, Uint8ClampedArray> };
  // Gradients are dithered slightly differently on each redraw, so compare
  // with a tolerance: text on the dark card differs by far more than 40.
  const snap = (name: string, y0: number, y1: number) =>
    canvas.evaluate((c: HTMLCanvasElement, [n, a, b]) => {
      const w = window as W;
      w.snaps = { ...w.snaps, [n]: c.getContext("2d")!.getImageData(0, Number(a), c.width, Number(b) - Number(a)).data };
    }, [name, y0, y1] as const);
  const changedPixels = (name: string, y0: number, y1: number) =>
    canvas.evaluate((c: HTMLCanvasElement, [n, a, b]) => {
      const before = (window as W).snaps![n];
      const now = c.getContext("2d")!.getImageData(0, Number(a), c.width, Number(b) - Number(a)).data;
      let count = 0;
      for (let i = 0; i < now.length; i += 4) {
        if (Math.max(Math.abs(now[i] - before[i]), Math.abs(now[i + 1] - before[i + 1]), Math.abs(now[i + 2] - before[i + 2])) > 40) count++;
      }
      return count;
    }, [name, y0, y1] as const);

  await page.locator("#og-title").fill("Short title");
  await page.locator("#og-subtitle").fill("A tagline that must stay visible");
  await expect.poll(() => canvas.evaluate((c: HTMLCanvasElement) => `${c.width}x${c.height}`)).toBe("1200x630");
  await page.waitForTimeout(200);
  await snap("footer", 520, 630);
  await snap("body", 0, 520);

  const long =
    "How we rebuilt our entire marketing website in a single weekend without breaking search rankings, analytics, forms or the patience of everyone involved in the launch";
  await page.locator("#og-title").fill(long);
  await expect.poll(() => changedPixels("body", 0, 520)).toBeGreaterThan(1000);
  // The footer area is unchanged: the long title and the tagline never reach it.
  expect(await changedPixels("footer", 520, 630)).toBe(0);

  // The tagline is still drawn: removing it changes the picture above the footer.
  await snap("withTagline", 0, 520);
  await page.locator("#og-subtitle").fill("");
  await expect.poll(() => changedPixels("withTagline", 0, 520)).toBeGreaterThan(300);
  expect(await changedPixels("footer", 520, 630)).toBe(0);
});

test("favicon generator downloads one ZIP with a real favicon.ico and the full package", async ({ page }) => {
  await page.goto("/tools/favicon-generator");
  await page.getByRole("button", { name: "Letters" }).click();
  await page.getByLabel("1 to 3 letters").fill("HJX!");
  await expect(page.getByLabel("1 to 3 letters")).toHaveValue("HJX");
  await page.getByLabel("Font").selectOption("serif");
  await page.getByLabel(/Different colors in dark mode/).check();
  await page.getByLabel(/Site name/).fill("Acme Studio Website");
  await expect(page.locator("pre").filter({ hasText: "favicon.svg" })).toContainText('<link rel="manifest" href="/site.webmanifest">');

  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /Download favicon package/ }).click()]);
  expect(download.suggestedFilename()).toBe("favicon-package.zip");
  const files = unzipSync(new Uint8Array(await readFile((await download.path())!)));
  expect(Object.keys(files)).toEqual([
    "favicon.ico",
    "favicon.svg",
    "apple-touch-icon.png",
    "icon-192.png",
    "icon-512.png",
    "icon-512-maskable.png",
    "site.webmanifest",
    "README.txt",
  ]);

  // ICO: header, three directory entries, and a PNG of the stated size behind each.
  const ico = files["favicon.ico"];
  const view = new DataView(ico.buffer, ico.byteOffset, ico.byteLength);
  expect([view.getUint16(0, true), view.getUint16(2, true), view.getUint16(4, true)]).toEqual([0, 1, 3]);
  const sizes = [0, 1, 2].map((i) => {
    const e = 6 + 16 * i;
    const size = ico[e];
    const bytes = view.getUint32(e + 8, true);
    const offset = view.getUint32(e + 12, true);
    expect(pngSize(ico.slice(offset, offset + bytes))).toEqual({ width: size, height: size });
    return size;
  });
  expect(sizes).toEqual([16, 32, 48]);

  expect(pngSize(files["apple-touch-icon.png"])).toEqual({ width: 180, height: 180 });
  expect(pngSize(files["icon-192.png"])).toEqual({ width: 192, height: 192 });
  expect(pngSize(files["icon-512.png"])).toEqual({ width: 512, height: 512 });
  expect(pngSize(files["icon-512-maskable.png"])).toEqual({ width: 512, height: 512 });

  const svg = strFromU8(files["favicon.svg"]);
  expect(svg).toContain("@media (prefers-color-scheme:dark)");
  expect(svg).toContain(">HJX</text>");
  const manifest = JSON.parse(strFromU8(files["site.webmanifest"]));
  expect(manifest.name).toBe("Acme Studio Website");
  expect(manifest.icons.map((i: { src: string }) => i.src)).toEqual(["/icon-192.png", "/icon-512.png", "/icon-512-maskable.png"]);
  expect(manifest.icons[2].purpose).toBe("maskable");
});

test("favicon generator uses an uploaded logo, and an SVG logo becomes favicon.svg", async ({ page }) => {
  await page.goto("/tools/favicon-generator");
  await page.getByRole("button", { name: "Your image" }).click();
  const zip = page.getByRole("button", { name: /Download favicon package/ });
  await expect(zip).toBeDisabled();

  const logo = png(64, 64, (x, y) => ((x - 32) ** 2 + (y - 32) ** 2 < 600 ? [228, 10, 45, 255] : [0, 0, 0, 0]));
  await page.locator('input[type="file"]').setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: logo });
  await expect(page.getByText("Using logo.png")).toBeVisible();
  await expect(page.locator("pre").filter({ hasText: "favicon.ico" })).not.toContainText("favicon.svg");
  const [d1] = await Promise.all([page.waitForEvent("download"), zip.click()]);
  const pngZip = unzipSync(new Uint8Array(await readFile((await d1.path())!)));
  expect(Object.keys(pngZip)).not.toContain("favicon.svg");
  expect(Object.keys(pngZip)).toContain("favicon.ico");

  const svgLogo = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#e40a2d"/></svg>';
  await page.locator('input[type="file"]').setInputFiles({ name: "logo.svg", mimeType: "image/svg+xml", buffer: Buffer.from(svgLogo) });
  await expect(page.getByText("Using logo.svg")).toBeVisible();
  const [d2] = await Promise.all([page.waitForEvent("download"), zip.click()]);
  const svgZip = unzipSync(new Uint8Array(await readFile((await d2.path())!)));
  expect(strFromU8(svgZip["favicon.svg"])).toBe(svgLogo);
});
