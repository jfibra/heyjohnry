import { test } from "node:test";
import assert from "node:assert/strict";
import {
  GATE_DEFAULTS,
  getToolGateSpec,
  resolveEffectiveGateMode,
} from "../src/lib/gate/config.ts";
import {
  isDisposableEmail,
  isValidEmailSyntax,
  validateGateEmail,
} from "../src/lib/gate/email-validation.ts";
import { detectSecretsInText } from "../src/lib/gate/secrets-detector.ts";
import {
  createGateCookieValue,
  verifyGateCookieValue,
} from "../src/lib/gate/cookie.ts";
import {
  createUnsubscribeToken,
  listUnsubscribeHeaders,
  verifyUnsubscribeToken,
} from "../src/lib/gate/unsubscribe.ts";
import { buildToolResultEmail } from "../src/lib/gate/email-templates.ts";
import { buildCsvBuffer, buildToolReportPdf } from "../src/lib/gate/report-pdf.ts";

test("security tools (password, jwt, hash) can never be gated even if overridden", () => {
  for (const slug of ["password-generator", "jwt-decoder", "hash-generator"]) {
    assert.equal(getToolGateSpec(slug).group, "never");
    assert.equal(resolveEffectiveGateMode(slug, "required"), "off");
    assert.equal(resolveEffectiveGateMode(slug, "optional"), "off");
    assert.equal(resolveEffectiveGateMode(slug, null), "off");
  }
});

test("default gate modes match Groups A, B, C and respect overrides", () => {
  assert.equal(resolveEffectiveGateMode("website-audit"), "required");
  assert.equal(resolveEffectiveGateMode("broken-link-checker"), "required");
  assert.equal(resolveEffectiveGateMode("qr-code-generator"), "required");
  assert.equal(resolveEffectiveGateMode("image-compressor"), "required");
  assert.equal(resolveEffectiveGateMode("json-formatter"), "optional");
  assert.equal(resolveEffectiveGateMode("word-counter"), "optional");
  assert.equal(resolveEffectiveGateMode("website-audit", "off"), "off");
  assert.equal(resolveEffectiveGateMode("json-formatter", "required"), "required");
});

test("email validation rejects bad syntax, disposable domains, and domains with no MX", async () => {
  assert.equal(isValidEmailSyntax("not-an-email"), false);
  assert.equal(isValidEmailSyntax("user@"), false);
  assert.equal(isValidEmailSyntax("a..b@example.com"), false);
  assert.equal(isValidEmailSyntax("johnry@heyjohnry.com"), true);

  assert.equal(isDisposableEmail("test@mailinator.com"), true);
  assert.equal(isDisposableEmail("test@sub.yopmail.com"), true);
  assert.equal(isDisposableEmail("test@guerrillamail.com"), true);
  assert.equal(isDisposableEmail("johnry@heyjohnry.com"), false);

  const badSyntax = await validateGateEmail("bad@@example.com", { skipMx: true });
  assert.equal(badSyntax.ok, false);
  assert.equal(badSyntax.code, "invalid_syntax");

  const disposable = await validateGateEmail("throwaway@10minutemail.com", { skipMx: true });
  assert.equal(disposable.ok, false);
  assert.equal(disposable.code, "disposable_domain");

  const noMx = await validateGateEmail("user@no-mail.invalid", {
    resolver: {
      resolveMx: async () => [{ exchange: ".", priority: 0 }], // RFC 7505 null MX
    },
  });
  assert.equal(noMx.ok, false);
  assert.equal(noMx.code, "no_mx_record");

  const valid = await validateGateEmail("  Jane@Company.com ", {
    resolver: {
      resolveMx: async () => [{ exchange: "mx1.company.com", priority: 10 }],
    },
  });
  assert.equal(valid.ok, true);
  assert.equal(valid.normalized, "jane@company.com");
});

test("Group C secret detector blocks JWTs, API keys, private keys, passwords, and DB URLs", () => {
  const jwt = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U";
  assert.equal(detectSecretsInText(jwt).hasSecret, true);
  assert.equal(detectSecretsInText("-----BEGIN RSA PRIVATE KEY-----\nMIIE...").hasSecret, true);
  assert.equal(detectSecretsInText("AKIAIOSFODNN7EXAMPLE").hasSecret, true);
  assert.equal(detectSecretsInText("sk_live_51NxYz1234567890abcdef").hasSecret, true);
  assert.equal(detectSecretsInText("postgresql://admin:supersecret@db.example.com/app").hasSecret, true);
  assert.equal(detectSecretsInText('{"password": "mySecretPassword123"}').hasSecret, true);

  // Normal developer text passes cleanly
  const safe = detectSecretsInText('{"title": "HeyJohnry", "tools": 30, "status": "ok"}');
  assert.equal(safe.hasSecret, false);
});

