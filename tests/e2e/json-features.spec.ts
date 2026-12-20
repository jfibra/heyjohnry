import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

/**
 * JSON formatter features (Phase 4): Tree view, YAML and CSV both ways,
 * JSON Schema, files up to 10 MB in a Web Worker, drag and drop. All of it
 * runs in the browser; analytics requests are intercepted.
 */

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => localStorage.setItem("hj_analytics", "denied"));
  await context.route(/^https:\/\/([a-z0-9-]+\.)*(google-analytics\.com|analytics\.google\.com|googletagmanager\.com)\//, (r) => r.fulfill({ status: 204, body: "" }));
  await context.route("**/api/collect**", (r) => r.fulfill({ status: 204, body: "" }));
  await context.route("**/_vercel/**", (r) => r.fulfill({ status: 204, body: "" }));
});

/** Console errors, CSP violations included. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" && !/_vercel\/insights/.test(m.text())) errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

const output = (page: Page, label = "Formatted output") => page.getByLabel(label, { exact: true });

test("a 9 MB file is formatted in a Web Worker, exactly, and an 11 MB file is refused", async ({ page }) => {
  const errors = watchErrors(page);
  const workers: string[] = [];
  page.on("worker", (w) => workers.push(w.url()));
  await page.goto("/tools/json-formatter");

  const rows = Array.from({ length: 52_000 }, (_, i) => `{"id":${i},"ref":12345678901234567${String(i).padStart(3, "0").slice(-3)},"name":"row ${i}","tags":["a","b"],"price":1.50,"note":"${"x".repeat(80)}"}`);
  const big = `[${rows.join(",")}]`;
  expect(big.length).toBeGreaterThan(9_000_000);
  await page.getByTestId("json-file-input").setInputFiles({ name: "big.json", mimeType: "application/json", buffer: Buffer.from(big) });

  await expect(page.getByTestId("json-file-message")).toContainText("Opened big.json (8.");
  await expect(page.getByText("Valid JSON", { exact: true })).toBeVisible({ timeout: 30_000 });
  expect(workers.some((u) => u.includes("turbopack-worker")), `workers: ${workers.join(", ")}`).toBe(true);
  // The big input isn't laid out in the textarea, and the output box shows a preview.
  await expect(page.getByTestId("json-large-input")).toContainText("big.json (8.");
  await expect(page.getByTestId("json-output-truncated")).toContainText("Showing the first 195 KB of 1");
  await expect(page.getByTestId("lossy-notice")).toBeVisible();

  // Export has all of it, numbers exact.
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export .json" }).click();
  const text = await readFile(await (await download).path(), "utf8");
  expect(text.length).toBeGreaterThan(9_000_000);
  expect(text.startsWith('[\n  {\n    "id": 0,\n    "ref": 12345678901234567000,')).toBe(true);
  expect(text).toContain('"ref": 12345678901234567999');
  expect(text).toContain('"price": 1.50');
  expect(text.endsWith('    "note": "' + "x".repeat(80) + '"\n  }\n]')).toBe(true);

  // The tree pages through the worker; search covers all 52,000 rows.
  await page.getByRole("tab", { name: "Tree" }).click();
  await expect(page.getByTestId("json-tree")).toContainText("[52,000 items]");
  // 52,000 rows come in groups of 10,000, then 100: nothing draws more than 100 rows.
  await expect(page.getByRole("button", { name: "Expand [50,000 … 51,999]" })).toBeVisible();
  expect(await page.getByTestId("json-tree").getByRole("listitem").count()).toBeLessThan(20);
  await page.getByLabel("Search keys and values").fill("row 51999");
  await expect(page.getByTestId("tree-path")).toHaveText("$[51999].name", { timeout: 15_000 });
  await expect(page.getByTestId("json-tree").getByRole("button", { name: '"name": "row 51999"' })).toBeInViewport();

  // "Edit anyway" puts it in the textarea.
  await page.getByRole("button", { name: "Edit anyway" }).click();
  await expect(page.getByLabel("Input JSON")).toBeVisible();

  await page.getByTestId("json-file-input").setInputFiles({ name: "huge.json", mimeType: "application/json", buffer: Buffer.alloc(11 * 1024 * 1024, 0x20) });
  await expect(page.getByTestId("json-file-message")).toContainText("huge.json is 11.0 MB. The formatter takes files up to 10 MB.");
  expect(errors, errors.join("\n")).toEqual([]);
});

test("Tree view opens, searches and copies a JSONPath", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/tools/json-formatter");
  await page.getByRole("tab", { name: "Tree" }).click();
  const tree = page.getByTestId("json-tree");
  await expect(tree).toContainText('"order": 10234');
  // The root and its first level are open; deeper levels wait for a click or a search.
  await expect(tree).toContainText('"items": [2 items]0: {3 keys}1: {3 keys}');
  await expect(tree).not.toContainText('"price"');

  await page.getByLabel("Search keys and values").fill("tee");
  await expect(page.getByTestId("tree-match-count")).toHaveText("1 of 1");
  await expect(page.getByTestId("tree-path")).toHaveText("$.items[1].sku");
  await expect(tree).toContainText('"price": 19.00');
  await page.getByRole("button", { name: "Copy JSONPath" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("$.items[1].sku");

  // Keys with spaces use bracket notation; long lists show 100 at a time.
  const list = JSON.stringify({ "first name": "Ana", list: Array.from({ length: 250 }, (_, i) => i) });
  await page.getByRole("tab", { name: "JSON" }).click();
  await page.getByLabel("Input JSON").fill(list);
  await page.getByRole("tab", { name: "Tree" }).click();
  await tree.getByRole("button", { name: '"first name": "Ana"' }).click();
  await expect(page.getByTestId("tree-path")).toHaveText("$['first name']");
  // Only two keys at the top, so "list" starts open.
  await expect(tree.getByRole("button", { name: "Collapse list" })).toHaveAttribute("aria-expanded", "true");
  await expect(tree.getByRole("button", { name: "Expand [200 … 249]" })).toBeVisible();
  await expect(tree.getByRole("button", { name: "Expand [0 … 99]" })).toHaveAttribute("aria-expanded", "false");
  await page.getByLabel("Search keys and values").fill("249");
  await expect(page.getByTestId("tree-path")).toHaveText("$.list[249]");
  await expect(tree.getByRole("button", { name: "249: 249" })).toBeInViewport();
  await tree.getByRole("button", { name: "Collapse list" }).click();
  await expect(tree.getByRole("button", { name: "Expand list" })).toHaveAttribute("aria-expanded", "false");
});

test("YAML both ways keeps numbers exact and reports YAML errors by line", async ({ page }) => {
  await page.goto("/tools/json-formatter");
  await page.getByRole("tab", { name: "YAML" }).click();
  await expect(output(page, "YAML output")).toHaveValue(/^order: 10234\ncustomer:\n {2}name: Juan Dela Cruz\n/);
  await expect(output(page, "YAML output")).toHaveValue(/ {4}price: 7\.50\n/);

  // The untouched sample switches to YAML; reading it gives the same data.
  await page.getByRole("group", { name: "Input format" }).getByRole("button", { name: "YAML" }).click();
  await expect(page.getByLabel("Input YAML")).toHaveValue(/^order: 10234/);
  await page.getByRole("button", { name: "Minify (1 Line)" }).click();
  await expect(output(page)).toHaveValue('{"order":10234,"customer":{"name":"Juan Dela Cruz","city":"Cebu"},"items":[{"sku":"MUG-01","qty":2,"price":7.50},{"sku":"TEE-02","qty":1,"price":19.00}],"paid":true}');
  await expect(page.getByText("Valid YAML", { exact: true })).toBeVisible();

  await page.getByLabel("Input YAML").fill("base: &b\n  id: 12345678901234567890\ncopy: *b\nflag: yes\n");
  await page.getByRole("button", { name: "Minify (1 Line)" }).click();
  await expect(output(page)).toHaveValue('{"base":{"id":12345678901234567890},"copy":{"id":12345678901234567890},"flag":"yes"}');
  await expect(page.getByTestId("json-notes")).toContainText("Expanded 1 alias");

  await page.getByLabel("Input YAML").fill("name: test\n\tbad: tab\n");
  await page.getByRole("button", { name: "Beautify (2 Spaces)" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Line" })).toContainText("Line 2, column 1: Tabs are not allowed as indentation");
});

test("CSV both ways: the order's items become rows, formulas are guarded, and the download opens in Excel", async ({ page }) => {
  await page.goto("/tools/json-formatter");
  await page.getByRole("tab", { name: "CSV" }).click();
  await expect(output(page, "CSV output")).toHaveValue("sku,qty,price\nMUG-01,2,7.50\nTEE-02,1,19.00\n");
  await expect(page.getByTestId("json-notes")).toContainText('Used the "items" list (2 rows)');

  await page.getByLabel("Input JSON").fill('[{"name":"Ann","formula":"=HYPERLINK(\\"x\\")","n":-5,"address":{"city":"Cebu"}}]');
  await page.getByRole("tab", { name: "CSV" }).click();
  await expect(output(page, "CSV output")).toHaveValue('name,formula,n,address.city\nAnn,"\'=HYPERLINK(""x"")",-5,Cebu\n');
  await page.getByLabel(/Protect against spreadsheet formulas/).uncheck();
  await expect(output(page, "CSV output")).toHaveValue('name,formula,n,address.city\nAnn,"=HYPERLINK(""x"")",-5,Cebu\n');

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export .csv" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^heyjohnry-data-\d+\.csv$/);
  const bytes = await readFile(await file.path());
  expect(Array.from(bytes.subarray(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
  expect(bytes.subarray(3).toString("utf8")).toBe('name,formula,n,address.city\r\nAnn,"=HYPERLINK(""x"")",-5,Cebu\r\n');

  // CSV in: semicolons, types and dotted headers.
  await page.getByRole("group", { name: "Input format" }).getByRole("button", { name: "CSV" }).click();
  await page.getByLabel("Input CSV").fill("id;name;address.city;active\n12345678901234567890;Ana;Cebu;true\n");
  await page.getByRole("button", { name: "Minify (1 Line)" }).click();
  await expect(output(page)).toHaveValue('[{"id":12345678901234567890,"name":"Ana","address":{"city":"Cebu"},"active":true}]');
  await page.getByLabel(/Read numbers, true\/false/).uncheck();
  await expect(output(page)).toHaveValue('[{"id":"12345678901234567890","name":"Ana","address.city":"Cebu","active":"true"}]');
});

test("Schema tab checks the data against a JSON Schema in the browser", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/tools/json-formatter");
  await page.getByRole("tab", { name: "Schema" }).click();
  await page.getByRole("button", { name: "Use an example schema" }).click();
  await page.getByRole("button", { name: "Check against schema" }).click();
  const result = page.getByTestId("schema-result");
  await expect(result).toHaveText("Matches the schema (Draft 2020-12).");

  await page.getByLabel("Input JSON").fill('{"order":"x","customer":{},"items":[{"sku":"mug","qty":0,"price":7.5}],"paid":true,"id":12345678901234567890}');
  await page.getByRole("button", { name: "Check against schema" }).click();
  await expect(result).toContainText("4 problems (Draft 2020-12)");
  await expect(result).toContainText("$.order");
  await expect(result).toContainText("$.customer");
  await expect(result).toContainText("$.items[0].sku");
  await expect(result).toContainText("$.items[0].qty");
  await expect(result).toContainText("compares it rounded");

  await page.getByLabel("JSON Schema").fill('{"type": "object",}');
  await page.getByRole("button", { name: "Check against schema" }).click();
  await expect(result).toContainText("Schema problem, line 1, column 18: Trailing comma");
  expect(errors, errors.join("\n")).toEqual([]);
});

test("dropping a YAML file opens and converts it", async ({ page }) => {
  await page.goto("/tools/json-formatter");
  await page.locator("textarea[aria-label='Input JSON']").evaluate((el) => {
    const dt = new DataTransfer();
    dt.items.add(new File(["a: 1\nb: [x, y]\n"], "config.yml", { type: "" }));
    const pane = el.closest(".workshop-panel") as HTMLElement;
    pane.dispatchEvent(new DragEvent("dragover", { dataTransfer: dt, bubbles: true, cancelable: true }));
    pane.dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true }));
  });
  await expect(page.getByTestId("json-file-message")).toContainText("Opened config.yml (1 KB) as YAML.");
  await expect(page.getByLabel("Input YAML")).toHaveValue("a: 1\nb: [x, y]\n");
  await expect(output(page)).toHaveValue('{\n  "a": 1,\n  "b": [\n    "x",\n    "y"\n  ]\n}');
});
