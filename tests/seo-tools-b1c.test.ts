/**
 * Batch 1, third PR: word and character counter, HTTP header and SSL checker.
 */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer as createTlsServer, type Server as TlsServer } from "node:tls";
import type { AddressInfo } from "node:net";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  COMMON_WORDS,
  PLATFORM_LIMITS,
  READING_WPM,
  countHashtags,
  countMentions,
  findLinks,
  formatDuration,
  graphemes,
  keywordDensity,
  phraseCount,
  textStats,
  tokenize,
  xLength,
} from "../src/lib/seo-tools/text-stats.ts";
import {
  analyzeSecurityHeaders,
  certificateVerdict,
  cspDirectives,
  describeSeconds,
  keyHeaderScore,
  parseHsts,
  versionDisclosures,
  type CertInfo,
  type HeaderFinding,
  type TlsReport,
} from "../src/lib/seo-tools/headers.ts";
import { inspectTls, keyLabel, parseAltNames, parseDn } from "../src/lib/seo-tools/tls-inspect.ts";

// --- word and character counter ----------------------------------------------

test("words: joined words and numbers count once, CJK characters one each", () => {
  assert.deepEqual(tokenize("Don't e-mail 1,000 people at 3.5% — it’s fine."), ["Don't", "e-mail", "1,000", "people", "at", "3.5", "it’s", "fine"]);
  assert.deepEqual(tokenize("漢字 ok"), ["漢", "字", "ok"]);
  assert.deepEqual(tokenize("  \n — ... "), []);
});

test("counts: characters as people see them, sentences, paragraphs, reading time", () => {
  const s = textStats("Hello world. This is a test!\n\nSecond paragraph here? Yes.");
  assert.equal(s.words, 10);
  assert.equal(s.characters, 57);
  assert.equal(s.charactersNoSpaces, 47);
  assert.equal(s.sentences, 4);
  assert.equal(s.paragraphs, 2);
  assert.equal(s.averageSentence, 2.5);
  assert.equal(s.longestSentence, 4);
  assert.equal(graphemes("👨‍👩‍👧‍👦🇵🇭é").length, 3);
  // 476 words: two minutes at 238 a minute.
  assert.equal(textStats(Array(476).fill("word").join(" ")).readingSeconds, 120);
  assert.equal(READING_WPM, 238);
  assert.deepEqual(textStats(""), { words: 0, characters: 0, charactersNoSpaces: 0, sentences: 0, paragraphs: 0, readingSeconds: 0, speakingSeconds: 0, averageSentence: 0, longestSentence: 0 });
});

test("durations read naturally", () => {
  assert.equal(formatDuration(0), "0 sec");
  assert.equal(formatDuration(45), "45 sec");
  assert.equal(formatDuration(120), "2 min");
  assert.equal(formatDuration(200), "3 min 20 sec");
  assert.equal(formatDuration(725), "12 min");
});

test("X length follows X's published rules", () => {
  // The example on docs.x.com/fundamentals/counting-characters.
  assert.equal(xLength("Hello, world! 👋"), 16);
  // Every emoji is 2, however it's built (skin tone, ZWJ sequence, flag, keycap).
  for (const e of ["👾", "🙋🏽", "👨‍🎤", "👨‍👩‍👧‍👦", "🇵🇭", "1️⃣"]) assert.equal(xLength(e), 2, e);
  assert.equal(xLength("©"), 1);
  // CJK counts 2; text is NFC-normalized first.
  assert.equal(xLength("你好"), 4);
  assert.equal(xLength("cafe\u0301"), xLength("café"));
  // Links count 23 whatever their length; trailing punctuation isn't part of them.
  assert.equal(xLength("see https://example.com/a/very/long/path?x=1"), 4 + 23);
  assert.equal(xLength("go to heyjohnry.com."), 6 + 23 + 1);
  assert.equal(xLength("Node.js rocks"), 13);
  assert.deepEqual(findLinks("Visit heyjohnry.com/tools, or https://x.com/a. Also example.com.ph!"), ["heyjohnry.com/tools", "https://x.com/a", "example.com.ph"]);
});

test("platform limits come from the published documentation", () => {
  assert.deepEqual(PLATFORM_LIMITS, { x: 280, instagram: { caption: 2200, hashtags: 30, mentions: 20 }, linkedin: 3000 });
  assert.equal(countHashtags("#one #two&#39; a#b #tres_4 #Pilipinas"), 4);
  assert.equal(countMentions("@john hi @jane.doe, mail a@b.com"), 2);
});

