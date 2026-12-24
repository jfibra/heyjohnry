import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  GATE_DEFAULTS,
  NEVER_GATED_SLUGS,
  TOOL_GATE_SPECS,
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
  buildGateSetCookieHeader,
  createGateCookieValue,
  readGateCookieFromHeaders,
  verifyGateCookieValue,
} from "../src/lib/gate/cookie.ts";
import {
  createUnsubscribeToken,
  listUnsubscribeHeaders,
  verifyUnsubscribeToken,
} from "../src/lib/gate/unsubscribe.ts";
import { buildToolResultEmail } from "../src/lib/gate/email-templates.ts";
import { buildCsvBuffer, buildToolReportPdf } from "../src/lib/gate/report-pdf.ts";
import { checkDestination, hasTemplatePlaceholder } from "../src/lib/shortlinks/rules.ts";
import {
  isDomainInList,
  isSameOrSubdomain,
  normalizeDomainHost,
  normalizeHostFromUrl,
} from "../src/lib/shortlinks/domain-normalize.ts";
import { vetDestination } from "../src/lib/shortlinks/destination.ts";

const ROOT = process.cwd();

test("domain normalization & blocklist match http/https, subdomains, trailing dots, uppercase, and IDN/punycode", () => {
  const blocked = ["strategicroots.info", "bücher.example"];
  const shouldBlock = [
    "http://strategicroots.info/x",
    "https://strategicroots.info/path?a=1",
    "http://www.strategicroots.info/x",
    "https://sub.strategicroots.info/x",
    "https://a.b.strategicroots.info/x",
    "http://STRATEGICROOTS.INFO/X",
    "https://strategicroots.info./x",
    "https://sub.strategicroots.info../x",
    "https://bücher.example/page",
    "https://xn--bcher-kva.example/page",
    "https://shop.xn--bcher-kva.example/page",
  ];
  for (const raw of shouldBlock) {
    const host = normalizeHostFromUrl(raw);
    assert.ok(host, `expected normalized host for ${raw}`);
    assert.equal(isDomainInList(host, blocked), true, `expected ${raw} (${host}) to match blocklist`);
  }

  // Unrelated domains that merely end with the string must NOT match
  for (const safe of ["https://notstrategicroots.info/x", "https://heyjohnry.com/tools"]) {
    const host = normalizeHostFromUrl(safe);
    assert.ok(host);
    assert.equal(isDomainInList(host, blocked), false, `expected ${safe} NOT to match blocklist`);
  }

  // Same normalized domain for daily cap across http/https, www, uppercase, trailing dots, IDN
  assert.equal(normalizeHostFromUrl("http://WWW.Example.COM./a"), "example.com");
  assert.equal(normalizeHostFromUrl("https://example.com/b"), "example.com");
  assert.equal(normalizeDomainHost("bücher.example."), "xn--bcher-kva.example");
  assert.equal(isSameOrSubdomain("sub.example.com", "example.com"), true);
});

test("vetDestination returns every hop so blocklist catches initial, intermediate, and final redirect domains", async () => {
  const hopsMap: Record<string, { status: number; location: string | null }> = {
    "http://strategicroots.info/x": { status: 302, location: "https://www.bing.com/" },
    "https://www.bing.com/": { status: 200, location: null },
    "https://clean.example/go": { status: 301, location: "https://sub.strategicroots.info/landing" },
    "https://sub.strategicroots.info/landing": { status: 200, location: null },
  };
  const deps = {
    resolve: async () => ["93.184.216.34"],
    request: async (u: URL) => hopsMap[u.href] ?? { status: 200, location: null },
  };

  // Case 1: Blocked initial URL redirects to clean domain (bing.com)
  const r1 = await vetDestination(new URL("http://strategicroots.info/x"), deps);
  assert.equal(r1.ok, true);
  if (r1.ok) {
    assert.equal(r1.hops.length, 2);
    assert.equal(r1.hops.some((u) => isDomainInList(u.hostname, ["strategicroots.info"])), true);
  }

  // Case 2: Clean initial URL redirects to blocked subdomain
  const r2 = await vetDestination(new URL("https://clean.example/go"), deps);
  assert.equal(r2.ok, true);
  if (r2.ok) {
    assert.equal(r2.hops.length, 2);
    assert.equal(r2.hops.some((u) => isDomainInList(u.hostname, ["strategicroots.info"])), true);
  }
});

