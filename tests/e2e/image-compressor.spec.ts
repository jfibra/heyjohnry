import { test, expect, type BrowserContext, type Page, type Download } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { crc32, deflateSync } from "node:zlib";
import { unzipSync } from "fflate";
import { jpegExif } from "../../src/lib/tools/image/meta.ts";

/**
 * Image compressor (Phase 4, batch 4), end to end on the local server:
 * formats, transparency, metadata, ZIP, compare view, the 50-file cap.
 * Everything runs in the browser; analytics requests are intercepted.
 */

async function guard(context: BrowserContext) {
  await context.addInitScript(() => localStorage.setItem("hj_analytics", "denied"));
  await context.route(/^https:\/\/([a-z0-9-]+\.)*(google-analytics\.com|analytics\.google\.com|googletagmanager\.com)\//, (r) => r.fulfill({ status: 204, body: "" }));
  await context.route("**/api/collect**", (r) => r.fulfill({ status: 204, body: "" }));
  await context.route("**/_vercel/**", (r) => r.fulfill({ status: 204, body: "" }));
}

test.beforeEach(async ({ context }) => guard(context));

/** An RGBA PNG whose pixel color comes from `color(x, y)`. */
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

function noise(seed: number) {
  return () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) >>> 24;
}

/** Chunk types of a PNG, in order. */
function pngChunkTypes(b: Buffer): string[] {
  const types: string[] = [];
  for (let i = 8; i + 12 <= b.length; i += 12 + b.readUInt32BE(i)) types.push(b.subarray(i + 4, i + 8).toString("latin1"));
  return types;
}

/** Decodes an image on the page; returns its size and the RGBA of the given points. */
async function decode(page: Page, data: Buffer, type: string, points: [number, number][] = []) {
  return page.evaluate(
    async ([b64, mime, pts]) => {
      const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const bmp = await createImageBitmap(new Blob([bin], { type: mime }));
      const canvas = new OffscreenCanvas(bmp.width, bmp.height);
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(bmp, 0, 0);
      return { width: bmp.width, height: bmp.height, px: pts.map(([x, y]) => Array.from(ctx.getImageData(x, y, 1, 1).data)) };
    },
    [data.toString("base64"), type, points] as const
  );
}

const near = (actual: number[], expected: number[], tolerance = 24) =>
  expect(actual.slice(0, 3).every((v, i) => Math.abs(v - expected[i]) <= tolerance), `pixel ${actual} should be close to ${expected}`).toBe(true);

async function saveAs(page: Page, format: "JPG" | "WebP" | "AVIF" | "PNG") {
  await page.getByRole("group", { name: "Save as" }).getByRole("button", { name: format, exact: true }).click();
}

/** Waits for the item's result and downloads it. */
async function downloadItem(page: Page, name: string): Promise<{ download: Download; data: Buffer }> {
  const button = page.getByRole("button", { name: `Download compressed ${name}` });
  await expect(button).toBeEnabled({ timeout: 60_000 });
  const [download] = await Promise.all([page.waitForEvent("download"), button.click()]);
  return { download, data: await readFile((await download.path())!) };
}

const files = (page: Page) => page.locator('input[type="file"]');

