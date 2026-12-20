import { test, expect, type BrowserContext, type Download, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { crc32, deflateSync } from "node:zlib";
import { unzipSync } from "fflate";
import { readBarcodes } from "zxing-wasm/reader";

/**
 * QR code generator, end to end on the local server (see playwright.config.ts).
 * Analytics requests are intercepted; tracked links stay in the server's memory.
 */

async function guard(context: BrowserContext) {
  await context.addInitScript(() => localStorage.setItem("hj_analytics", "denied"));
  await context.route(/^https:\/\/([a-z0-9-]+\.)*(google-analytics\.com|analytics\.google\.com|googletagmanager\.com)\//, (r) => r.fulfill({ status: 204, body: "" }));
  await context.route("**/api/collect**", (r) => r.fulfill({ status: 204, body: "" }));
  await context.route("**/_vercel/**", (r) => r.fulfill({ status: 204, body: "" }));
}

/** A small, busy PNG to use as a logo. */
function logoPng(): Buffer {
  const w = 48;
  const raw = Buffer.alloc((w * 4 + 1) * w);
  const colors = [
    [17, 17, 17, 255],
    [228, 10, 45, 255],
    [255, 255, 255, 255],
    [29, 78, 216, 255],
  ];
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) raw.set(colors[(Math.floor(x / 6) + Math.floor(y / 6)) % 4], y * (w * 4 + 1) + 1 + x * 4);
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(12 + data.length);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), 8 + data.length);
    return out;
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(w, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

const preview = (page: Page) => page.locator("section[aria-label='QR code preview']");
const scansOk = (page: Page) => expect(preview(page).getByText("Scans OK")).toBeVisible({ timeout: 20_000 });

async function open(page: Page, query = "") {
  await page.goto(`/tools/qr-code-generator${query}`);
  await page.getByRole("tab", { name: "Content" }).click();
}

async function saved(download: Download) {
  return { name: download.suggestedFilename(), data: await readFile((await download.path())!) };
}

test.describe.configure({ mode: "serial" });

test("style a code with a template, a logo, a circle backdrop and a frame, then download PNG, SVG and PDF", async ({ context, page }) => {
  await guard(context);
  await open(page);
  await page.locator("#qr-url").fill("https://example.com/spring-menu");
  await page.getByRole("radio", { name: /^Static/ }).click();

  await page.getByRole("tab", { name: "Style" }).click();
  await page.getByRole("radio", { name: "Template: bubbles" }).click();
  await expect(page.getByRole("radio", { name: "Dots: dots" })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("radio", { name: "Marker border: circle" })).toHaveAttribute("aria-checked", "true");

  await page.getByRole("tab", { name: "Center image" }).click();
  await page.locator("#qr-image-upload").setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: logoPng() });
  await expect(page.getByText("Error correction set to High so the code still scans with an image.")).toBeVisible();
  await page.getByRole("radio", { name: "Image background: circle" }).click();
  await expect(page.getByRole("radio", { name: "Image background: circle" })).toHaveAttribute("aria-checked", "true");

  await page.getByRole("tab", { name: "Style" }).click();
  await expect(page.getByRole("radio", { name: "Error correction: high (30%)" })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("radio", { name: "Error correction: low (7%)" })).toBeDisabled();

  await page.getByRole("tab", { name: "Frame" }).click();
  await page.getByRole("radio", { name: "Frame: ticket" }).click();
  await page.getByRole("button", { name: "Scan for menu" }).click();
  await expect(page.locator("#qr-frame-text")).toHaveValue("Scan for menu");

  await scansOk(page);
  await page.getByRole("tab", { name: "Download" }).click();
  await page.getByRole("radio", { name: "PNG size: 512 px" }).click();

  const [png] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "PNG (512 px)" }).click()]);
  const pngFile = await saved(png);
  expect(pngFile.name).toBe("qr-example-com-spring-menu.png");
  expect(pngFile.data.subarray(1, 4).toString()).toBe("PNG");
  expect(pngFile.data.readUInt32BE(16)).toBe(512);
  // The downloaded image itself scans.
  const [hit] = await readBarcodes(new Uint8Array(pngFile.data), { formats: ["QRCode"], tryInvert: false });
  expect(hit?.text).toBe("https://example.com/spring-menu");

  const [svg] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "SVG (vector)" }).click()]);
  const svgFile = await saved(svg);
  expect(svgFile.name).toBe("qr-example-com-spring-menu.svg");
  const svgText = svgFile.data.toString("utf8");
  expect(svgText).toContain("Scan for menu");
  expect(svgText).toContain("data:image/png;base64,");
  expect(svgText).not.toMatch(/<script|onload=/i);

  const [pdf] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "PDF (vector)" }).click()]);
  const pdfFile = await saved(pdf);
  expect(pdfFile.name).toBe("qr-example-com-spring-menu.pdf");
  expect(pdfFile.data.subarray(0, 5).toString()).toBe("%PDF-");
  expect(pdfFile.data.length).toBeGreaterThan(2000);
});

