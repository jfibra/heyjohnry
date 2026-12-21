import { test, expect, type BrowserContext, type Page } from "@playwright/test";

/**
 * Part B batch 2, first PR, end to end: Base64 encode/decode, URL
 * encode/decode and the JWT decoder. All three run in the browser, so these
 * tests also check that nothing typed is sent anywhere.
 */

test.describe.configure({ mode: "serial" });

const PAGES = [
  { path: "/tools/base64-encode-decode", title: "Base64 Decode and Encode: Text, Files and Images", h1: "Base64 Encode and Decode" },
  { path: "/tools/url-encode-decode", title: "URL Encode and Decode: Percent-Encoding Converter", h1: "URL Encode and Decode" },
  { path: "/tools/jwt-decoder", title: "JWT Decoder: Read Token Header, Payload and Expiry", h1: "JWT Decoder" },
];

// A 1×1 PNG.
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
// The example from RFC 7519 section 3.1; it expired in March 2011.
const RFC_TOKEN =
  "eyJ0eXAiOiJKV1QiLA0KICJhbGciOiJIUzI1NiJ9.eyJpc3MiOiJqb2UiLA0KICJleHAiOjEzMDA4MTkzODAsDQogImh0dHA6Ly9leGFtcGxlLmNvbS9pc19yb290Ijp0cnVlfQ.dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";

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

/** Every request body and URL the page sends after this call. */
function recordRequests(page: Page) {
  const seen: string[] = [];
  page.on("request", (r) => seen.push(`${r.url()} ${r.postData() ?? ""}`));
  return seen;
}