test("signed 30-day gate cookie verifies intact tokens and rejects tampering or expiry", () => {
  const cookie = createGateCookieValue({ leadId: "lead-1", email: "user@example.com", name: "Jane" });
  const verified = verifyGateCookieValue(cookie);
  assert.ok(verified);
  assert.equal(verified.email, "user@example.com");
  assert.equal(verified.leadId, "lead-1");

  // Tampered signature rejected
  assert.equal(verifyGateCookieValue(cookie.slice(0, -3) + "xxx"), null);

  // Expired token rejected
  const expired = createGateCookieValue({ leadId: null, email: "user@example.com", name: null }, -10);
  assert.equal(verifyGateCookieValue(expired), null);
});

test("one-click unsubscribe token verifies and generates RFC 8058 headers", () => {
  const token = createUnsubscribeToken("User@Example.com");
  assert.equal(verifyUnsubscribeToken(token), "user@example.com");
  assert.equal(verifyUnsubscribeToken(token + "a"), null);

  const headers = listUnsubscribeHeaders("user@example.com", "https://heyjohnry.com");
  assert.match(headers["List-Unsubscribe"], /^<https:\/\/heyjohnry\.com\/api\/unsubscribe\?token=/);
  assert.equal(headers["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click");
});

test("Group A branded report email includes subject, score, top fixes, CTA, unsubscribe, and escapes HTML", () => {
  const email = buildToolResultEmail({
    toEmail: "founder@acme.com",
    recipientName: "Alex <script>",
    toolSlug: "website-audit",
    toolName: "Free Website Audit",
    group: "A",
    domain: "acme.com",
    checkedUrl: "https://acme.com",
    headline: "78/100 (C) — 2 critical issues found",
    score: 78,
    grade: "C",
    categoryScores: [
      { label: "SEO", score: 82 },
      { label: "Speed", score: 70 },
    ],
    counts: { critical: 2, warning: 4, passed: 18 },
    issues: [
      {
        severity: "critical",
        title: "Missing canonical tag",
        found: "No canonical link in <head>",
        why: "Duplicate URLs split search signals.",
        fix: "Add a self-referencing canonical tag.",
      },
    ],
    passedSummary: ["HTTPS enabled", "Mobile viewport present"],
    webVitals: [{ label: "LCP", value: "1.9s", status: "good" }],
    shareUrl: "https://heyjohnry.com/tools/report/123",
  });

  assert.equal(email.subject, "Your Free Website Audit results for acme.com: 78/100 (C)");
  assert.ok(email.html.includes("max-width:640px"));
  assert.ok(email.html.includes("Alex &lt;script&gt;"));
  assert.ok(!email.html.includes("Alex <script>"));
  assert.ok(email.html.includes("View the interactive report"));
  assert.ok(email.html.includes("utm_source=report_email&amp;utm_medium=email&amp;utm_campaign=tools&amp;domain=acme.com"));
  assert.ok(email.html.includes("/unsubscribe?token="));
  assert.ok(email.text.includes("Missing canonical tag"));
  assert.ok(email.text.includes("https://heyjohnry.com/tools/report/123"));
});

test("branded PDF report and formula-safe CSV build cleanly under 2 MB", async () => {
  const pdf = await buildToolReportPdf({
    toEmail: "founder@acme.com",
    toolSlug: "broken-link-checker",
    toolName: "Broken Link Checker",
    group: "A",
    domain: "acme.com",
    checkedUrl: "https://acme.com",
    headline: "3 broken links found",
    counts: { critical: 3, warning: 0, passed: 42 },
    issues: [
      { severity: "critical", title: "404 on /old-pricing", found: "HTTP 404", fix: "Redirect to /pricing" },
    ],
  });
  assert.equal(pdf.subarray(0, 5).toString("utf8"), "%PDF-");
  assert.ok(pdf.length > 500 && pdf.length < GATE_DEFAULTS.maxAttachmentBytes);

  const csv = buildCsvBuffer(["URL", "Status"], [["=HYPERLINK(\"http://evil\")", 404]]).toString("utf8");
  assert.ok(csv.includes("'=HYPERLINK"));
});
