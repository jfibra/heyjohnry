import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

/**
 * Phase 4 feature additions in the browser tools, end to end on the local
 * server (see playwright.config.ts). Analytics requests are intercepted.
 */

async function guard(context: BrowserContext) {
  await context.addInitScript(() => localStorage.setItem("hj_analytics", "denied"));
  await context.route(/^https:\/\/([a-z0-9-]+\.)*(google-analytics\.com|analytics\.google\.com|googletagmanager\.com)\//, (r) => r.fulfill({ status: 204, body: "" }));
  await context.route("**/api/collect**", (r) => r.fulfill({ status: 204, body: "" }));
  await context.route("**/_vercel/**", (r) => r.fulfill({ status: 204, body: "" }));
}

test.beforeEach(async ({ context }) => {
  await guard(context);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
});

// ---------------------------------------------------------------- UTM builder

async function fillUtm(page: Page, v: Partial<Record<"url" | "source" | "medium" | "campaign" | "term" | "content", string>>) {
  for (const [k, value] of Object.entries(v)) await page.locator(`#utm-${k}`).fill(value);
}

test("UTM builder lowercases values, warns about capitals and previews the GA4 channel", async ({ page }) => {
  await page.goto("/tools/utm-builder");
  await expect(page).toHaveTitle("UTM Builder for Google Analytics 4 (GA4): Free Campaign URL Builder");
  await fillUtm(page, { url: "https://example.com/", source: "Newsletter", medium: "Email", campaign: "Spring Sale", term: "", content: "" });
  const result = page.getByTestId("utm-result");
  await expect(result).toHaveText("https://example.com/?utm_source=newsletter&utm_medium=email&utm_campaign=spring_sale");
  await expect(page.getByTestId("utm-normalized")).toContainText("Spring Sale → spring_sale");
  await expect(page.locator("#utm-channel")).toContainText("Likely GA4 channel: Email");

  await page.getByLabel(/Lowercase, and replace spaces/).uncheck();
  await expect(result).toHaveText("https://example.com/?utm_source=Newsletter&utm_medium=Email&utm_campaign=Spring%20Sale");
  await expect(page.getByTestId("utm-mixed-case")).toContainText("Campaign Source, Campaign Medium and Campaign Name have capital letters");

  await page.getByLabel(/Lowercase, and replace spaces/).check();
  await fillUtm(page, { source: "facebook", medium: "paid_social" });
  await expect(page.locator("#utm-channel")).toContainText("Paid Social");
  await fillUtm(page, { source: "flyer", medium: "qr" });
  await expect(page.locator("#utm-channel")).toContainText("Unassigned");
  await expect(page.locator("#utm-medium")).toHaveAttribute("list", "utm-medium-suggestions");
});

test("UTM builder saves presets and history in this browser, and hands the link to the shortener and QR generator", async ({ page }) => {
  await page.goto("/tools/utm-builder");
  await fillUtm(page, { url: "https://example.com/offer", source: "partner", medium: "affiliate", campaign: "winter", term: "", content: "" });

  await page.getByRole("button", { name: "Save these values as a preset" }).click();
  await page.getByLabel("Preset name").fill("Partner deal");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: "Copy Full Campaign URL" }).click();
  const tagged = "https://example.com/offer?utm_source=partner&utm_medium=affiliate&utm_campaign=winter";
  await expect(page.getByTestId("utm-history")).toContainText(tagged);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(tagged);

  // Both survive a reload; the preset fills the fields again.
  await page.reload();
  await fillUtm(page, { source: "x", medium: "y", campaign: "z" });
  await page.getByRole("button", { name: "Use preset Partner deal" }).click();
  await expect(page.locator("#utm-medium")).toHaveValue("affiliate");
  await expect(page.getByTestId("utm-history")).toContainText(tagged);

  // "Use again" restores the untagged address and the values.
  await fillUtm(page, { url: "https://other.example/", source: "a", medium: "b", campaign: "c" });
  await page.getByRole("button", { name: "Use this link's values again" }).first().click();
  await expect(page.locator("#utm-url")).toHaveValue("https://example.com/offer");
  await expect(page.locator("#utm-campaign")).toHaveValue("winter");

  // Shorten and Make QR carry the tagged link.
  const shorten = page.getByRole("link", { name: "Shorten", exact: true });
  await expect(shorten).toHaveAttribute("href", `/tools/link-shortener?url=${encodeURIComponent(tagged)}`);
  await expect(page.getByRole("link", { name: "Make QR", exact: true })).toHaveAttribute("href", `/tools/qr-code-generator?url=${encodeURIComponent(tagged)}`);
  await shorten.click();
  await expect(page).toHaveURL(/\/tools\/link-shortener\?url=/);
  await expect(page.locator("#destination-url")).toHaveValue(tagged);

  await page.goto(`/tools/utm-builder`);
  await page.getByRole("button", { name: "Delete preset Partner deal" }).click();
  await expect(page.getByRole("button", { name: "Use preset Partner deal" })).toHaveCount(0);
  await page.getByTestId("utm-history").getByRole("button", { name: "Clear" }).click();
  await expect(page.getByTestId("utm-history")).toHaveCount(0);
  expect(await page.evaluate(() => [localStorage.getItem("hj_utm_presets"), localStorage.getItem("hj_utm_history")])).toEqual(["[]", "[]"]);
});

