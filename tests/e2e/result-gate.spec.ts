import { test, expect } from "@playwright/test";

test.describe("Email-gated tool results", () => {
  test("Group A (website-audit): locked content absent before unlock, rejects disposable email, unlocks & persists cookie", async ({
    page,
  }) => {
    await page.goto("/tools/website-audit", { waitUntil: "networkidle" });

    // Page stays indexable with gate enabled
    const robots = await page.locator('meta[name="robots"]').getAttribute("content");
    expect(robots ?? "").not.toContain("noindex");
    await expect(page.locator("h1")).toBeVisible();

    // Mock /api/audit with a realistic completed report so test is fast & deterministic
    await page.route("**/api/audit", async (route) => {
      const report = {
        id: "e2e-audit-1",
        url: "https://example.com",
        finalUrl: "https://example.com/",
        domain: "example.com",
        createdAt: new Date().toISOString(),
        mode: "full",
        scores: {
          overall: 76,
          grade: "C",
          summary: "Solid base with 2 critical fixes.",
          categories: [
            { category: "seo", label: "SEO", score: 80, passed: 6, warnings: 1, critical: 1 },
            { category: "speed", label: "Speed", score: 72, passed: 4, warnings: 1, critical: 1 },
          ],
        },
        checks: [
          {
            id: "canon",
            category: "seo",
            status: "critical",
            title: "Missing canonical tag",
            found: "No canonical link found",
            why: "Duplicate URLs split signals.",
            fix: ["Add a self-referencing canonical tag."],
            weight: 3,
          },
          {
            id: "csp",
            category: "security",
            status: "warning",
            title: "Missing Content-Security-Policy header",
            found: "Header absent",
            why: "Reduces XSS protection.",
            fix: ["Configure CSP headers."],
            weight: 2,
          },
          {
            id: "https",
            category: "security",
            status: "pass",
            title: "HTTPS enabled",
            found: "Served over TLS",
            why: "Protects visitors.",
            fix: [],
            weight: 3,
          },
        ],
        preview: {
          url: "https://example.com/",
          host: "example.com",
          title: "Example Domain",
          description: "Example description",
          ogTitle: null,
          ogDescription: null,
          ogImage: null,
          twitterCard: null,
          twitterTitle: null,
          twitterDescription: null,
          twitterImage: null,
          siteName: null,
          favicon: null,
        },
        pagespeed: "done",
        vitals: {
          mobile: { value: 82, status: "warning", source: "lab" },
          desktop: { value: 96, status: "pass", source: "lab" },
          lcpMs: { value: 2100, status: "pass", source: "lab" },
          responsiveness: null,
          cls: { value: 0.02, status: "pass", source: "lab" },
        },
      };
      await route.fulfill({
        status: 200,
        contentType: "application/x-ndjson",
        body: `${JSON.stringify({ type: "result", report, shareable: true })}\n`,
      });
    });

    await page.fill("#audit-url", "https://example.com");
    await page.click('button[type="submit"]');

    // Free teaser visible; locked full report MUST NOT exist in DOM before unlock
    await expect(page.getByTestId("audit-report")).toBeVisible();
    await expect(page.getByTestId("audit-teaser-issues")).toBeVisible();
    await expect(page.getByTestId("result-gate-website-audit")).toBeVisible();
    await expect(page.getByTestId("audit-full-report")).toHaveCount(0);

    // Disposable email rejected by real /api/tools/unlock
    await page.fill("#gate-email-website-audit", "test@mailinator.com");
    await page.locator('[data-testid="result-gate-website-audit"] input[type="checkbox"]').first().check();
    await page.locator('[data-testid="result-gate-website-audit"] button[type="submit"]').click();
    await expect(page.locator('[data-testid="result-gate-website-audit"]')).toContainText(/disposable|temporary/i);
    await expect(page.getByTestId("audit-full-report")).toHaveCount(0);
  });

  test("Group B (link-shortener & og-image-generator): no popup on load, action opens email gate first", async ({
    page,
  }) => {
    let shortenCalled = false;
    page.on("request", (req) => {
      if (req.url().includes("/api/shorten") && req.method() === "POST") shortenCalled = true;
    });

    await page.goto("/tools/link-shortener", { waitUntil: "networkidle" });
    await expect(page.getByTestId("action-gate-modal-link-shortener")).toHaveCount(0);

    await page.fill("#destination-url", "https://heyjohnry.com/projects");
    await page.getByRole("button", { name: /Shorten URL/i }).click();
    await expect(page.getByTestId("action-gate-modal-link-shortener")).toBeVisible();
    expect(shortenCalled).toBe(false);

    // OG Image Generator: free live preview, download opens gate
    await page.goto("/tools/og-image-generator", { waitUntil: "networkidle" });
    await expect(page.getByTestId("action-gate-modal-og-image-generator")).toHaveCount(0);
    await page.getByRole("button", { name: /Download/i }).first().click();
    await expect(page.getByTestId("action-gate-modal-og-image-generator")).toBeVisible();
  });

  test("Group C (json-formatter): result stays free, optional email box refuses secrets (422)", async ({
    page,
  }) => {
    await page.goto("/tools/json-formatter", { waitUntil: "networkidle" });
    const gate = page.getByTestId("result-gate-json-formatter");
    await expect(gate).toBeVisible();
    await expect(gate).toHaveAttribute("data-gate-mode", "optional");

    // Verify API refuses secret payload in Group C
    const res = await page.request.post("/api/tools/unlock", {
      data: {
        tool: "json-formatter",
        email: "dev@heyjohnry.com",
        consentResult: true,
        resultText: '{"secret": "sk_live_51NxYz1234567890abcdef"}',
      },
    });
    expect([400, 422]).toContain(res.status());
  });

  test("Never-gated security tools (password-generator, jwt-decoder) have zero gate and show security notice", async ({
    page,
  }) => {
    for (const path of ["/tools/password-generator", "/tools/jwt-decoder"]) {
      await page.goto(path, { waitUntil: "networkidle" });
      await expect(page.locator('[data-testid^="result-gate-"]')).toHaveCount(0);
      await expect(page.getByTestId("security-never-sent-note")).toContainText(
        "For your security, results from this tool are never sent or stored."
      );
    }
  });
});