test("light grey on white is flagged and blocks downloads until the code is tested", async ({ context, page }) => {
  await guard(context);
  await open(page);
  await page.getByRole("radio", { name: /^Static/ }).click();
  await page.getByRole("tab", { name: "Colors" }).click();
  const hex = page.getByRole("textbox", { name: "Dots color", exact: true });
  await hex.fill("#eeeeee");
  await expect(preview(page).getByText("Won't scan – try more contrast, a smaller image or square markers")).toBeVisible({ timeout: 20_000 });
  await expect(preview(page).getByText(/Low contrast: 1\.\d:1/)).toBeVisible();

  const download = preview(page).getByRole("button", { name: "Download PNG" });
  await expect(download).toBeDisabled();
  await page.getByRole("tab", { name: "Download" }).click();
  await expect(page.getByRole("button", { name: /^PNG/ })).toBeDisabled();
  await expect(page.getByRole("button", { name: "PDF (vector)" })).toBeDisabled();

  await preview(page).getByLabel("I tested this code with my phone").check();
  await expect(download).toBeEnabled();
  // Any change asks again.
  await page.getByRole("tab", { name: "Colors" }).click();
  await hex.fill("#e0e0e0");
  await expect(download).toBeDisabled();

  // An invalid hex is explained, not applied.
  await hex.fill("#12345");
  await expect(page.getByText("Use #RGB or #RRGGBB")).toBeVisible();
});

test("tracked mode creates a short link, encodes it with src=qr and shows the stats link once", async ({ context, page }) => {
  await guard(context);
  await open(page);
  await expect(page.getByRole("radiogroup", { name: "Tracked or static" })).toHaveAccessibleDescription(
    "Tracked codes count scans but rely on heyjohnry.com. For business cards, signs or anything printed to last years, choose Static.",
  );
  await page.locator("#qr-url").fill("https://example.com/tracked-poster");
  await expect(preview(page).getByRole("button", { name: "Download PNG" })).toHaveCount(0);
  // Clicked straight after typing: the link must be made for what was just typed.
  const [request] = await Promise.all([page.waitForRequest("**/api/shorten"), preview(page).getByRole("button", { name: "Create tracked link" }).click()]);
  expect(request.postDataJSON()).toEqual({ url: "https://example.com/tracked-poster" });
  await expect(page.getByText("Tracked link ready:")).toBeVisible();
  await expect(page.getByRole("link", { name: "Your private stats page" })).toHaveAttribute("href", /\/s\/[a-z0-9]+\/stats\?key=/);
  await expect(preview(page).getByRole("img")).toHaveAttribute("alt", /heyjohnry\.com\/s\/[a-z0-9]+\?src=qr/);
  await scansOk(page);
  await expect(preview(page).getByRole("button", { name: "Download PNG" })).toBeEnabled();
  // Changing the link needs a new tracked link.
  await page.locator("#qr-url").fill("https://example.com/other-poster");
  await expect(preview(page).getByRole("button", { name: "Create tracked link" })).toBeVisible();
});

test("pickers and tabs work with the keyboard", async ({ context, page }) => {
  await guard(context);
  await open(page);
  const styleTab = page.getByRole("tab", { name: "Style" });
  await page.getByRole("tab", { name: "Content" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(styleTab).toHaveAttribute("aria-selected", "true");
  await expect(styleTab).toBeFocused();
  const square = page.getByRole("radio", { name: "Dots: square" });
  await square.focus();
  await page.keyboard.press("ArrowRight");
  const rounded = page.getByRole("radio", { name: "Dots: rounded" });
  await expect(rounded).toHaveAttribute("aria-checked", "true");
  await expect(rounded).toBeFocused();
  await page.keyboard.press("End");
  await expect(page.getByRole("radio", { name: "Dots: extra rounded" })).toHaveAttribute("aria-checked", "true");
});

test("Save my style keeps the look but never the content", async ({ context, page }) => {
  await guard(context);
  await open(page);
  await page.getByRole("radio", { name: "Content type: wi-fi" }).click();
  await page.locator("#qr-wifi-ssid").fill("Studio Guest");
  await page.locator("#qr-wifi-password").fill("SuperSecret-123");
  await page.getByRole("tab", { name: "Style" }).click();
  await page.getByRole("radio", { name: "Template: night" }).click();
  await page.getByRole("tab", { name: "Download" }).click();
  await page.getByRole("button", { name: "Save my style" }).click();
  const stored = await page.evaluate(() => localStorage.getItem("hj_qr_style_v1"));
  expect(stored).toContain('"dots":"classy"');
  expect(stored).not.toContain("SuperSecret-123");
  expect(stored).not.toContain("Studio Guest");

  await page.reload();
  await page.getByRole("tab", { name: "Download" }).click();
  await page.getByRole("button", { name: "Restore my saved style" }).click();
  await page.getByRole("tab", { name: "Style" }).click();
  await expect(page.getByRole("radio", { name: "Dots: classy", exact: true })).toHaveAttribute("aria-checked", "true");
  await page.getByRole("tab", { name: "Content" }).click();
  await expect(page.getByRole("radio", { name: "Content type: url" })).toHaveAttribute("aria-checked", "true");
});

test("a CSV of links becomes a ZIP of codes with a list", async ({ context, page }) => {
  await guard(context);
  await open(page);
  await page.getByRole("radio", { name: /^Static/ }).click();
  await scansOk(page);
  await page.getByRole("tab", { name: "Download" }).click();
  const csv = "name,url\nMenu,example.com/menu\nShop,https://example.com/shop\nBad row,javascript:alert(1)\n";
  await page.locator("input[type=file][accept*=csv]").setInputFiles({ name: "links.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await expect(page.getByText("2 codes ready, 1 row skipped.")).toBeVisible();
  await page.getByRole("radio", { name: "Files in the ZIP: svg (vector)" }).click();
  const [zip] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Make 2 codes (ZIP)" }).click()]);
  const file = await saved(zip);
  expect(file.name).toBe("qr-codes-2.zip");
  const entries = unzipSync(new Uint8Array(file.data));
  expect(Object.keys(entries).sort()).toEqual(["codes.csv", "qr-menu.svg", "qr-shop.svg"]);
  const list = new TextDecoder().decode(entries["codes.csv"]);
  expect(list).toContain("Menu,https://example.com/menu,https://example.com/menu");
});
