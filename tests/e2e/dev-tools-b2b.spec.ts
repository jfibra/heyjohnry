import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

/**
 * Part B batch 2, second PR, end to end: regex tester, Unix timestamp
 * converter and UUID generator. All three run in the browser.
 */

test.describe.configure({ mode: "serial" });
// A fixed zone and locale, so "your time zone" is predictable.
test.use({ timezoneId: "Asia/Manila", locale: "en-US" });

const PAGES = [
  { path: "/tools/regex-tester", title: "Regex Tester: Test and Explain Regular Expressions", h1: "Regex Tester and Explainer" },
  { path: "/tools/unix-timestamp-converter", title: "Unix Timestamp Converter: Epoch to Date and Back", h1: "Unix Timestamp Converter" },
  { path: "/tools/uuid-generator", title: "UUID Generator: Version 4, 7 and 5 UUIDs in Bulk", h1: "UUID Generator" },
];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

async function guard(context: BrowserContext) {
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

function recordRequests(page: Page) {
  const seen: string[] = [];
  page.on("request", (r) => seen.push(`${r.url()} ${r.postData() ?? ""}`));
  return seen;
}

test("each page has its title, H1, structured data, guide, related tools and the developer tools nav", async ({ page, context }) => {
  await guard(context);
  for (const p of PAGES) {
    const res = await page.goto(p.path);
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle(p.title);
    await expect(page.locator("h1")).toHaveText(p.h1);
    const types = await page.locator('script[type="application/ld+json"]').evaluateAll((els) => els.flatMap((el) => [JSON.parse(el.textContent || "[]")].flat().map((d: { "@type": string }) => d["@type"])));
    expect(types).toEqual(expect.arrayContaining(["WebApplication", "BreadcrumbList", "FAQPage"]));
    await expect(page.getByRole("heading", { name: "Frequently asked questions" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Related free tools" }).getByRole("link")).toHaveCount(3);
    const nav = page.getByRole("navigation", { name: "Developer tools" });
    await expect(nav.getByRole("link")).toHaveCount(6);
    await expect(nav.getByRole("link", { name: "JSON formatter" })).toBeVisible();
  }
  await page.goto("/tools/jwt-decoder");
  const nav = page.getByRole("navigation", { name: "Developer tools" });
  for (const name of ["Regex tester", "Unix timestamp converter", "UUID generator"]) await expect(nav.getByRole("link", { name })).toBeVisible();
  await expect(page.getByRole("link", { name: "Unix timestamp converter" }).first()).toBeVisible();
});

test("regex tester: matches, groups, replacement, explanation, flags and examples", async ({ page, context }) => {
  await guard(context);
  const sent = recordRequests(page);
  await page.goto("/tools/regex-tester");
  const count = page.getByTestId("regex-count");
  const highlight = page.getByTestId("regex-highlight");

  // The date example is loaded to start with.
  await expect(count).toHaveText("2 matches");
  await expect(highlight.locator("mark")).toHaveText(["2026-12-21", "2027-01-05"]);
  const rows = page.getByTestId("regex-matches").locator("tbody tr");
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText("1 year: 2026");
  await expect(rows.first()).toContainText("4–14");
  const explain = page.getByTestId("regex-explain");
  await expect(explain).toContainText("Group 1, named “year”: captures what it matches");
  await expect(explain).toContainText("Any digit (0–9), exactly 4 times");
  expect(await toolEvents(page)).toEqual([]);

  // A find-and-replace with named groups.
  await page.getByRole("checkbox", { name: "Replace matches" }).check();
  await expect(page.getByTestId("regex-replaced")).toHaveText("Due 21/12/2026, moved from 2026-13-01 (no month 13) to 05/01/2027.");
  expect(await toolEvents(page)).toEqual([{ tool_name: "regex-tester", tool_option: "replace" }]);
  await page.getByRole("checkbox", { name: "Replace matches" }).uncheck();

  // Typing a pattern and toggling flags.
  await page.fill("#regex-pattern", "cebu");
  await page.fill("#regex-text", "Cebu, CEBU and cebu");
  await expect(count).toHaveText("1 match");
  await page.getByRole("button", { name: /^i\s*ignore case$/ }).click();
  await expect(page.getByTestId("regex-flags-suffix")).toHaveText("/gi");
  await expect(count).toHaveText("3 matches");
  await expect(page.getByTestId("regex-flag-notes")).toContainText("Upper and lower case letters match each other.");
  await expect(explain).toContainText("The text “cebu”, in upper or lower case");

  // A broken pattern shows the browser's reason, without the prefix.
  await page.fill("#regex-pattern", "(cebu");
  await expect(page.getByTestId("regex-error")).toBeVisible();
  await expect(page.getByTestId("regex-error")).not.toContainText("Invalid regular expression: /");
  await expect(page.locator("#regex-pattern")).toHaveAttribute("aria-invalid", "true");

  // A pasted /pattern/flags literal.
  await page.fill("#regex-pattern", "/c.bu/m");
  await page.getByRole("button", { name: "Remove the slashes" }).click();
  await expect(page.locator("#regex-pattern")).toHaveValue("c.bu");
  await expect(page.getByTestId("regex-flags-suffix")).toHaveText("/gim");

  // An example.
  await page.getByRole("button", { name: "PH mobile number" }).click();
  await expect(count).toHaveText("3 matches");
  await expect(highlight.locator("mark")).toHaveText(["09171234567", "+639981234567", "0917-123-4567"]);

  // Only one event, and nothing typed left the page.
  expect(await toolEvents(page)).toHaveLength(1);
  expect(sent.filter((s) => /CEBU|09171234567/.test(s))).toEqual([]);
});

test("regex tester: a pattern that backtracks for ever is stopped and the page keeps working", async ({ page, context }) => {
  await guard(context);
  await page.goto("/tools/regex-tester");
  await expect(page.getByTestId("regex-count")).toHaveText("2 matches");
  await page.fill("#regex-text", `${"a".repeat(40)}b`);
  await page.fill("#regex-pattern", "(a+)+$");
  await expect(page.getByTestId("regex-count")).toHaveText("Stopped", { timeout: 5000 });
  await expect(page.getByTestId("regex-run-error")).toContainText("Stopped after 1 second");
  // The worker was replaced: the next run works.
  await page.fill("#regex-pattern", "a+b");
  await expect(page.getByTestId("regex-count")).toHaveText("1 match");
  await expect(page.getByTestId("regex-highlight").locator("mark")).toHaveText(`${"a".repeat(40)}b`);
});

test("timestamp converter: timestamp to date in any zone, and a date back to a timestamp", async ({ page, context }) => {
  await guard(context);
  await page.goto("/tools/unix-timestamp-converter");
  await expect(page.getByTestId("ts-now")).toHaveText(/^\d{10}$/);

  await page.fill("#ts-input", "2147483647");
  const results = page.getByTestId("ts-results");
  await expect(page.getByTestId("ts-unit-note")).toHaveText("Read as seconds, from the number of digits.");
  await expect(results).toContainText("2038-01-19T03:14:07Z");
  await expect(results).toContainText("Your time zone (UTC+8)");
  await expect(results).toContainText("Tuesday, January 19, 2038 at 11:14:07 AM");
  await expect(results).toContainText("2038-01-19T11:14:07+08:00 · Asia/Manila");
  await expect(results).toContainText("Tue, 19 Jan 2038 03:14:07 GMT");
  await page.selectOption("#ts-zone", "America/New_York");
  await expect(page.getByTestId("ts-zone-result")).toContainText("2038-01-18T22:14:07-05:00");
  expect(await toolEvents(page)).toEqual([{ tool_name: "unix-timestamp-converter", tool_option: "to-date:seconds" }]);

  await page.fill("#ts-input", "1767225600123");
  await expect(page.getByTestId("ts-unit-note")).toHaveText("Read as milliseconds, from the number of digits.");
  await expect(results).toContainText("2026-01-01T00:00:00.123Z");
  await page.selectOption("#ts-unit", "s");
  await expect(page.getByTestId("ts-unit-note")).toHaveText("Read as seconds.");
  await page.fill("#ts-input", "not a time");
  await expect(page.getByTestId("ts-error")).toBeVisible();

  // Date to timestamp, in your zone (Manila), then UTC, then a skipped New York time.
  await page.fill("#ts-date", "2026-01-01");
  await page.fill("#ts-time", "08:00:00");
  const stamp = page.getByTestId("ts-stamp-results");
  await expect(stamp).toContainText("1767225600");
  await expect(stamp).toContainText("2026-01-01T08:00:00+08:00");
  await page.selectOption("#ts-date-zone", "UTC");
  await expect(stamp).toContainText("1767254400");
  await page.selectOption("#ts-date-zone", "America/New_York");
  await page.fill("#ts-date", "2026-03-08");
  await page.fill("#ts-time", "02:30:00");
  await expect(page.getByTestId("ts-zone-note")).toContainText("doesn't exist");
  await expect(stamp).toContainText("2026-03-08T03:30:00-04:00");
  expect(await toolEvents(page)).toHaveLength(1);
});

test("UUID generator: v4 and v7 in bulk, formats, v5, download and the checker", async ({ page, context }) => {
  await guard(context);
  await page.goto("/tools/uuid-generator");
  const output = page.getByTestId("uuid-output");
  await expect(output).toHaveValue(UUID_RE);
  expect((await output.inputValue())[14]).toBe("4");
  expect(await toolEvents(page)).toEqual([]);

  await page.fill("#uuid-count", "25");
  await page.getByRole("button", { name: "Generate" }).click();
  await expect(page.getByRole("heading", { name: "Your 25 UUIDs" })).toBeVisible();
  const v4 = (await output.inputValue()).split("\n");
  expect(v4).toHaveLength(25);
  expect(new Set(v4).size).toBe(25);
  for (const id of v4) expect(id).toMatch(UUID_RE);
  expect(await toolEvents(page)).toEqual([{ tool_name: "uuid-generator", tool_option: "v4" }]);

  await page.getByRole("button", { name: "Version 7 (time-ordered)" }).click();
  const v7 = (await output.inputValue()).split("\n");
  expect(v7).toHaveLength(25);
  expect([...v7].sort()).toEqual(v7);
  for (const id of v7) expect(id[14]).toBe("7");

  await page.getByRole("checkbox", { name: "Uppercase" }).check();
  await page.getByRole("checkbox", { name: /Braces/ }).check();
  expect((await output.inputValue()).split("\n")[0]).toMatch(/^\{[0-9A-F]{8}-[0-9A-F]{4}-7[0-9A-F]{3}-[89AB][0-9A-F]{3}-[0-9A-F]{12}\}$/);
  await page.getByRole("checkbox", { name: "Hyphens" }).uncheck();
  expect((await output.inputValue()).split("\n")[0]).toMatch(/^\{[0-9A-F]{32}\}$/);

  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download .txt" }).click()]);
  expect(download.suggestedFilename()).toBe("uuids.txt");
  const file = readFileSync((await download.path())!, "utf8").trim().split("\n");
  expect(file).toHaveLength(25);

  await page.getByRole("checkbox", { name: "Uppercase" }).uncheck();
  await page.getByRole("checkbox", { name: /Braces/ }).uncheck();
  await page.getByRole("checkbox", { name: "Hyphens" }).check();
  await page.getByRole("button", { name: "Version 5 (from a name)" }).click();
  await page.fill("#uuid-name", "python.org");
  await expect(output).toHaveValue("886313e1-3b8a-5372-9b90-0c9aee199e5d");
  await page.selectOption("#uuid-ns", "URL");
  await page.fill("#uuid-name", "https://heyjohnry.com/");
  await expect(output).toHaveValue("52048ef4-d56e-5d2c-b05a-9f61984cc46e");

  await page.fill("#uuid-check", "urn:uuid:017F22E2-79B0-7CC3-98C4-DC0C0C07398F");
  const checked = page.getByTestId("uuid-check-result");
  await expect(checked).toContainText("017f22e2-79b0-7cc3-98c4-dc0c0c07398f");
  await expect(checked).toContainText("Version 7: time-ordered.");
  await expect(checked).toContainText("2022-02-22T19:22:22Z");
  await expect(checked).toContainText("Wednesday, February 23, 2022 at 3:22:22 AM in your time zone");
  await page.fill("#uuid-check", "1234");
  await expect(page.getByTestId("uuid-check-error")).toContainText("it has 4 hex digits");
  expect(await toolEvents(page)).toHaveLength(1);
});