test("UTM builder bulk mode tags many links and downloads a CSV", async ({ page }) => {
  await page.goto("/tools/utm-builder");
  await page.getByRole("button", { name: "Many links (bulk)" }).click();
  await fillUtm(page, { source: "newsletter", medium: "email", campaign: "", term: "", content: "" });
  await page.locator("#utm-bulk").fill("https://example.com/a\nexample.com/b?x=1, Top Banner\nnot a link");
  await expect(page.locator("#utm-bulk-note")).toContainText("Campaign Name");
  await expect(page.getByRole("button", { name: "Download CSV" })).toBeDisabled();

  await fillUtm(page, { campaign: "June Issue" });
  const rows = page.getByTestId("utm-bulk-results").locator("li");
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toContainText("https://example.com/a?utm_source=newsletter&utm_medium=email&utm_campaign=june_issue");
  await expect(rows.nth(1)).toContainText("https://example.com/b?x=1&utm_source=newsletter&utm_medium=email&utm_campaign=june_issue&utm_content=top_banner");
  await expect(rows.nth(2)).toContainText("Enter a full web address");
  await expect(page.getByText("2 of 3 ready")).toBeVisible();

  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download CSV" }).click()]);
  expect(download.suggestedFilename()).toBe("utm-links-june_issue.csv");
  const csv = (await readFile((await download.path())!, "utf8")).trimEnd().split("\r\n");
  expect(csv[0]).toBe("original_url,tagged_url,utm_source,utm_medium,utm_campaign,utm_term,utm_content,error");
  expect(csv).toHaveLength(4);
  expect(csv[2]).toBe("example.com/b?x=1,https://example.com/b?x=1&utm_source=newsletter&utm_medium=email&utm_campaign=june_issue&utm_content=top_banner,newsletter,email,june_issue,,top_banner,");

  await page.getByRole("button", { name: "Copy all links" }).click();
  expect((await page.evaluate(() => navigator.clipboard.readText())).split("\n")).toHaveLength(2);
});

// ---------------------------------------------------------------- password generator

const output = (page: Page) => page.getByTestId("password-output");

