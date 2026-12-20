import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { crc32, deflateSync } from "node:zlib";
import { unzipSync } from "fflate";

/**
 * Image resizer (Phase 4, batch 5), end to end on the local server:
 * platform presets, percentage scaling, batches with a ZIP, per-image crop,
 * pica resampling in a worker, SVG, the 50-file cap. Analytics requests are
 * intercepted.
 */

async function guard(context: BrowserContext) {
  await context.addInitScript(() => localStorage.setItem("hj_analytics", "denied"));
  await context.route(/^https:\/\/([a-z0-9-]+\.)*(google-analytics\.com|analytics\.google\.com|googletagmanager\.com)\//, (r) => r.fulfill({ status: 204, body: "" }));
  await context.route("**/api/collect**", (r) => r.fulfill({ status: 204, body: "" }));
  await context.route("**/_vercel/**", (r) => r.fulfill({ status: 204, body: "" }));
}

test.beforeEach(async ({ context }) => guard(context));

function png(width: number, height: number, color: (x: number, y: number) => number[]): Buffer {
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

const pngSize = (b: Uint8Array) => {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  return { width: v.getUint32(16), height: v.getUint32(20) };
};

/** Decodes an image on the page; returns its size and the RGBA of the given points. */
async function decode(page: Page, data: Uint8Array, type: string, points: [number, number][] = []) {
  return page.evaluate(
    async ([b64, mime, pts]) => {
      const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const bmp = await createImageBitmap(new Blob([bin], { type: mime }));
      const canvas = new OffscreenCanvas(bmp.width, bmp.height);
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(bmp, 0, 0);
      return { width: bmp.width, height: bmp.height, px: pts.map(([x, y]) => Array.from(ctx.getImageData(x, y, 1, 1).data)) };
    },
    [Buffer.from(data).toString("base64"), type, points] as const
  );
}

const near = (actual: number[], expected: number[], tolerance = 30) =>
  expect(actual.slice(0, 3).every((v, i) => Math.abs(v - expected[i]) <= tolerance), `pixel ${actual} should be close to ${expected}`).toBe(true);

// 1600 × 900: red left of x=350, green in the middle 900 px, blue right of x=1250.
const WIDE = png(1600, 900, (x) => (x < 350 ? [255, 0, 0, 255] : x < 1250 ? [0, 255, 0, 255] : [0, 0, 255, 255]));
const TALL = png(900, 1600, (_, y) => (y < 800 ? [255, 200, 0, 255] : [0, 80, 255, 255]));

const files = (page: Page) => page.locator('input[type="file"]');

async function zipFrom(page: Page, button: string) {
  const [download] = await Promise.all([page.waitForEvent("download", { timeout: 60_000 }), page.getByRole("button", { name: button }).click()]);
  expect(download.suggestedFilename()).toBe("resized-images.zip");
  return unzipSync(new Uint8Array(await readFile((await download.path())!)));
}

test("platform presets set their exact sizes", async ({ page }) => {
  await page.goto("/tools/image-resizer");
  await files(page).setInputFiles({ name: "wide.png", mimeType: "image/png", buffer: WIDE });
  const presets: [RegExp, number, number][] = [
    [/Instagram post/, 1080, 1350],
    [/Instagram square/, 1080, 1080],
    [/Instagram story/, 1080, 1920],
    [/Facebook cover/, 1640, 624],
    [/LinkedIn banner/, 1584, 396],
    [/YouTube thumbnail/, 1280, 720],
    [/X post/, 1600, 900],
    [/X header/, 1500, 500],
    [/Open Graph/, 1200, 630],
  ];
  for (const [name, w, h] of presets) {
    await page.getByRole("button", { name }).click();
    await expect(page.locator(`canvas[aria-label="Preview of the resized image, ${w} by ${h} pixels"]`)).toBeVisible();
    await expect(page.locator("#resize-width")).toHaveValue(String(w));
    await expect(page.locator("#resize-height")).toHaveValue(String(h));
  }
});

test("scale by percentage, then download at that size", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/tools/image-resizer");
  await files(page).setInputFiles({ name: "wide.png", mimeType: "image/png", buffer: WIDE });
  await page.getByRole("button", { name: "50%", exact: true }).click();
  await expect(page.locator("#resize-width")).toHaveValue("800");
  await expect(page.locator("#resize-height")).toHaveValue("450");
  await page.locator("#resize-percent").fill("33");
  await expect(page.locator("#resize-width")).toHaveValue("528");
  await expect(page.locator("#resize-height")).toHaveValue("297");
  await expect(page.getByRole("button", { name: "50%", exact: true })).toHaveAttribute("aria-pressed", "false");

  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download Resized Image" }).click()]);
  expect(download.suggestedFilename()).toBe("wide-528x297.png");
  const data = await readFile((await download.path())!);
  expect(pngSize(data)).toEqual({ width: 528, height: 297 });
  // Resampled with pica in the worker: the colors stay clean.
  const img = await decode(page, data, "image/png", [[40, 150], [264, 150], [500, 150]]);
  near(img.px[0], [255, 0, 0]);
  near(img.px[1], [0, 255, 0]);
  near(img.px[2], [0, 0, 255]);
  await expect(page.getByTestId("resize-saved")).toContainText("Saved 528 × 297 PNG");
  expect(errors).toEqual([]);
});

test("a batch: one width for all, each keeping its shape, in one ZIP", async ({ page }) => {
  await page.goto("/tools/image-resizer");
  await files(page).setInputFiles([
    { name: "wide.png", mimeType: "image/png", buffer: WIDE },
    { name: "tall.png", mimeType: "image/png", buffer: TALL },
  ]);
  await expect(page.getByRole("button", { name: "Edit wide.png" })).toHaveAttribute("aria-pressed", "true");
  await page.locator("#resize-width").fill("400");
  await expect(page.getByTestId("batch-note")).toHaveText("Every image is 400 px wide, with its height following its own shape.");
  const zip = await zipFrom(page, "Download all (2) as ZIP");
  expect(Object.keys(zip).sort()).toEqual(["tall-400x711.png", "wide-400x225.png"]);
  expect(pngSize(zip["wide-400x225.png"])).toEqual({ width: 400, height: 225 });
  expect(pngSize(zip["tall-400x711.png"])).toEqual({ width: 400, height: 711 });
  await expect(page.getByTestId("resize-saved")).toContainText("Saved 2 images in resized-images.zip");

  // Switching the image shown keeps the rule: the tall one is 400 wide too.
  await page.getByRole("button", { name: "Edit tall.png" }).click();
  await expect(page.locator("#resize-height")).toHaveValue("711");
  await page.getByRole("button", { name: "Remove wide.png" }).click();
  await expect(page.getByRole("button", { name: "Download Resized Image" })).toBeVisible();
  await page.getByRole("button", { name: "Clear all" }).click();
  await expect(page.getByRole("button", { name: "Select images to resize" })).toBeVisible();
});

test("a batch into a preset: each image keeps its own crop position", async ({ page }) => {
  await page.goto("/tools/image-resizer");
  await files(page).setInputFiles([
    { name: "a.png", mimeType: "image/png", buffer: WIDE },
    { name: "b.png", mimeType: "image/png", buffer: WIDE },
  ]);
  await page.getByRole("button", { name: /Instagram square/ }).click();
  await expect(page.getByTestId("batch-note")).toHaveText("Every image is saved at 1080 × 1080.");
  // Move only b's crop box to the left edge.
  await page.getByRole("button", { name: "Edit b.png" }).click();
  const box = page.getByTestId("crop-box");
  await box.focus();
  for (let i = 0; i < 8; i++) await box.press("Shift+ArrowLeft");

  const zip = await zipFrom(page, "Download all (2) as ZIP");
  expect(Object.keys(zip).sort()).toEqual(["a-1080x1080.png", "b-1080x1080.png"]);
  const a = await decode(page, zip["a-1080x1080.png"], "image/png", [[5, 540], [1074, 540]]);
  const b = await decode(page, zip["b-1080x1080.png"], "image/png", [[5, 540], [1074, 540]]);
  near(a.px[0], [0, 255, 0]);
  near(a.px[1], [0, 255, 0]);
  near(b.px[0], [255, 0, 0]);
  near(b.px[1], [0, 255, 0]);

  // Fit applies to every image, with the padding color.
  await page.getByRole("button", { name: "Fit", exact: true }).click();
  const fitted = await zipFrom(page, "Download all (2) as ZIP");
  const f = await decode(page, fitted["a-1080x1080.png"], "image/png", [[540, 5], [5, 540]]);
  expect(f.px[0]).toEqual([255, 255, 255, 255]);
  near(f.px[1], [255, 0, 0]);
});

test("an SVG is drawn at the new size, sharp", async ({ page }) => {
  await page.goto("/tools/image-resizer");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="50" viewBox="0 0 100 50"><rect width="50" height="50" fill="#ff0000"/><rect x="50" width="50" height="50" fill="#0000ff"/></svg>`;
  await files(page).setInputFiles({ name: "logo.svg", mimeType: "image/svg+xml", buffer: Buffer.from(svg) });
  await page.getByRole("button", { name: "200%", exact: true }).click();
  await page.locator("#resize-percent").fill("800");
  await expect(page.locator("#resize-width")).toHaveValue("800");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download Resized Image" }).click()]);
  expect(download.suggestedFilename()).toBe("logo-800x400.png");
  const data = await readFile((await download.path())!);
  expect(pngSize(data)).toEqual({ width: 800, height: 400 });
  // A hard edge in the middle: no blur from upscaling a small bitmap.
  const img = await decode(page, data, "image/png", [[397, 200], [403, 200]]);
  near(img.px[0], [255, 0, 0], 5);
  near(img.px[1], [0, 0, 255], 5);
});

test("up to 50 images at a time; a size limit applies to each image in the ZIP", async ({ page }) => {
  await page.goto("/tools/image-resizer");
  const tiles = Array.from({ length: 52 }, (_, i) => ({ name: `tile-${i + 1}.png`, mimeType: "image/png", buffer: png(30, 20, () => [i * 4, 100, 200, 255]) }));
  await files(page).setInputFiles(tiles);
  await expect(page.getByTestId("resize-add-message")).toHaveText("Up to 50 images at a time: 2 left out.");
  await expect(page.getByRole("button", { name: /^Edit tile-/ })).toHaveCount(50);
  await expect(page.getByRole("button", { name: "Add more images" })).toBeDisabled();
  await page.getByRole("button", { name: "Clear all" }).click();

  // Noisy photos, saved as JPG under 30 KB each.
  let seed = 9;
  const rand = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) >>> 24;
  const noisy = (name: string) => ({ name, mimeType: "image/png", buffer: png(900, 600, () => [rand(), rand(), rand(), 255]) });
  await files(page).setInputFiles([noisy("one.png"), noisy("two.png"), noisy("three.png")]);
  await page.getByRole("group", { name: "Save as" }).getByRole("button", { name: "JPG" }).click();
  await page.locator("#max-size").fill("30");
  const zip = await zipFrom(page, "Download all (3) as ZIP");
  expect(Object.keys(zip)).toHaveLength(3);
  for (const [name, data] of Object.entries(zip)) {
    expect(name).toMatch(/^(one|two|three)-\d+x\d+\.jpg$/);
    expect(data.length).toBeLessThanOrEqual(30_000);
  }
  await expect(page.getByTestId("resize-saved")).toContainText("Saved 3 images");
});