test("shortener blocks unfilled template placeholders like ((...)), {{...}}, [[...]], %%...%%", () => {
  for (const bad of [
    "http://strategicroots.info/path/((_track_))",
    "https://example.com/offer?id={{subscriber_id}}",
    "https://example.com/[[campaign]]",
    "https://example.com/?email=%%email%%",
    "https://example.com/%28%28_track_%29%29",
  ]) {
    assert.equal(hasTemplatePlaceholder(bad), true, `expected placeholder detection on ${bad}`);
    const res = checkDestination(new URL(bad));
    assert.equal(res.ok, false);
    if (!res.ok) assert.equal(res.status, 422);
  }
  assert.equal(hasTemplatePlaceholder("https://heyjohnry.com/tools?ref=email"), false);
  assert.equal(checkDestination(new URL("https://heyjohnry.com/tools?ref=email")).ok, true);
});

test("security tools (password, jwt, hash) can never be gated even if overridden", () => {
  for (const slug of ["password-generator", "jwt-decoder", "hash-generator"]) {
    assert.equal(NEVER_GATED_SLUGS.has(slug), true);
    assert.equal(getToolGateSpec(slug).group, "never");
    assert.equal(resolveEffectiveGateMode(slug, "required"), "off");
    assert.equal(resolveEffectiveGateMode(slug, "optional"), "off");
    assert.equal(resolveEffectiveGateMode(slug, null), "off");
  }
});

test("every Group A, B, and C tool has the right default gate mode and respects Studio overrides", () => {
  const groupA = [
    "website-audit",
    "seo-checker",
    "seo-audit-philippines",
    "website-speed-test",
    "meta-tag-checker",
    "broken-link-checker",
    "http-header-checker",
    "redirect-checker",
    "xml-sitemap-generator",
    "robots-txt-generator",
  ];
  const groupB = [
    "qr-code-generator",
    "link-shortener",
    "og-image-generator",
    "favicon-generator",
    "color-palette-generator",
    "utm-builder",
    "schema-markup-generator",
    "image-compressor",
    "image-resizer",
  ];
  const groupC = [
    "json-formatter",
    "base64-encode-decode",
    "url-encode-decode",
    "regex-tester",
    "unix-timestamp-converter",
    "uuid-generator",
    "word-counter",
    "serp-snippet-preview",
  ];

  for (const slug of groupA) {
    assert.equal(TOOL_GATE_SPECS[slug]?.group, "A", `${slug} should be Group A`);
    assert.equal(TOOL_GATE_SPECS[slug]?.isUrlTool, true, `${slug} should be a URL tool`);
    assert.equal(resolveEffectiveGateMode(slug), "required");
    assert.equal(resolveEffectiveGateMode(slug, "off"), "off");
    assert.equal(resolveEffectiveGateMode(slug, "optional"), "optional");
  }
  for (const slug of groupB) {
    assert.equal(TOOL_GATE_SPECS[slug]?.group, "B", `${slug} should be Group B`);
    assert.equal(resolveEffectiveGateMode(slug), "required");
    assert.equal(resolveEffectiveGateMode(slug, "off"), "off");
  }
  for (const slug of groupC) {
    assert.equal(TOOL_GATE_SPECS[slug]?.group, "C", `${slug} should be Group C`);
    assert.equal(resolveEffectiveGateMode(slug), "optional");
    assert.equal(resolveEffectiveGateMode(slug, "required"), "required");
    assert.equal(resolveEffectiveGateMode(slug, "off"), "off");
  }
});