test("password generator makes passphrases from the EFF list, PINs and lists of 10", async ({ page }) => {
  await page.goto("/tools/password-generator");
  await expect(output(page)).toHaveText(/^\S{18}$/);
  await expect(page.getByTestId("password-strength")).toContainText("Very Strong");

  await page.getByRole("button", { name: "Passphrase", exact: true }).click();
  await expect(output(page)).toHaveText(/^[a-z]+(-[a-z]+){4,9}$/);
  await expect(page.getByTestId("password-strength")).toContainText("64 bits of entropy");
  await page.locator("#passphrase-words").fill("7");
  await page.getByRole("button", { name: "Space", exact: true }).click();
  await page.getByLabel("Capitalize each word").check();
  await page.getByLabel("Add a number").check();
  await expect(output(page)).toHaveText(/^([A-Z][a-z-]*\d? ){6}[A-Z][a-z-]*\d?$/);
  expect((await output(page).textContent())!.match(/\d/g)).toHaveLength(1);
  await expect(page.getByTestId("password-strength")).toContainText(`${Math.floor(7 * Math.log2(7776) + Math.log2(70))} bits of entropy`);
  await expect(page.getByTestId("password-strength")).toContainText("Very Strong");

  await page.getByRole("button", { name: "PIN", exact: true }).click();
  await expect(output(page)).toHaveText(/^\d{6}$/);
  await page.locator("#pin-length").fill("4");
  await expect(output(page)).toHaveText(/^\d{4}$/);
  await expect(page.getByTestId("password-strength")).toContainText("Weak");
  await expect(page.getByTestId("password-strength")).toContainText("locks after a few wrong tries");

  await page.getByRole("button", { name: "Generate 10 PINs" }).click();
  const items = page.getByTestId("password-batch").locator("li");
  await expect(items).toHaveCount(10);
  for (const text of await items.allTextContents()) expect(text).toMatch(/^\d+\.\d{4}$/);
  await page.getByRole("button", { name: "Copy PIN 3" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^\d{4}$/);
});

test("password generator uses only the symbols you allow", async ({ page }) => {
  await page.goto("/tools/password-generator");
  for (const label of ["Uppercase (A-Z)", "Lowercase (a-z)", "Numbers (0-9)"]) await page.getByLabel(label).uncheck();
  await page.getByLabel("Symbols to use").fill("#*");
  await expect(output(page)).toHaveText(/^[#*]{18}$/);
  await page.getByLabel("Symbols to use").fill("#é a");
  await expect(page.locator("#password-symbols-help")).toContainText("Left out é a");
  await expect(output(page)).toHaveText(/^#{18}$/);
  await page.getByLabel("Symbols to use").fill("");
  await expect(page.locator("#password-symbols-help")).toContainText("Type at least one symbol");
});

test("the password checker runs in the browser and sends nothing", async ({ page }) => {
  await page.goto("/tools/password-generator");
  const secret = "Summer2024!";
  const requests: string[] = [];
  page.on("request", (r) => requests.push(`${r.method()} ${r.url()} ${r.postData() ?? ""}`));
  await page.getByLabel("Password to check").fill(secret);
  const result = page.getByTestId("password-check-result");
  await expect(result).toBeVisible({ timeout: 15_000 });
  await expect(result).toContainText(/Very weak|Weak|Fair/);
  await expect(result).toContainText("Fast offline attack");
  await page.getByLabel("Password to check").fill("correct-horse-battery-staple-orbit-lantern");
  await expect(result).toContainText(/Strong|Very strong/);
  // Nothing carried the password. Apart from analytics (intercepted above: a first
  // interaction flushes the pageview and loads the Google tag), the only requests are
  // same-origin GETs: the checker's script chunk and the page's icon.
  const origin = new URL(page.url()).origin;
  const analytics = /\/api\/collect|\/_vercel\/|googletagmanager\.com|google-analytics\.com|analytics\.google\.com/;
  expect(requests.some((r) => /zxcvbn|_next\/static/.test(r))).toBe(true);
  for (const r of requests) {
    expect(r).not.toContain(secret);
    expect(r).not.toContain(encodeURIComponent(secret));
    expect(r).not.toContain("correct-horse");
    if (!analytics.test(r)) expect(r.startsWith(`GET ${origin}/`)).toBe(true);
  }
  expect(await page.getByLabel("Password to check").getAttribute("spellcheck")).toBe("false");
});
