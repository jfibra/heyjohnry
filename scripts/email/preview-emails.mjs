// Renders sample contact-form emails to HTML files for a quick look in a
// browser: node scripts/email/preview-emails.mjs [outDir]
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const out = path.resolve(process.argv[2] || path.join(root, ".email-preview"));
const jiti = createJiti(import.meta.url, { alias: { "@": path.join(root, "src") } });
const { buildLeadNotification, buildVisitorConfirmation } = await jiti.import(path.join(root, "src/lib/email/lead-emails.ts"));

const sample = {
  name: "Alex Morgan",
  email: "alex@example.com",
  phone: "0917 123 4567",
  company: "Morgan & Co",
  projectType: "Web App",
  budget: "$5,000 - $10,000",
  timeline: "1 - 2 Months",
  message: "Hi Johnry,\n\nWe need a booking portal for our clinic.\n\nThanks!",
  referenceUrl: "https://example.com",
  source: "contact_page",
  page: "/contact",
  visitorId: "00000000-0000-4000-8000-000000000001",
  sessionId: "00000000-0000-4000-8000-000000000002",
  studioUrl: "https://heyjohnry.com/studio/business/leads/example",
};
const quick = { name: "Sam", email: "sam@example.com", message: "Quick question about a website.", source: "quick_chat", page: "/" };

mkdirSync(out, { recursive: true });
for (const [file, email] of [
  ["lead-notification.html", buildLeadNotification(sample)],
  ["lead-quick-chat.html", buildLeadNotification(quick)],
  ["visitor-confirmation.html", buildVisitorConfirmation(sample)],
]) {
  writeFileSync(path.join(out, file), email.html);
  writeFileSync(path.join(out, file.replace(".html", ".txt")), `Subject: ${email.subject}\nPreheader: ${email.preheader}\n\n${email.text}`);
  console.log(`${file}: ${email.subject}`);
}
console.log(`Open the files in ${out}`);