test("image tools are marked clientOnlyMedia so images are never uploaded or emailed", () => {
  assert.equal(TOOL_GATE_SPECS["image-compressor"]?.clientOnlyMedia, true);
  assert.equal(TOOL_GATE_SPECS["image-resizer"]?.clientOnlyMedia, true);
  const unlockRoute = readFileSync(join(ROOT, "src/app/api/tools/unlock/route.ts"), "utf8");
  assert.ok(unlockRoute.includes("!spec.clientOnlyMedia"), "unlock route must refuse attachments for clientOnlyMedia tools");
});

test("rate limit constants, retry backoff schedule, and 800/day Hostinger limit match spec", () => {
  assert.equal(GATE_DEFAULTS.rateLimits.unlocksPerIpPerHour, 5);
  assert.equal(GATE_DEFAULTS.rateLimits.emailsPerAddressPerHour, 3);
  assert.equal(GATE_DEFAULTS.rateLimits.emailsPerAddressPerDay, 10);
  assert.equal(GATE_DEFAULTS.maxAttachmentBytes, 2 * 1024 * 1024);
  assert.equal(GATE_DEFAULTS.dedupeWindowMs, 10 * 60 * 1000);
  assert.equal(GATE_DEFAULTS.cookieMaxAgeSeconds, 30 * 24 * 60 * 60);

  const queueSrc = readFileSync(join(ROOT, "src/lib/gate/queue.ts"), "utf8");
  assert.ok(queueSrc.includes("[1, 5, 15, 60]"), "retry backoff must be 1, 5, 15, 60 min");

  const providerSrc = readFileSync(join(ROOT, "src/lib/email/provider.ts"), "utf8");
  assert.ok(providerSrc.includes('"800"'), "default MAIL_DAILY_LIMIT should be 800");
});