/** Console errors and CSP violations on the page. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" || /Content Security Policy/i.test(m.text())) errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

// Photo-like: a gradient with grain, the left 60 columns fully transparent.
const rand = noise(5);
const PHOTO = png(400, 300, (x, y) => [Math.min(255, (x * 255) / 400 + (rand() >> 3)), Math.min(255, (y * 255) / 300 + (rand() >> 3)), 140 + (rand() >> 4), x < 60 ? 0 : 255]);

test("transparent PNG to JPG: filled with the chosen color, with a warning", async ({ page }) => {
  await page.goto("/tools/image-compressor");
  await page.getByRole("button", { name: "Set quality" }).click();
  await saveAs(page, "JPG");
  await page.locator("#jpg-fill").fill("#00ff00");
  await files(page).setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: PHOTO });

  const { download, data } = await downloadItem(page, "logo.png");
  expect(download.suggestedFilename()).toBe("logo-compressed.jpg");
  const img = await decode(page, data, "image/jpeg", [[20, 150], [300, 150]]);
  expect([img.width, img.height]).toEqual([400, 300]);
  near(img.px[0], [0, 255, 0]);
  expect(img.px[1][1]).toBeLessThan(230); // the photo part isn't painted over
  await expect(page.getByTestId("transparency-warning")).toContainText("filled with #00ff00");
  await expect(page.getByText("Transparent areas filled with #00ff00 (JPG).")).toBeVisible();

  // WebP keeps the transparency, and the warning goes away.
  await saveAs(page, "WebP");
  const webp = await downloadItem(page, "logo.png");
  expect(webp.download.suggestedFilename()).toBe("logo-compressed.webp");
  expect((await decode(page, webp.data, "image/webp", [[20, 150]])).px[0][3]).toBeLessThan(10);
  await expect(page.getByTestId("transparency-warning")).toHaveCount(0);
});

test("PNG: reduce colors gives a smaller palette PNG with transparency; lossless keeps every pixel", async ({ page }) => {
  await page.goto("/tools/image-compressor");
  await page.getByRole("button", { name: "Set quality" }).click();
  await saveAs(page, "PNG");
  await expect(page.getByRole("button", { name: "Reduce colors (smaller)" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('label[for="quality"]')).toContainText("Up to 163 colors");
  await files(page).setInputFiles({ name: "shot.png", mimeType: "image/png", buffer: PHOTO });

  const lossy = await downloadItem(page, "shot.png");
  expect(lossy.download.suggestedFilename()).toBe("shot-compressed.png");
  expect(lossy.data.length).toBeLessThan(PHOTO.length * 0.7);
  expect(lossy.data[25], "color type 3: palette").toBe(3);
  expect(pngChunkTypes(lossy.data)).toEqual(expect.arrayContaining(["PLTE", "tRNS"]));
  const decoded = await decode(page, lossy.data, "image/png", [[10, 10], [300, 200]]);
  expect(decoded.px[0][3]).toBe(0);
  expect(decoded.px[1][3]).toBe(255);

  await page.getByRole("button", { name: "Lossless" }).click();
  await expect(page.locator("#quality")).toHaveCount(0);
  const exact = await downloadItem(page, "shot.png");
  // Either a lossless re-encode or the original (when that is smaller): same pixels either way.
  const points: [number, number][] = [[100, 100], [250, 40], [399, 299]];
  const [a, b] = [await decode(page, PHOTO, "image/png", points), await decode(page, exact.data, "image/png", points)];
  expect(b.px).toEqual(a.px);
  expect(pngChunkTypes(exact.data)).not.toContain("PLTE");
});

test("AVIF: a real AVIF file from the worker, transparency kept, no CSP or console errors", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/tools/image-compressor");
  await page.getByRole("button", { name: "Set quality" }).click();
  await saveAs(page, "AVIF");
  await files(page).setInputFiles({ name: "photo.png", mimeType: "image/png", buffer: PHOTO });
  const { download, data } = await downloadItem(page, "photo.png");
  expect(download.suggestedFilename()).toBe("photo-compressed.avif");
  expect(data.subarray(4, 12).toString("latin1")).toBe("ftypavif");
  expect(data.length).toBeLessThan(PHOTO.length / 5);
  const img = await decode(page, data, "image/avif", [[10, 150], [300, 150]]);
  expect([img.width, img.height]).toEqual([400, 300]);
  expect(img.px[0][3]).toBeLessThan(10);
  expect(img.px[1][3]).toBe(255);
  await expect(page.getByTestId("total-savings")).toContainText("saved");
  expect(errors).toEqual([]);
});

/** A JPEG made by the browser (left half red, right half blue), with an EXIF block added. */
async function photoWithExif(page: Page, orientation: number): Promise<Buffer> {
  const b64 = await page.evaluate(async () => {
    const c = new OffscreenCanvas(300, 200);
    const ctx = c.getContext("2d")!;
    for (let x = 0; x < 300; x += 2) {
      ctx.fillStyle = x < 150 ? `rgb(${230 + (x % 20)},20,30)` : `rgb(20,30,${230 + (x % 20)})`;
      ctx.fillRect(x, 0, 2, 200);
    }
    const blob = await c.convertToBlob({ type: "image/jpeg", quality: 0.98 });
    let s = "";
    for (const v of new Uint8Array(await blob.arrayBuffer())) s += String.fromCharCode(v);
    return btoa(s);
  });
  const jpeg = Buffer.from(b64, "base64");
  // IFD0: Make (offset into the block), Orientation, GPS pointer (to an empty GPS IFD).
  const tiff = Buffer.alloc(8 + 2 + 3 * 12 + 4 + 8 + 6);
  tiff.write("MM\0*", 0, "latin1");
  tiff.writeUInt32BE(8, 4);
  tiff.writeUInt16BE(3, 8);
  const entry = (i: number, tag: number, type: number, count: number, value: number) => {
    const at = 10 + i * 12;
    tiff.writeUInt16BE(tag, at);
    tiff.writeUInt16BE(type, at + 2);
    tiff.writeUInt32BE(count, at + 4);
    if (type === 3) tiff.writeUInt16BE(value, at + 8);
    else tiff.writeUInt32BE(value, at + 8);
  };
  const makeAt = 10 + 36 + 4;
  entry(0, 0x010f, 2, 6, makeAt);
  entry(1, 0x0112, 3, 1, orientation);
  entry(2, 0x8825, 4, 1, makeAt + 8);
  tiff.write("Cam\0\0\0", makeAt, "latin1");
  const payload = Buffer.concat([Buffer.from("Exif\0\0", "latin1"), tiff]);
  const app1 = Buffer.concat([Buffer.from([0xff, 0xe1, (payload.length + 2) >> 8, (payload.length + 2) & 0xff]), payload]);
  // After SOI and the browser's APP0 (JFIF).
  const app0End = 4 + jpeg.readUInt16BE(4);
  return Buffer.concat([jpeg.subarray(0, app0End), app1, jpeg.subarray(app0End)]);
}