test("keyword density: words and phrases, common words optional", () => {
  const t = "SEO tools help. Free SEO tools are great. The free SEO tools here are fast. Ang mga tools ay libre.";
  const words = keywordDensity(t, { n: 1, ignoreCommon: true });
  assert.deepEqual(words.slice(0, 3), [
    { phrase: "tools", count: 4, density: 20 },
    { phrase: "seo", count: 3, density: 15 },
    { phrase: "free", count: 2, density: 10 },
  ]);
  assert.ok(!words.some((w) => COMMON_WORDS.has(w.phrase)));
  assert.ok(keywordDensity(t, { n: 1, ignoreCommon: false, limit: 50 }).some((w) => w.phrase === "the"));
  assert.deepEqual(keywordDensity(t, { n: 2, ignoreCommon: true }), [
    { phrase: "seo tools", count: 3, density: 15 },
    { phrase: "free seo", count: 2, density: 10 },
  ]);
  assert.deepEqual(keywordDensity(t, { n: 3, ignoreCommon: false }), [{ phrase: "free seo tools", count: 2, density: 10 }]);
  // Phrases don't run across sentences.
  assert.deepEqual(keywordDensity("Buy now. Now buy. Buy now.", { n: 2, ignoreCommon: false }), [{ phrase: "buy now", count: 2, density: 33.3 }]);
  assert.deepEqual(keywordDensity("", { n: 1, ignoreCommon: true }), []);
});

test("focus keyword: whole words, any case", () => {
  const t = "SEO tools help. Free SEO tools are great. The free SEO tools here are fast. Ang mga tools ay libre.";
  assert.deepEqual(phraseCount(t, "seo tools"), { count: 3, density: 15 });
  assert.deepEqual(phraseCount(t, "SEO"), { count: 3, density: 15 });
  assert.deepEqual(phraseCount("toolset tools", "tool"), { count: 0, density: 0 });
  assert.deepEqual(phraseCount(t, "  "), { count: 0, density: 0 });
});

// --- security headers ----------------------------------------------------------

const find = (list: HeaderFinding[], id: string) => list.find((f) => f.id === id)!;

test("HSTS: graded by max-age, ignored on http", () => {
  assert.deepEqual(parseHsts("max-age=31536000; includeSubDomains; preload"), { maxAge: 31536000, includeSubDomains: true, preload: true });
  assert.equal(parseHsts("includeSubDomains").maxAge, null);
  const grade = (value: string | undefined, https = true) => find(analyzeSecurityHeaders(value === undefined ? {} : { "strict-transport-security": value }, https), "hsts");
  assert.equal(grade(undefined).grade, "missing");
  assert.equal(grade("max-age=0").grade, "warn");
  assert.equal(grade("max-age=86400").grade, "warn");
  assert.match(grade("max-age=86400").summary, /only 1 day/);
  assert.equal(grade("max-age=15552000").grade, "good");
  assert.match(grade("max-age=63072000; includeSubDomains; preload").summary, /2 years, subdomains included\. The header has everything the HSTS preload list asks for/);
  assert.equal(grade("max-age=31536000", false).grade, "missing");
  assert.equal(describeSeconds(15552000), "6 months");
});

test("CSP: enforced, report-only, unsafe-inline scripts", () => {
  const grade = (headers: Record<string, string>) => find(analyzeSecurityHeaders(headers, true), "csp");
  assert.equal(grade({}).grade, "missing");
  assert.equal(grade({ "content-security-policy-report-only": "default-src 'self'" }).grade, "warn");
  assert.equal(grade({ "content-security-policy": "frame-ancestors 'self'" }).grade, "warn");
  assert.equal(grade({ "content-security-policy": "default-src 'self'; script-src 'self' 'unsafe-inline'" }).grade, "warn");
  // A nonce or hash makes browsers ignore 'unsafe-inline'.
  assert.equal(grade({ "content-security-policy": "script-src 'self' 'unsafe-inline' 'nonce-abc123'" }).grade, "good");
  assert.equal(grade({ "content-security-policy": "default-src 'self'" }).grade, "good");
  assert.match(grade({ "content-security-policy": "script-src 'self' 'unsafe-eval'" }).summary, /unsafe-eval/);
  assert.deepEqual(cspDirectives("script-src a; SCRIPT-SRC b; img-src *").get("script-src"), ["a"]);
});