test("email validation rejects bad syntax, disposable domains, and domains with no MX", async () => {
  assert.equal(isValidEmailSyntax("not-an-email"), false);
  assert.equal(isValidEmailSyntax("user@"), false);
  assert.equal(isValidEmailSyntax("a..b@example.com"), false);
  assert.equal(isValidEmailSyntax("johnry@heyjohnry.com"), true);

  assert.equal(isDisposableEmail("test@mailinator.com"), true);
  assert.equal(isDisposableEmail("test@sub.yopmail.com"), true);
  assert.equal(isDisposableEmail("test@guerrillamail.com"), true);
  assert.equal(isDisposableEmail("test@tempmail.com"), true);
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

test("Group C secret detector blocks JWTs, API keys, private keys, passwords, bearer tokens, and DB URLs", () => {
  const jwt = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U";
  assert.equal(detectSecretsInText(jwt).hasSecret, true);
  assert.equal(detectSecretsInText("-----BEGIN RSA PRIVATE KEY-----\nMIIE...").hasSecret, true);
  assert.equal(detectSecretsInText("AKIAIOSFODNN7EXAMPLE").hasSecret, true);
  assert.equal(detectSecretsInText("sk_live_51NxYz1234567890abcdef").hasSecret, true);
  assert.equal(detectSecretsInText("postgresql://admin:supersecret@db.example.com/app").hasSecret, true);
  assert.equal(detectSecretsInText('{"password": "mySecretPassword123"}').hasSecret, true);
  assert.equal(detectSecretsInText("Authorization: Bearer ghp_1234567890abcdefghijklmnopqrstuvwxyz").hasSecret, true);

  // Normal developer text passes cleanly
  const safe = detectSecretsInText('{"title": "HeyJohnry", "tools": 30, "status": "ok"}');
  assert.equal(safe.hasSecret, false);
});

test("signed 30-day gate cookie verifies intact tokens, sets HttpOnly/SameSite=Lax, and rejects tampering or expiry", () => {
  const cookie = createGateCookieValue({ leadId: "lead-1", email: "user@example.com", name: "Jane" });
  const verified = verifyGateCookieValue(cookie);
  assert.ok(verified);
  assert.equal(verified.email, "user@example.com");
  assert.equal(verified.leadId, "lead-1");

  const header = buildGateSetCookieHeader(cookie);
  assert.ok(header.includes(`${GATE_DEFAULTS.cookieName}=`));
  assert.ok(header.includes("HttpOnly"));
  assert.ok(header.includes("SameSite=Lax"));
  assert.ok(header.includes(`Max-Age=${GATE_DEFAULTS.cookieMaxAgeSeconds}`));

  const parsed = readGateCookieFromHeaders(new Headers({ cookie: `foo=bar; ${GATE_DEFAULTS.cookieName}=${cookie}` }));
  assert.equal(parsed?.email, "user@example.com");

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

test("Group A branded report email includes audit CTA, no duplicate score, escapes HTML, and includes unsubscribe", () => {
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
  assert.ok(email.html.includes("Want these fixed? Book a free 30-min call"));
  assert.ok(email.html.includes("View the interactive report"));
  assert.ok(email.html.includes("utm_source=report_email&amp;utm_medium=email&amp;utm_campaign=tools&amp;domain=acme.com"));
  assert.ok(email.html.includes("/unsubscribe?token="));
  // Ensure "78/100" is not duplicated inside the top score box
  const scoreMatches = email.html.match(/78\/100/g) ?? [];
  assert.equal(scoreMatches.length, 2, "78/100 should appear only in <title> and the single big score display");
  assert.ok(email.text.includes("Missing canonical tag"));
  assert.ok(email.text.includes("https://heyjohnry.com/tools/report/123"));
});

test("Group B & C emails use generator CTA without 'fixed' wording", () => {
  const email = buildToolResultEmail({
    toEmail: "creator@acme.com",
    toolSlug: "qr-code-generator",
    toolName: "QR Code Generator",
    group: "B",
    summaryNote: "Here is your generated QR code.",
    attachmentNames: ["qr-code.png"],
  });

  assert.equal(email.subject, "Here's your QR Code Generator result");
  assert.ok(email.html.includes("Need a website or app built? Book a free 30-min call"));
  assert.ok(!email.html.includes("Want these fixed?"));
  assert.ok(email.text.includes("Need a website or app built? Book a free 30-min call"));
  assert.ok(!email.text.includes("Want these fixed?"));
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

test("consents with timestamps and marketing suppression are enforced in server lead storage", () => {
  const serverSrc = readFileSync(join(ROOT, "src/lib/gate/server.ts"), "utf8");
  assert.ok(serverSrc.includes("consent_result_at"), "must store consent_result_at timestamp");
  assert.ok(serverSrc.includes("consent_marketing_at"), "must store consent_marketing_at timestamp");
  assert.ok(serverSrc.includes("!existing.unsubscribed_at"), "must not re-enable marketing after unsubscribe");

  const unsubSrc = readFileSync(join(ROOT, "src/app/api/unsubscribe/route.ts"), "utf8");
  assert.ok(unsubSrc.includes("consent_marketing: false"), "unsubscribe must suppress marketing consent");
  assert.ok(unsubSrc.includes("unsubscribed_at"), "unsubscribe must stamp unsubscribed_at");
});

test("never-gated security tool pages display security notice and never render ResultGate", () => {
  for (const rel of [
    "src/app/(site)/tools/password-generator/PasswordGeneratorTool.tsx",
    "src/app/(site)/tools/jwt-decoder/JwtDecoderTool.tsx",
  ]) {
    const src = readFileSync(join(ROOT, rel), "utf8");
    assert.ok(
      src.includes("For your security, results from this tool are never sent or stored."),
      `${rel} must include the security notice`
    );
    assert.ok(!src.includes("ResultGate"), `${rel} must never import or render ResultGate`);
    assert.ok(!src.includes("ActionGate"), `${rel} must never import or render ActionGate`);
  }
});
