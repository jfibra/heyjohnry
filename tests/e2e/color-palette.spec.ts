import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

/**
 * Color palette generator (Phase 4, batch 6), end to end on the local
 * server: harmonies, shade scales, color vision preview, share links and
 * exports. Analytics requests are intercepted.
 */

async function guard(context: BrowserContext) {
  await context.addInitScript(() => localStorage.setItem("hj_analytics", "denied"));
  await context.route(/^https:\/\/([a-z0-9-]+\.)*(google-analytics\.com|analytics\.google\.com|googletagmanager\.com)\//, (r) => r.fulfill({ status: 204, body: "" }));
  await context.route("**/api/collect**", (r) => r.fulfill({ status: 204, body: "" }));
  await context.route("**/_vercel/**", (r) => r.fulfill({ status: 204, body: "" }));
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
}

test.beforeEach(async ({ context }) => guard(context));

const PAGE = "/tools/color-palette-generator";
const swatchHexes = (page: Page) => page.getByTestId("swatch").evaluateAll((els) => els.map((e) => e.getAttribute("data-hex")));
const clipboard = (page: Page) => page.evaluate(() => navigator.clipboard.readText());

test("harmonies build around the base color, and Generate builds around a locked color", async ({ page }) => {
  await page.goto(PAGE);
  await page.locator("#base-hex").fill("#E40A2D");
  await page.getByRole("button", { name: "Triadic", exact: true }).click();
  await expect(page.getByRole("button", { name: "Triadic", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => swatchHexes(page)).toEqual(["#E40A2D", "#2DE40A", "#0A2DE4", "#FA8A9C", "#7D0619"]);

  await page.getByRole("button", { name: "Analogous", exact: true }).click();
  await expect.poll(async () => (await swatchHexes(page))[2]).toBe("#E40A2D");

  // Lock the second swatch; Generate keeps it and builds the rest around it.
  const locked = (await swatchHexes(page))[1]!;
  await page.getByRole("button", { name: `Lock ${locked}` }).click();
  await page.getByRole("button", { name: /Generate New Palette/ }).click();
  await expect(page.locator("#base-hex")).toHaveValue(locked);
  const after = await swatchHexes(page);
  expect(after[1]).toBe(locked);
  expect(after.filter((h) => h === locked)).toHaveLength(1);

  // The space bar generates too, and the locked color still stays.
  await page.locator("body").click({ position: { x: 5, y: 5 } });
  await page.keyboard.press("Space");
  await expect.poll(async () => (await swatchHexes(page))[1]).toBe(locked);
});

test("shade scales: 11 steps per color with the color at its own step; click to copy", async ({ page }) => {
  await page.goto(PAGE);
  await expect(page.getByTestId("shade-row")).toHaveCount(5);
  for (const row of await page.getByTestId("shade-row").all()) await expect(row.getByRole("button")).toHaveCount(11);
  // The default palette's blue (#3B82F6) sits at 500.
  await expect(page.getByText("· #3B82F6 is 500")).toBeVisible();
  await page.getByRole("button", { name: "Copy blue-500, #3B82F6" }).click();
  expect(await clipboard(page)).toBe("#3B82F6");
});

test("color vision preview flags colors that look alike, without changing the real colors", async ({ page }) => {
  await page.goto(`${PAGE}?colors=e53935-43a047-1e88e5-ffffff-111111`);
  await expect.poll(() => swatchHexes(page)).toEqual(["#E53935", "#43A047", "#1E88E5", "#FFFFFF", "#111111"]);
  const red = page.locator('[data-testid="swatch"][data-hex="#E53935"]');
  const before = await red.evaluate((e) => getComputedStyle(e).backgroundColor);
  await page.locator("#vision").selectOption("deuteranopia");
  await expect(page.getByTestId("vision-warning")).toContainText("#E53935 and #43A047 look alike");
  await expect.poll(() => red.evaluate((e) => getComputedStyle(e).backgroundColor)).not.toBe(before);
  await expect(page.getByText(/^Seen as #/).first()).toBeVisible();

  // Tritanopia confuses blues and greens instead.
  await page.locator("#vision").selectOption("tritanopia");
  await expect(page.getByTestId("vision-warning")).toContainText("#43A047 and #1E88E5 look alike");
  await expect(page.getByTestId("vision-warning")).not.toContainText("#E53935 and #43A047");
  // Exports always use the real colors.
  await page.getByRole("button", { name: /^Export/ }).click();
  await page.getByRole("tab", { name: "CSS variables" }).click();
  await page.getByLabel("Include shades 50–950").uncheck();
  await expect(page.locator("#export-code")).toContainText("--color-red: #e53935;");
});

test("share links: open a shared palette, and the address follows changes", async ({ page }) => {
  await page.goto(PAGE);
  // Opening the page doesn't add anything to the address.
  await expect(page).toHaveURL(/\/tools\/color-palette-generator$/);

  await page.goto(`${PAGE}?colors=3b82f6-e40a2d-22c55e-f59e0b-8b5cf6&names=brand.accent.success.warning.info&harmony=complementary`);
  await expect.poll(() => swatchHexes(page)).toEqual(["#3B82F6", "#E40A2D", "#22C55E", "#F59E0B", "#8B5CF6"]);
  await expect(page.getByRole("textbox", { name: "Name for #3B82F6 in the exported code" })).toHaveValue("brand");
  await expect(page.getByRole("button", { name: "Complementary", exact: true })).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("textbox", { name: "Name for #E40A2D in the exported code" }).fill("Danger Zone");
  await expect(page).toHaveURL(/names=brand\.danger-zone\.success/);
  await page.getByRole("button", { name: "Copy share link" }).click();
  expect(await clipboard(page)).toBe(page.url());
  expect(new URL(page.url()).search).toBe("?colors=3b82f6-e40a2d-22c55e-f59e0b-8b5cf6&names=brand.danger-zone.success.warning.info&harmony=complementary");
});

test("exports: CSS, Tailwind v4 and v3, SCSS, JSON tokens and a PNG", async ({ page }) => {
  await page.goto(`${PAGE}?colors=3b82f6-e40a2d-22c55e-f59e0b-8b5cf6&names=brand.accent.success.warning.info`);
  await expect.poll(async () => (await swatchHexes(page))[0]).toBe("#3B82F6");
  await page.getByRole("button", { name: /^Export/ }).click();
  const code = page.locator("#export-code");

  await expect(page.getByRole("tab", { name: "Tailwind v4" })).toHaveAttribute("aria-selected", "true");
  await expect(code).toContainText("@theme {");
  await expect(code).toContainText("--color-brand-500: #3b82f6;");
  await expect(code).toContainText("--color-accent-600: #e40a2d;");

  await page.getByRole("tab", { name: "Tailwind v3" }).click();
  await expect(code).toContainText("module.exports = {");
  await expect(code).toContainText('DEFAULT: "#3b82f6"');

  await page.getByRole("tab", { name: "SCSS" }).click();
  await expect(code).toContainText("$brand-500: #3b82f6;");
  await expect(code).toContainText("$palette: (");

  await page.getByRole("tab", { name: "JSON tokens" }).click();
  const [json] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download palette.tokens.json" }).click()]);
  const tokens = JSON.parse(await readFile((await json.path())!, "utf8"));
  expect(tokens.color.brand["500"]).toEqual({ $type: "color", $value: "#3b82f6" });
  expect(Object.keys(tokens.color)).toEqual(["brand", "accent", "success", "warning", "info"]);

  await page.getByRole("button", { name: "Copy code" }).click();
  expect(JSON.parse(await clipboard(page))).toEqual(tokens);

  await page.getByRole("tab", { name: "CSS variables" }).click();
  await page.getByLabel("Include shades 50–950").uncheck();
  await expect(code).toHaveText(":root {\n  --color-brand: #3b82f6;\n  --color-accent: #e40a2d;\n  --color-success: #22c55e;\n  --color-warning: #f59e0b;\n  --color-info: #8b5cf6;\n}\n");

  const [png] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PNG" }).click()]);
  expect(png.suggestedFilename()).toBe("palette.png");
  const data = await readFile((await png.path())!);
  expect([...data.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  expect(data.readUInt32BE(16)).toBe(1500);
});