test("metadata: GPS and camera data removed by default, the photo stays upright; kept when asked", async ({ page }) => {
  await page.goto("/tools/image-compressor");
  await page.getByRole("button", { name: "Set quality" }).click();
  await saveAs(page, "JPG");
  const source = await photoWithExif(page, 6);
  expect(jpegExif(source)).toMatchObject({ orientation: 6, hasGps: true });
  await files(page).setInputFiles({ name: "IMG_0001.jpg", mimeType: "image/jpeg", buffer: source });

  const { data } = await downloadItem(page, "IMG_0001.jpg");
  expect(jpegExif(new Uint8Array(data))).toBeNull();
  await expect(page.getByTestId("metadata-note")).toHaveText("Removed: camera data (EXIF), GPS location.");
  // Orientation 6 = turned 90° clockwise: 200 × 300, the red (left) half now on top.
  const img = await decode(page, data, "image/jpeg", [[100, 30], [100, 270]]);
  expect([img.width, img.height]).toEqual([200, 300]);
  near(img.px[0], [235, 20, 30], 40);
  near(img.px[1], [20, 30, 235], 40);
  await expect(page.getByText("200×300")).toBeVisible();

  await page.getByRole("checkbox", { name: /Keep photo metadata/ }).check();
  const kept = await downloadItem(page, "IMG_0001.jpg");
  // The camera data is back, with the orientation reset (the pixels are already upright).
  expect(jpegExif(new Uint8Array(kept.data))).toMatchObject({ orientation: 1, hasGps: true });
  expect(kept.data.includes(Buffer.from("Cam"))).toBe(true);
  await expect(page.getByTestId("metadata-note")).toHaveText("Photo metadata kept.");
  const keptImg = await decode(page, kept.data, "image/jpeg");
  expect([keptImg.width, keptImg.height]).toEqual([200, 300]);
});