test("each page has its title, H1, structured data, guide, related tools and the developer tools nav", async ({ page, context }) => {
  await guard(context);
  for (const p of PAGES) {
    await page.goto(p.path);
    await expect(page).toHaveTitle(p.title);
    await expect(page.locator("h1")).toHaveText(p.h1);
    const types = await page.locator('script[type="application/ld+json"]').evaluateAll((els) => els.flatMap((el) => [JSON.parse(el.textContent || "[]")].flat().map((d: { "@type": string }) => d["@type"])));
    expect(types).toEqual(expect.arrayContaining(["WebApplication", "BreadcrumbList", "FAQPage"]));
    await expect(page.getByRole("heading", { name: "Frequently asked questions" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Related free tools" }).getByRole("link")).toHaveCount(3);
    const nav = page.getByRole("navigation", { name: "Developer tools" });
    await expect(nav.getByRole("link", { name: "JSON formatter" })).toBeVisible();
    // Every other developer tool (see DEV_PAGES).
    await expect(nav.getByRole("link")).toHaveCount(6);
  }
  await page.goto("/tools/json-formatter");
  await expect(page.getByRole("navigation", { name: "Developer tools" }).getByRole("link", { name: "JWT decoder" })).toBeVisible();
});

test("Base64: encode text, URL-safe, swap, decode errors, decode an image, encode a file", async ({ page, context }) => {
  await guard(context);
  const sent = recordRequests(page);
  await page.goto("/tools/base64-encode-decode");
  const output = page.getByTestId("b64-output");

  await page.fill("#b64-input", "Kumusta, Cebu! ☕ ??>");
  await expect(output).toHaveValue("S3VtdXN0YSwgQ2VidSEg4piVID8/Pg==");
  await page.getByRole("checkbox", { name: /URL-safe Base64/ }).check();
  await expect(output).toHaveValue("S3VtdXN0YSwgQ2VidSEg4piVID8_Pg");
  await expect(page.getByTestId("b64-sizes")).toHaveText("22 bytes in, 30 characters of Base64 out.");

  await page.getByRole("button", { name: "Decode this" }).click();
  await expect(page.getByRole("button", { name: "Decode Base64" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#b64-input")).toHaveValue("S3VtdXN0YSwgQ2VidSEg4piVID8_Pg");
  await expect(output).toHaveValue("Kumusta, Cebu! ☕ ??>");
  await expect(page.getByText("Read as URL-safe Base64.")).toBeVisible();

  await page.fill("#b64-input", "S3V!dA==");
  await expect(page.getByTestId("b64-error")).toContainText('"!" at character 4');

  await page.fill("#b64-input", `data:image/png;base64,${PNG}`);
  const binary = page.getByTestId("b64-binary");
  await expect(binary).toContainText("This decodes to a PNG image (70 bytes).");
  await expect(binary.getByRole("img", { name: "Preview of the decoded image" })).toBeVisible();
  await expect(binary).toContainText("First bytes: 89 50 4E 47 0D 0A 1A 0A");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download file" }).click()]);
  expect(download.suggestedFilename()).toBe("decoded.png");

  await page.getByRole("button", { name: "Encode to Base64" }).click();
  await page.locator("#b64-file-input").setInputFiles({ name: "dot.png", mimeType: "image/png", buffer: Buffer.from(PNG, "base64") });
  await expect(page.getByTestId("b64-file")).toContainText("dot.png");
  // URL-safe is still ticked from before.
  await expect(output).toHaveValue(Buffer.from(PNG, "base64").toString("base64url"));
  await page.getByRole("checkbox", { name: /As a data URI/ }).check();
  await expect(output).toHaveValue(`data:image/png;base64,${PNG}`);
  await page.getByRole("button", { name: "Remove file" }).click();
  await expect(page.locator("#b64-input")).toBeVisible();

  expect(await toolEvents(page)).toEqual([
    { tool_name: "base64-encode-decode", tool_option: "encode" },
    { tool_name: "base64-encode-decode", tool_option: "decode-file" },
  ]);
  expect(sent.filter((s) => s.includes("S3VtdXN0") || s.includes("Kumusta"))).toEqual([]);
});

test("URL: encode a value or a whole URL, decode, double encoding, errors and the breakdown", async ({ page, context }) => {
  await guard(context);
  const sent = recordRequests(page);
  await page.goto("/tools/url-encode-decode");
  const output = page.getByTestId("url-output");

  await page.fill("#url-input", "café & tea = 100%");
  await expect(output).toHaveValue("caf%C3%A9%20%26%20tea%20%3D%20100%25");
  await page.getByRole("checkbox", { name: /Spaces as \+/ }).check();
  await expect(output).toHaveValue("caf%C3%A9+%26+tea+%3D+100%25");

  await page.fill("#url-input", "https://heyjohnry.com/tools/utm builder?utm_campaign=café sale&utm_source=fb");
  await page.getByRole("radio", { name: /A whole URL/ }).check();
  await page.getByRole("checkbox", { name: /Spaces as \+/ }).uncheck();
  await expect(output).toHaveValue("https://heyjohnry.com/tools/utm%20builder?utm_campaign=caf%C3%A9%20sale&utm_source=fb");
  const params = page.getByTestId("url-params");
  await expect(params.locator("tbody tr")).toHaveCount(2);
  await expect(params.locator("tbody tr").first()).toHaveText(/utm_campaign\s*café sale/);

  await page.getByRole("button", { name: "Decode", exact: true }).click();
  await page.fill("#url-input", "a%2520b+c");
  await expect(output).toHaveValue("a%20b c");
  await expect(page.getByTestId("url-twice")).toBeVisible();
  await page.getByRole("button", { name: "Decode again" }).click();
  await expect(output).toHaveValue("a b c");
  await expect(page.getByTestId("url-twice")).toHaveCount(0);

  await page.getByRole("checkbox", { name: /Read \+ as a space/ }).uncheck();
  await page.fill("#url-input", "%2B63+917");
  await expect(output).toHaveValue("+63+917");

  await page.fill("#url-input", "100% sure");
  await expect(page.getByTestId("url-error")).toContainText("The % at character 4");
  await expect(output).toHaveValue("");

  expect(await toolEvents(page)).toEqual([{ tool_name: "url-encode-decode", tool_option: "encode-component" }]);
  expect(sent.filter((s) => s.includes("caf%C3%A9") || s.includes("a%2520b"))).toEqual([]);
});

test("JWT: example, an expired token, an unsigned one and errors; nothing is sent", async ({ page, context }) => {
  await guard(context);
  const sent = recordRequests(page);
  await page.goto("/tools/jwt-decoder");

  await page.getByRole("button", { name: "Try an example" }).click();
  await expect(page.getByTestId("jwt-status")).toHaveAttribute("data-state", "valid");
  await expect(page.getByTestId("jwt-status")).toHaveText(/^Not expired: expires in (1 hour|60 minutes)\.$/);
  await expect(page.getByTestId("jwt-header")).toContainText('"alg": "HS256"');
  await expect(page.getByTestId("jwt-payload")).toContainText('"name": "Juan dela Cruz"');
  await expect(page.getByTestId("jwt-alg")).toContainText("HMAC with SHA-256");
  const claims = page.getByTestId("jwt-claims");
  await expect(claims.locator("tbody tr")).toHaveCount(3);
  await expect(claims.locator('tr[data-claim="exp"]')).toContainText(/in (1 hour|60 minutes)/);
  await expect(page.getByTestId("jwt-parts").locator("span")).toHaveCount(5);

  await page.fill("#jwt-input", `Bearer ${RFC_TOKEN}`);
  await expect(page.getByTestId("jwt-status")).toHaveAttribute("data-state", "expired");
  await expect(page.getByTestId("jwt-status")).toHaveText(/^Expired 1[56] years ago\.$/);
  await expect(page.getByTestId("jwt-payload")).toContainText('"iss": "joe"');
  await expect(claims.locator("tbody tr")).toHaveCount(2);

  await page.fill("#jwt-input", "eyJhbGciOiJub25lIn0.eyJzdWIiOiIxIn0.");
  await expect(page.getByTestId("jwt-none")).toBeVisible();
  await expect(page.getByTestId("jwt-status")).toHaveAttribute("data-state", "no-expiry");

  await page.fill("#jwt-input", "abc.def");
  await expect(page.getByTestId("jwt-error")).toContainText("This has 2.");
  await expect(page.getByTestId("jwt-header")).toHaveCount(0);

  expect(await toolEvents(page)).toEqual([{ tool_name: "jwt-decoder", tool_option: "HS256" }]);
  expect(sent.filter((s) => s.includes("eyJ"))).toEqual([]);
});
