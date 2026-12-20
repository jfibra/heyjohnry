import { test, expect, type BrowserContext } from "@playwright/test";
import { writeFileSync } from "node:fs";
import type { Server } from "node:net";
import { header, headerBlock, parts, startSink, type Mail } from "./smtp-sink";

/**
 * The three inquiry forms, end to end: browser form → /api/contact →
 * nodemailer → SMTP. playwright.config.ts points the test server's SMTP
 * settings at the sink below (127.0.0.1:2526), so nothing is ever sent
 * through the real mail account, and its invalid database key means each
 * lead takes the "database unavailable" path: the notification is sent before
 * the reply, the visitor's confirmation right after it.
 * Visitor addresses use the reserved .test domain.
 */

const SINK_USER = "e2e-sink";
const SENDER = "sender@example.test";

test.skip(Boolean(process.env.E2E_BASE_URL), "Needs the local test server, whose SMTP settings point at the sink.");
test.describe.configure({ mode: "serial" });

async function guard(context: BrowserContext) {
  await context.addInitScript(() => {
    try {
      localStorage.setItem("hj_analytics", "denied");
    } catch {}
  });
  await context.route(/^https:\/\/([a-z0-9-]+\.)*(google-analytics\.com|analytics\.google\.com|googletagmanager\.com)\//, (r) => r.fulfill({ status: 204, body: "" }));
  await context.route("**/api/collect**", (r) => r.fulfill({ status: 204, body: "" }));
  await context.route("**/_vercel/**", (r) => r.fulfill({ status: 204, body: "" }));
}

const mails: Mail[] = [];
let sink: Server;

test.beforeAll(async () => {
  sink = await startSink(mails);
});
test.afterAll(async () => {
  await new Promise((resolve) => sink.close(resolve));
  // E2E_MAIL_DUMP=<file> keeps the captured messages, e.g. to compare two nodemailer versions.
  if (process.env.E2E_MAIL_DUMP) writeFileSync(process.env.E2E_MAIL_DUMP, JSON.stringify(mails, null, 1));
});

/** The lead notification and the visitor's confirmation for one submission. */
async function mailsFor(visitor: string) {
  await expect
    .poll(() => mails.filter((m) => m.raw.includes(visitor)).length, { timeout: 15_000, message: `two emails mention ${visitor}` })
    .toBe(2);
  const both = mails.filter((m) => m.raw.includes(visitor));
  const notification = both.find((m) => !m.envelopeTo.includes(visitor));
  const confirmation = both.find((m) => m.envelopeTo.includes(visitor));
  expect(notification, "lead notification").toBeTruthy();
  expect(confirmation, "visitor confirmation").toBeTruthy();
  return { notification: notification!, confirmation: confirmation! };
}

/** What every email must have: sink login, sender, a text and an HTML part, no injected headers. */
function checkCommon(mail: Mail, token: string | null) {
  expect(mail.authUser, "signed in with the test account, not the real one").toBe(SINK_USER);
  expect(mail.envelopeFrom).toBe(SENDER);
  expect(header(mail.raw, "From")).toContain(`<${SENDER}>`);
  expect(header(mail.raw, "Message-ID")).toMatch(/^<.+@.+>$/);
  expect(headerBlock(mail.raw)).not.toMatch(/^(bcc|cc):/im);
  const found = parts(mail.raw);
  expect(found.map((p) => p.type).sort()).toEqual(["text/html", "text/plain"]);
  if (token) for (const p of found) expect(p.text, `${p.type} part has the message`).toContain(token);
}

test("the /contact form emails the lead to the inbox and a confirmation to the visitor", async ({ context, page }) => {
  await guard(context);
  const visitor = "contact-page-visitor@example.test";
  const token = "E2E-CONTACT-PAGE-7f3a";
  await page.goto("/contact");
  await page.locator("#contact-name").fill("Alex Tester");
  await page.locator("#contact-email").fill(visitor);
  const typeButton = page.locator("fieldset").getByRole("button").first();
  const projectType = (await typeButton.innerText()).trim();
  await typeButton.click();
  await expect(typeButton).toHaveAttribute("aria-pressed", "true");
  await page.locator("#contact-message").fill(`Hello from the contact page test. ${token}`);
  await page.waitForTimeout(2800); // the API ignores forms sent within 2.5 s of opening (bot check)
  await page.locator("form", { has: page.locator("#contact-name") }).getByRole("button", { name: "Send Message" }).click();
  await expect(page.getByText("Thank you,")).toBeVisible({ timeout: 15_000 });

  const { notification, confirmation } = await mailsFor(visitor);
  checkCommon(notification, token);
  checkCommon(confirmation, null);
  expect(header(notification.raw, "Reply-To")).toBe(visitor);
  expect(header(notification.raw, "Subject")?.toLowerCase()).toBe(`New lead: Alex Tester — ${projectType}`.toLowerCase());
  expect(header(confirmation.raw, "To")).toBe(visitor);
  expect(header(confirmation.raw, "Reply-To")).toBe(SENDER);
  expect(header(confirmation.raw, "Subject")).toMatch(/^Thanks Alex/);
});

test("the homepage form sends the same two emails", async ({ context, page }) => {
  await guard(context);
  const visitor = "homepage-visitor@example.test";
  const token = "E2E-HOMEPAGE-2c9d";
  await page.goto("/");
  await page.getByPlaceholder("Your Name *").fill("Robin Tester");
  await page.getByPlaceholder("Email Address *").fill(visitor);
  await page.getByPlaceholder("Write your message or project requirements... *").fill(`Hello from the homepage test. ${token}`);
  await page.waitForTimeout(2800);
  await page.getByPlaceholder("Write your message or project requirements... *").locator("xpath=ancestor::form").getByRole("button", { name: "Send Message" }).click();
  await expect(page.getByText("Thanks for reaching out. Your inquiry has been sent to")).toBeVisible({ timeout: 15_000 });

  const { notification, confirmation } = await mailsFor(visitor);
  checkCommon(notification, token);
  checkCommon(confirmation, null);
  expect(header(notification.raw, "Reply-To")).toBe(visitor);
  expect(header(notification.raw, "Subject")).toMatch(/^New lead: Robin Tester/);
  expect(header(confirmation.raw, "To")).toBe(visitor);
});

test("the Quick Message panel sends the same two emails", async ({ context, page }) => {
  await guard(context);
  const visitor = "quick-message-visitor@example.test";
  const token = "E2E-QUICK-8e1b";
  await page.goto("/about");
  await page.getByRole("button", { name: "Toggle quick contact chat" }).click();
  await page.getByLabel("Your name").fill("Sam Tester");
  await page.getByLabel("Your email").fill(visitor);
  await page.getByLabel("Your message").fill(`Hello from the quick message test. ${token}`);
  await page.waitForTimeout(2800);
  await page.getByLabel("Your message").locator("xpath=ancestor::form").getByRole("button", { name: "Send Message" }).click();
  await expect(page.getByText("Thanks for reaching out. I'll reply within")).toBeVisible({ timeout: 15_000 });

  const { notification, confirmation } = await mailsFor(visitor);
  checkCommon(notification, token);
  checkCommon(confirmation, null);
  expect(header(notification.raw, "Subject")).toBe("New quick message: Sam Tester");
  expect(header(confirmation.raw, "To")).toBe(visitor);
});

test("line breaks in a name can't add mail headers", async ({ request }) => {
  const visitor = "header-check-visitor@example.test";
  const res = await request.post("/api/contact", {
    data: {
      name: "Inject Tester\r\nBcc: injected@example.test",
      email: visitor,
      message: "Header injection check E2E-INJECT-41d0",
      elapsedMs: 5000,
      source: "contact_page",
    },
  });
  expect(res.status()).toBe(200);
  const { notification, confirmation } = await mailsFor(visitor);
  for (const mail of [notification, confirmation]) {
    checkCommon(mail, null);
    expect(mail.envelopeTo).not.toContain("injected@example.test");
  }
  expect(header(notification.raw, "Subject")).toBe("New lead: Inject Tester Bcc: injected@example.test");
});