test("batch: ZIP with every image and unique names, total savings, before/after compare", async ({ page }) => {
  await page.goto("/tools/image-compressor");
  await page.getByRole("button", { name: "Set quality" }).click();
  await saveAs(page, "WebP");
  const r1 = noise(11);
  const r2 = noise(12);
  const a = png(320, 240, () => [r1(), r1(), r1(), 255]);
  const b = png(320, 240, (x) => [x % 256, r2(), 90, 255]);
  await files(page).setInputFiles([
    { name: "same.png", mimeType: "image/png", buffer: a },
    { name: "same.png", mimeType: "image/png", buffer: b },
  ]);
  const zipButton = page.getByRole("button", { name: "Download all (2) as ZIP" });
  await expect(zipButton).toBeEnabled({ timeout: 60_000 });
  await expect(page.getByRole("progressbar", { name: "Images compressed" })).toHaveAttribute("aria-valuenow", "2");

  const [download] = await Promise.all([page.waitForEvent("download"), zipButton.click()]);
  expect(download.suggestedFilename()).toBe("compressed-images.zip");
  const zip = unzipSync(new Uint8Array(await readFile((await download.path())!)));
  expect(Object.keys(zip).sort()).toEqual(["same-compressed (2).webp", "same-compressed.webp"]);
  for (const entry of Object.values(zip)) expect(Buffer.from(entry.subarray(8, 12)).toString("latin1")).toBe("WEBP");

  const after = Object.values(zip).reduce((n, e) => n + e.length, 0);
  const before = a.length + b.length;
  await expect(page.getByTestId("total-savings")).toContainText(`(saved ${Math.round((1 - after / before) * 100)}%)`);

  await page.getByRole("button", { name: "Compare before and after: same.png" }).first().click();
  const compare = page.getByTestId("compare");
  await expect(compare).toBeVisible();
  await expect(compare.getByRole("img", { name: "same.png, original" })).toBeVisible();
  const compressed = compare.getByRole("img", { name: "same.png, compressed" });
  await expect(compressed).toHaveCSS("clip-path", "inset(0px 0px 0px 50%)");
  const divider = compare.getByRole("slider", { name: /Divider/ });
  await divider.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(compressed).toHaveCSS("clip-path", "inset(0px 0px 0px 52%)");
  await compare.getByRole("button", { name: "Close comparison" }).click();
  await expect(compare).toHaveCount(0);
});

test("up to 50 images at a time, with progress", async ({ page }) => {
  await page.goto("/tools/image-compressor");
  await page.getByRole("button", { name: "Set quality" }).click();
  const r = noise(3);
  const many = Array.from({ length: 52 }, (_, i) => ({ name: `tile-${i + 1}.png`, mimeType: "image/png", buffer: png(40, 40, () => [r(), r(), r(), 255]) }));
  await files(page).setInputFiles(many);
  await expect(page.getByTestId("file-cap-message")).toHaveText("Up to 50 images at a time: added the first 50, 2 left out. Download these, clear the list, then add the rest.");
  await expect(page.getByRole("heading", { name: "Compressed Images (50)" })).toBeVisible();
  await expect(page.getByRole("progressbar", { name: "Images compressed" })).toHaveAttribute("aria-valuenow", "50", { timeout: 90_000 });
  await expect(page.getByText("50 of 50 done")).toBeVisible();
  await expect(page.getByRole("button", { name: "Download all (50) as ZIP" })).toBeEnabled();

  await files(page).setInputFiles(many.slice(50));
  await expect(page.getByTestId("file-cap-message")).toHaveText("Up to 50 images at a time: 2 left out. Download these, clear the list, then add the rest.");
  await page.getByRole("button", { name: "Remove tile-1.png" }).click();
  await expect(page.getByRole("heading", { name: "Compressed Images (49)" })).toBeVisible();
  await files(page).setInputFiles(many.slice(51));
  await expect(page.getByRole("heading", { name: "Compressed Images (50)" })).toBeVisible();
  await expect(page.getByTestId("file-cap-message")).toHaveCount(0);
});

test("the 100 KB page starts on its size and fits the file under it", async ({ page }) => {
  await page.goto("/tools/image-compressor/100kb");
  await expect(page.getByRole("button", { name: "≤ 100 KB" })).toHaveAttribute("aria-pressed", "true");
  const r = noise(21);
  const big = png(1000, 750, () => [r(), r(), r(), 255]);
  await files(page).setInputFiles({ name: "big.png", mimeType: "image/png", buffer: big });
  const { download, data } = await downloadItem(page, "big.png");
  expect(download.suggestedFilename()).toBe("big-compressed.jpg");
  expect(data.length).toBeLessThanOrEqual(100_000);
});
