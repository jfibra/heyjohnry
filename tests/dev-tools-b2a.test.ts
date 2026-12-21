/**
 * Batch 2, first PR: Base64 encode/decode, URL encode/decode, JWT decoder.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { bytesToBase64, bytesToText, decodeBase64, encodeText, extensionFor, formatBytes, hexPreview, sniffFile } from "../src/lib/tools/base64.ts";
import { looksEncodedTwice, urlDecode, urlEncode, urlParts } from "../src/lib/tools/url-codec.ts";
import { claimRows, decodeJwt, describeAlg, exampleToken, relativeTime, timeState } from "../src/lib/tools/jwt.ts";

const decodeText = (s: string) => {
  const r = decodeBase64(s);
  assert.ok(r.ok, r.ok ? "" : r.error);
  return bytesToText(r.bytes);
};
const decodeError = (s: string) => {
  const r = decodeBase64(s);
  assert.ok(!r.ok, `${s} should not decode`);
  return r.error;
};

test("Base64: text encodes as UTF-8, the same as Node's Buffer", () => {
  for (const s of ["", "a", "ab", "abc", "Kumusta, Cebu! ☕", "Mañana 🇵🇭 日本語", "line one\nline two"]) {
    assert.equal(encodeText(s), Buffer.from(s, "utf8").toString("base64"), s);
    assert.equal(encodeText(s, { urlSafe: true }), Buffer.from(s, "utf8").toString("base64url"), s);
  }
});

test("Base64: any bytes round-trip, standard and URL-safe", () => {
  for (let n = 0; n <= 70; n++) {
    const bytes = Uint8Array.from({ length: n }, (_, i) => (i * 97 + n * 31) % 256);
    const std = bytesToBase64(bytes);
    assert.equal(std, Buffer.from(bytes).toString("base64"), `length ${n}`);
    for (const enc of [std, bytesToBase64(bytes, { urlSafe: true })]) {
      const r = decodeBase64(enc);
      assert.ok(r.ok);
      assert.deepEqual(Array.from(r.bytes), Array.from(bytes), `length ${n}: ${enc}`);
    }
  }
});

test("Base64: 76-character lines for email, URL-safe drops padding", () => {
  const wrapped = bytesToBase64(new Uint8Array(200).fill(255), { wrap: true });
  const lines = wrapped.split("\n");
  assert.ok(lines.slice(0, -1).every((l) => l.length === 76));
  assert.equal(lines.join(""), Buffer.from(new Uint8Array(200).fill(255)).toString("base64"));
  assert.equal(encodeText("Hi", { urlSafe: true }), "SGk");
  assert.equal(encodeText("\u00ff\u00fe", { urlSafe: true }), Buffer.from("\u00ff\u00fe").toString("base64url"));
  assert.equal(bytesToBase64(Uint8Array.from([0xfb, 0xff])), "+/8=");
  assert.equal(bytesToBase64(Uint8Array.from([0xfb, 0xff]), { urlSafe: true }), "-_8");
});

test("Base64: decoding forgives whitespace, missing padding and data URIs", () => {
  assert.equal(decodeText("S3VtdXN0YSwgQ2VidSEg4piV"), "Kumusta, Cebu! ☕");
  assert.equal(decodeText("  S3VtdXN0YSwg\r\nQ2VidSEg4piV\n"), "Kumusta, Cebu! ☕");
  assert.equal(decodeText("SGk"), "Hi");
  assert.equal(decodeText("SGk="), "Hi");
  const data = decodeBase64("data:text/plain;charset=utf-8;base64,SGVsbG8=");
  assert.ok(data.ok);
  assert.equal(data.mime, "text/plain");
  assert.equal(bytesToText(data.bytes), "Hello");
  const url = decodeBase64("_-8");
  assert.ok(url.ok && url.urlSafe);
  assert.deepEqual(Array.from(url.ok ? url.bytes : []), [0xff, 0xef]);
});

test("Base64: errors say what's wrong and where", () => {
  assert.match(decodeError("S3V!dA=="), /"!" at character 4/);
  assert.match(decodeError("SGk=x"), /Padding \(=\) can only come at the end/);
  assert.match(decodeError("SGVsb"), /one character too long or too short/);
  assert.match(decodeError("data:text/plain,Hello"), /isn't Base64/);
});

test("Base64: binary output is recognized as a file, not shown as text", () => {
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  const r = decodeBase64(png.toString("base64"));
  assert.ok(r.ok);
  assert.equal(bytesToText(r.bytes), null);
  assert.deepEqual(sniffFile(r.bytes), { mime: "image/png", ext: "png", label: "PNG image" });
  assert.equal(hexPreview(r.bytes, 4), "89 50 4E 47 …");
  assert.equal(sniffFile(new TextEncoder().encode("%PDF-1.7"))?.ext, "pdf");
  assert.equal(sniffFile(Uint8Array.from([0x50, 0x4b, 0x03, 0x04, 0]))?.ext, "zip");
  assert.equal(sniffFile(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 "))?.mime, "image/webp");
  assert.equal(sniffFile(new TextEncoder().encode("\0\0\0\x1cftypavif"))?.mime, "image/avif");
  // Control characters mean binary; tabs and line breaks are text.
  assert.equal(bytesToText(Uint8Array.from([0x41, 0x00, 0x42])), null);
  assert.equal(bytesToText(new TextEncoder().encode("a\tb\r\nc")), "a\tb\r\nc");
  assert.equal(extensionFor("image/svg+xml"), "svg");
  assert.equal(extensionFor(null), "bin");
  assert.deepEqual([formatBytes(1), formatBytes(1536), formatBytes(5 * 1024 * 1024)], ["1 byte", "1.5 KB", "5.00 MB"]);
});

test("URL encoding: a value or a whole address, spaces as %20 or +", () => {
  const value = "café & tea = 100% ✓ / ok?";
  assert.deepEqual(urlEncode(value, { mode: "component" }), { ok: true, text: encodeURIComponent(value) });
  assert.deepEqual(urlEncode("https://example.com/a b?q=café&x=1#top", { mode: "uri" }), { ok: true, text: "https://example.com/a%20b?q=caf%C3%A9&x=1#top" });
  assert.deepEqual(urlEncode("a b+c", { mode: "component", plusForSpace: true }), { ok: true, text: "a+b%2Bc" });
  // RFC 3986 unreserved characters are left alone.
  assert.deepEqual(urlEncode("A-Z_a.z~09", { mode: "component" }), { ok: true, text: "A-Z_a.z~09" });
  const broken = urlEncode("half \ud83d emoji", { mode: "component" });
  assert.ok(!broken.ok);
});

test("URL decoding: + as a space when asked, UTF-8, errors with positions", () => {
  assert.deepEqual(urlDecode("caf%C3%A9+%26+tea", { plusAsSpace: true }), { ok: true, text: "café & tea" });
  assert.deepEqual(urlDecode("%2B63+917", { plusAsSpace: false }), { ok: true, text: "+63+917" });
  assert.deepEqual(urlDecode("%F0%9F%87%B5%F0%9F%87%AD"), { ok: true, text: "🇵🇭" });
  const pct = urlDecode("100% sure");
  assert.ok(!pct.ok && /The % at character 4/.test(pct.error));
  const latin1 = urlDecode("caf%E9");
  assert.ok(!latin1.ok && /%E9 at character 4 isn't valid UTF-8/.test(latin1.error));
  const twice = urlDecode("a%2520b");
  assert.deepEqual(twice, { ok: true, text: "a%20b" });
  assert.equal(looksEncodedTwice("a%20b"), true);
  assert.equal(looksEncodedTwice("50% off"), false);
  for (const s of ["Kumusta, Cebu! ☕ & 100%", "a/b?c=d#e"]) {
    const enc = urlEncode(s, { mode: "component" });
    assert.ok(enc.ok);
    assert.deepEqual(urlDecode(enc.text), { ok: true, text: s });
  }
});

test("URL breakdown: parts and decoded query parameters", () => {
  assert.deepEqual(urlParts("https://heyjohnry.com/tools/utm-builder?utm_source=facebook&utm_campaign=caf%C3%A9+sale&empty=#top"), {
    protocol: "https",
    host: "heyjohnry.com",
    pathname: "/tools/utm-builder",
    hash: "top",
    params: [
      ["utm_source", "facebook"],
      ["utm_campaign", "café sale"],
      ["empty", ""],
    ],
  });
  assert.equal(urlParts("/relative/path?x=1"), null);
  assert.equal(urlParts("just some text"), null);
  assert.equal(urlParts("https://exa mple.com"), null);
});

// The example from RFC 7519 section 3.1 (signed with HS256).
const RFC_TOKEN =
  "eyJ0eXAiOiJKV1QiLA0KICJhbGciOiJIUzI1NiJ9.eyJpc3MiOiJqb2UiLA0KICJleHAiOjEzMDA4MTkzODAsDQogImh0dHA6Ly9leGFtcGxlLmNvbS9pc19yb290Ijp0cnVlfQ.dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";

test("JWT: decodes the RFC 7519 example", () => {
  const r = decodeJwt(RFC_TOKEN);
  assert.ok(r.ok);
  assert.equal(r.token.kind, "jws");
  assert.deepEqual(r.token.header, { typ: "JWT", alg: "HS256" });
  assert.deepEqual(r.token.payload, { iss: "joe", exp: 1300819380, "http://example.com/is_root": true });
  assert.equal(r.token.alg, "HS256");
  assert.equal(r.token.parts.length, 3);
  // Expired in March 2011.
  assert.equal(timeState(r.token.payload, Date.UTC(2026, 11, 21)).state, "expired");
  assert.equal(timeState(r.token.payload, Date.UTC(2011, 2, 22, 18, 0)).state, "valid");
});

test("JWT: Bearer prefixes, quotes and line breaks are removed", () => {
  for (const s of [`Bearer ${RFC_TOKEN}`, `"${RFC_TOKEN}"`, `  ${RFC_TOKEN.slice(0, 40)}\n${RFC_TOKEN.slice(40)}  `]) {
    const r = decodeJwt(s);
    assert.ok(r.ok, s);
    assert.equal(r.token.payload?.iss, "joe");
  }
});

test("JWT: clear errors for things that aren't tokens", () => {
  const err = (s: string) => {
    const r = decodeJwt(s);
    assert.ok(!r.ok, s);
    return r.error;
  };
  assert.match(err(""), /Paste a token/);
  assert.match(err("abc.def"), /three parts .* This has 2\./);
  assert.match(err("a.b.c.d"), /This has 4\./);
  assert.match(err(`${encodeText("hello", { urlSafe: true })}.e30.`), /header decodes, but it isn't JSON/);
  assert.match(err(`${encodeText("[1]", { urlSafe: true })}.e30.`), /should be a JSON object/);
  assert.match(err("e30.e!30.sig"), /payload isn't valid Base64url/);
});

test("JWT: unsigned, encrypted and non-JSON payloads", () => {
  const none = decodeJwt(`${encodeText('{"alg":"none"}', { urlSafe: true })}.${encodeText('{"sub":"1"}', { urlSafe: true })}.`);
  assert.ok(none.ok && none.token.alg === "none" && none.token.parts[2] === "");
  assert.match(describeAlg("none"), /No signature/);
  const jwe = decodeJwt(`${encodeText('{"alg":"RSA-OAEP","enc":"A256GCM"}', { urlSafe: true })}.a.b.c.d`);
  assert.ok(jwe.ok && jwe.token.kind === "jwe" && jwe.token.payload === null);
  const text = decodeJwt(`${encodeText('{"alg":"HS256"}', { urlSafe: true })}.${encodeText("plain text", { urlSafe: true })}.sig`);
  assert.ok(text.ok && text.token.payload === null && text.token.payloadText === "plain text");
  assert.match(describeAlg("RS256"), /^RSA with SHA-256/);
  assert.match(describeAlg("ES384"), /^ECDSA with SHA-384/);
  assert.match(describeAlg("PS512"), /^RSA-PSS with SHA-512/);
  assert.match(describeAlg("HS256"), /shared secret/);
  assert.match(describeAlg("EdDSA"), /^EdDSA/);
});

test("JWT: claims explained with times, and the time window", () => {
  const now = Date.UTC(2026, 11, 21, 0, 30);
  const iat = Date.UTC(2026, 11, 21) / 1000;
  const payload = { iss: "https://auth.example.com", sub: "42", aud: ["api", "web"], iat, nbf: iat, exp: iat + 3600, custom: 1 };
  const rows = claimRows(payload, now);
  assert.deepEqual(rows.map((r) => r.claim), ["iss", "sub", "aud", "exp", "nbf", "iat"]);
  assert.equal(rows.find((r) => r.claim === "aud")?.value, '["api","web"]');
  const exp = rows.find((r) => r.claim === "exp")!;
  assert.equal(exp.iso, "2026-12-21T01:00:00.000Z");
  assert.equal(exp.relative, "in 30 minutes");
  assert.equal(rows.find((r) => r.claim === "iat")?.relative, "30 minutes ago");

  assert.deepEqual(timeState(payload, now), { state: "valid", text: "Not expired: expires in 30 minutes." });
  assert.deepEqual(timeState(payload, now + 90 * 60_000), { state: "expired", text: "Expired 1 hour ago." });
  assert.deepEqual(timeState({ nbf: iat + 2 * 86400 }, now), { state: "not-yet", text: "Not valid yet: usable in 2 days." });
  assert.equal(timeState({ sub: "1" }, now).state, "no-expiry");
  assert.equal(timeState(null, now).state, "no-expiry");
  // A millisecond timestamp by mistake isn't read as a date.
  assert.equal(claimRows({ exp: 1797814800000 }, now)[0].iso, undefined);
  assert.deepEqual([relativeTime(iat, Date.UTC(2026, 11, 21, 0, 0, 20)), relativeTime(iat - 2 * 365 * 86400, now)], ["just now", "2 years ago"]);
});

test("JWT: the example token decodes and expires an hour after it's made", () => {
  const now = Date.UTC(2026, 11, 21, 8);
  const r = decodeJwt(exampleToken(now));
  assert.ok(r.ok);
  assert.equal(r.token.alg, "HS256");
  assert.equal(r.token.payload?.name, "Juan dela Cruz");
  assert.equal(r.token.payload?.exp, now / 1000 + 3600);
  assert.equal(timeState(r.token.payload, now).state, "valid");
});

test("batch 2a tools are listed the same way in the migration, the fallback list, the keyword map, the guides and the nav", async () => {
  const sql = readFileSync(new URL("../supabase/migrations/20261221200000_dev_tools_batch2a.sql", import.meta.url), "utf8");
  const rows = JSON.parse(/\$seed\$(\[[\s\S]*?\])\$seed\$/.exec(sql)![1]) as { slug: string; name: string; description: string; category: string; icon_name: string; tags: string[] }[];
  const { toolsList } = await import("../src/data/tools.ts");
  const { seoKeywords } = await import("../src/data/seoKeywords.ts");
  const icons = readFileSync(new URL("../src/app/(site)/content-icons.tsx", import.meta.url), "utf8");
  const guides = readFileSync(new URL("../src/data/toolGuides.ts", import.meta.url), "utf8");
  const nav = readFileSync(new URL("../src/components/tools/DevToolsNav.tsx", import.meta.url), "utf8");
  assert.deepEqual(rows.map((r) => r.slug), ["base64-encode-decode", "url-encode-decode", "jwt-decoder"]);
  for (const row of rows) {
    const tool = toolsList.find((t) => t.slug === row.slug);
    assert.ok(tool, `${row.slug} in src/data/tools.ts`);
    assert.deepEqual([tool.name, tool.description, tool.category, tool.iconName, tool.tags], [row.name, row.description, row.category, row.icon_name, row.tags], row.slug);
    assert.equal(row.category, "Developer");
    assert.match(icons, new RegExp(`^\\s+${row.icon_name},$`, "m"), `${row.icon_name} is a known icon`);
    assert.ok(seoKeywords.some((e) => e.route === `/tools/${row.slug}`), `${row.slug} keyword entry`);
    assert.ok(guides.includes(`route: "/tools/${row.slug}"`), `${row.slug} guide`);
    assert.ok(nav.includes(`"/tools/${row.slug}"`), `${row.slug} in the developer tools nav`);
    assert.ok(existsSync(new URL(`../src/app/(site)/tools/${row.slug}/page.tsx`, import.meta.url)), `${row.slug} page`);
  }
  assert.match(sql, /on conflict \(slug\) do nothing;/);
  assert.doesNotMatch(sql, /\b(update|delete|drop|alter)\b/i);
});