test("framing, nosniff, referrer and the optional extras", () => {
  const all = (headers: Record<string, string>) => analyzeSecurityHeaders(headers, true);
  assert.equal(find(all({ "content-security-policy": "frame-ancestors 'none'" }), "framing").grade, "good");
  assert.equal(find(all({ "x-frame-options": "SAMEORIGIN" }), "framing").grade, "good");
  assert.equal(find(all({ "x-frame-options": "ALLOW-FROM https://a.com" }), "framing").grade, "warn");
  assert.equal(find(all({}), "framing").grade, "missing");
  assert.equal(find(all({ "x-content-type-options": "nosniff" }), "nosniff").grade, "good");
  assert.equal(find(all({ "x-content-type-options": "sniff" }), "nosniff").grade, "warn");
  assert.equal(find(all({ "referrer-policy": "no-referrer, unsafe-url" }), "referrer").grade, "warn");
  assert.equal(find(all({ "referrer-policy": "strict-origin-when-cross-origin" }), "referrer").grade, "good");
  assert.equal(find(all({}), "permissions").grade, "info");
  assert.match(find(all({ "permissions-policy": "camera=(), interest-cohort=()" }), "permissions").summary, /FLoC/);
  assert.equal(all({}).some((f) => f.id === "xss"), false);
  assert.equal(find(all({ "x-xss-protection": "1; mode=block" }), "xss").grade, "warn");
  assert.equal(find(all({ "x-xss-protection": "0" }), "xss").grade, "good");
  const best = all({
    "strict-transport-security": "max-age=31536000",
    "content-security-policy": "default-src 'self'; frame-ancestors 'self'",
    "x-content-type-options": "nosniff",
    "referrer-policy": "strict-origin-when-cross-origin",
  });
  assert.deepEqual(keyHeaderScore(best), { good: 5, total: 5 });
  assert.deepEqual(keyHeaderScore(all({})), { good: 0, total: 5 });
});

test("software versions on show", () => {
  assert.deepEqual(versionDisclosures({ server: "nginx/1.18.0 (Ubuntu)", "x-powered-by": "PHP/7.4.3" }), [
    { header: "Server", value: "nginx/1.18.0 (Ubuntu)" },
    { header: "X-Powered-By", value: "PHP/7.4.3" },
  ]);
  assert.deepEqual(versionDisclosures({ server: "cloudflare" }), []);
});

// --- certificates ----------------------------------------------------------------

const cert = (over: Partial<CertInfo> = {}): CertInfo => ({
  subject: "example.com",
  organization: null,
  issuer: "R11",
  issuerOrganization: "Let's Encrypt",
  validFrom: "2026-11-01T00:00:00.000Z",
  validTo: "2027-01-30T00:00:00.000Z",
  daysLeft: 40,
  lifetimeDays: 90,
  altNames: ["example.com", "www.example.com"],
  serialNumber: "01",
  fingerprint256: "AA",
  signatureAlgorithm: "sha256WithRSAEncryption",
  key: "RSA 2048-bit",
  selfSigned: false,
  ca: false,
  ...over,
});
const report = (over: Partial<TlsReport> = {}, leaf: Partial<CertInfo> = {}): TlsReport => ({
  host: "example.com",
  port: 443,
  protocol: "TLSv1.3",
  cipher: "TLS_AES_128_GCM_SHA256",
  alpn: "h2",
  trusted: true,
  errorCode: null,
  hostnameMatch: true,
  chain: [cert(leaf)],
  ms: 10,
  ...over,
});

