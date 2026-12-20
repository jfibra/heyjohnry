import { defineConfig } from "@playwright/test";

/**
 * End-to-end tests for the link shortener and the /s/ redirect pages.
 *
 *   npm run build && npm run test:e2e
 *
 * Starts `next start` on port 3456 with an invalid database key, so short
 * links, clicks and reports stay in the server's memory and nothing is
 * written to the real database. Analytics requests are intercepted in the
 * tests. Never point this at the live site: it creates links.
 */
const baseURL = (process.env.E2E_BASE_URL ?? "http://localhost:3456").replace(/\/$/, "");
if (/heyjohnry\.com/i.test(baseURL)) throw new Error("Refusing to run end-to-end tests against the live site.");

export default defineConfig({
  testDir: "tests/e2e",
  testMatch: "**/*.spec.ts",
  workers: 1,
  fullyParallel: false,
  retries: 0,
  reporter: [["list"]],
  timeout: 30_000,
  use: {
    baseURL,
    // The Google Chrome installed on this machine: no browser download.
    channel: "chrome",
    headless: true,
    // A normal desktop Chrome: headless Chrome's own user agent is (rightly) not counted as a click.
    userAgent:
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  },
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: "npx next start -p 3456",
        url: `${baseURL}/tools/link-shortener`,
        env: { SUPABASE_SECRET_KEY: "invalid-local-test-key" },
        reuseExistingServer: false,
        timeout: 60_000,
      },
});