test("certificate verdicts", () => {
  assert.deepEqual(certificateVerdict(report()), { grade: "good", summary: "Valid and trusted, issued by Let's Encrypt. It expires on January 30, 2027, in 40 days." });
  assert.equal(certificateVerdict(report({}, { daysLeft: 15 })).grade, "warn");
  assert.equal(certificateVerdict(report({}, { daysLeft: 5 })).grade, "bad");
  assert.match(certificateVerdict(report({ trusted: false, errorCode: "CERT_HAS_EXPIRED" }, { daysLeft: -3 })).summary, /expired on January 30, 2027/);
  assert.match(certificateVerdict(report({ trusted: false, errorCode: "ERR_TLS_CERT_ALTNAME_INVALID", hostnameMatch: false, host: "shop.example.com" })).summary, /doesn't cover shop\.example\.com\. It's for example\.com, www\.example\.com/);
  assert.match(certificateVerdict(report({ trusted: false, errorCode: "DEPTH_ZERO_SELF_SIGNED_CERT" }, { selfSigned: true })).summary, /self-signed/);
  assert.match(certificateVerdict(report({ trusted: false, errorCode: "UNABLE_TO_VERIFY_LEAF_SIGNATURE" })).summary, /intermediate certificate/);
  assert.match(certificateVerdict(report({ trusted: false, errorCode: "SELF_SIGNED_CERT_IN_CHAIN" })).summary, /root that browsers don't trust/);
  assert.equal(certificateVerdict(report({ chain: [] })).grade, "bad");
});

test("certificate fields are parsed", () => {
  assert.deepEqual(parseDn("C=US\nO=Let's Encrypt\nCN=R11"), { C: "US", O: "Let's Encrypt", CN: "R11" });
  assert.deepEqual(parseAltNames("DNS:example.com, DNS:www.example.com, IP Address:192.0.2.1"), ["example.com", "www.example.com", "192.0.2.1"]);
  assert.deepEqual(parseAltNames(undefined), []);
  assert.equal(keyLabel("rsa", { modulusLength: 2048 }), "RSA 2048-bit");
  assert.equal(keyLabel("ec", { namedCurve: "prime256v1" }), "ECDSA P-256");
  assert.equal(keyLabel("ed25519", {}), "Ed25519");
});

test("the TLS check refuses private and local addresses", async () => {
  const privateDns = async () => [{ address: "10.0.0.5", family: 4 }];
  const r = await inspectTls(new URL("https://intranet.example.com"), { resolve: privateDns });
  assert.deepEqual(r, { ok: false, error: "This address points to a private network, so it can't be checked." });
  const local = await inspectTls(new URL("https://localhost"));
  assert.equal(local.ok, false);
});

// A real handshake with a throwaway self-signed certificate, made with openssl.
let server: TlsServer | null = null;
let dir = "";
let openssl = true;
before(async () => {
  dir = mkdtempSync(join(tmpdir(), "hj-tls-"));
  try {
    execFileSync("openssl", [
      "req", "-x509", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:prime256v1", "-nodes", "-days", "30",
      "-subj", "/CN=localhost/O=Test Org", "-addext", "subjectAltName=DNS:localhost,DNS:www.localhost",
      "-keyout", join(dir, "key.pem"), "-out", join(dir, "cert.pem"),
    ], { stdio: "ignore" });
  } catch {
    openssl = false;
    return;
  }
  server = createTlsServer({ key: readFileSync(join(dir, "key.pem")), cert: readFileSync(join(dir, "cert.pem")) }, (socket) => socket.end());
  await new Promise<void>((resolve) => server!.listen(0, resolve));
});
after(() => {
  server?.close();
  rmSync(dir, { recursive: true, force: true });
});

test("the TLS check reads a real certificate and reports it untrusted", async (t) => {
  if (!openssl) return t.skip("openssl isn't installed");
  const port = (server!.address() as AddressInfo).port;
  const previous = process.env.AUDIT_ALLOW_LOCAL;
  process.env.AUDIT_ALLOW_LOCAL = "1";
  try {
    const r = await inspectTls(new URL(`https://localhost:${port}`));
    assert.ok(r.ok, r.ok ? "" : r.error);
    if (!r.ok) return;
    const { report: tls } = r;
    assert.equal(tls.trusted, false);
    assert.equal(tls.errorCode, "DEPTH_ZERO_SELF_SIGNED_CERT");
    assert.equal(tls.hostnameMatch, true);
    assert.match(tls.protocol ?? "", /^TLSv1\.[23]$/);
    assert.equal(tls.chain.length, 1);
    const leaf = tls.chain[0];
    assert.equal(leaf.subject, "localhost");
    assert.equal(leaf.organization, "Test Org");
    assert.deepEqual(leaf.altNames, ["localhost", "www.localhost"]);
    assert.equal(leaf.key, "ECDSA P-256");
    assert.equal(leaf.signatureAlgorithm, "ecdsa-with-SHA256");
    assert.equal(leaf.selfSigned, true);
    assert.equal(leaf.lifetimeDays, 30);
    assert.ok(leaf.daysLeft >= 29 && leaf.daysLeft <= 30);
    assert.match(certificateVerdict(tls).summary, /self-signed/);
  } finally {
    if (previous === undefined) delete process.env.AUDIT_ALLOW_LOCAL;
    else process.env.AUDIT_ALLOW_LOCAL = previous;
  }
});
