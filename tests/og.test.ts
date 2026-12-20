import { test } from "node:test";
import assert from "node:assert/strict";
import { SIZES, fileName, sizeInfo } from "../src/lib/tools/og/sizes.ts";
import { FONTS } from "../src/lib/tools/og/fonts.ts";
import { TEMPLATES, readable, textContrast, mix } from "../src/lib/tools/og/render.ts";
import { absoluteUrl, buildMetaTags, escapeAttr, hostOf, normalizeHandle } from "../src/lib/tools/og/meta-tags.ts";
import { layoutCard, type Measure } from "../src/lib/tools/og-layout.ts";
import { contrastRatio, normalizeHex } from "../src/lib/tools/color.ts";

test("social sizes match the brief: OG 1200×630, X 1200×675, LinkedIn 1200×627, Pinterest 1000×1500", () => {
  assert.deepEqual(
    SIZES.map((s) => [s.id, s.width, s.height]),
    [
      ["og", 1200, 630],
      ["x", 1200, 675],
      ["linkedin", 1200, 627],
      ["pinterest", 1000, 1500],
    ],
  );
  assert.equal(fileName(sizeInfo("x"), "png"), "x-image-1200x675.png");
  assert.equal(fileName(sizeInfo("pinterest"), "jpg"), "pinterest-pin-1000x1500.jpg");
});

test("at least 8 templates, each with known fonts, valid colors and readable default text", () => {
  assert.ok(TEMPLATES.length >= 8, `${TEMPLATES.length} templates`);
  assert.equal(new Set(TEMPLATES.map((t) => t.id)).size, TEMPLATES.length);
  const fontIds = new Set(FONTS.map((f) => f.id));
  for (const t of TEMPLATES) {
    assert.ok(fontIds.has(t.titleFont) && fontIds.has(t.bodyFont), `${t.id} fonts`);
    for (const c of Object.values(t.colors)) assert.equal(normalizeHex(c), c.toUpperCase(), `${t.id} color ${c}`);
    assert.ok(textContrast(t.id, t.colors) >= 4.5, `${t.id} text contrast ${textContrast(t.id, t.colors).toFixed(2)}`);
    assert.ok(t.overlay >= 0 && t.overlay <= 1);
  }
  // A low-contrast choice is reported.
  assert.ok(textContrast("minimal", { bg: "#FFFFFF", bg2: "#FFFFFF", text: "#BBBBBB", accent: "#2563EB" }) < 4.5);
  // Frame's text sits on its white card, whatever the gradient.
  assert.ok(textContrast("frame", { bg: "#000000", bg2: "#000000", text: "#111827", accent: "#7C3AED" }) > 15);
});

test("accent text is adjusted until it reads at 4.5:1", () => {
  for (const [accent, bg] of [
    ["#22D3EE", "#FFFFFF"],
    ["#1E3A8A", "#0B1020"],
    ["#FACC15", "#F8FAFC"],
    ["#F97316", "#0F172A"],
    ["#777777", "#808080"],
  ]) {
    assert.ok(contrastRatio(readable(accent, bg), bg) >= 4.5, `${accent} on ${bg} → ${readable(accent, bg)}`);
  }
  assert.equal(readable("#2563EB", "#FFFFFF"), "#2563EB", "a readable accent is kept as is");
  assert.equal(mix("#000000", "#FFFFFF", 0.5), "#808080");
});

test("meta tags: escaped values, normalized handle and URLs, image size", () => {
  assert.equal(escapeAttr(`Tom & "Jerry" <3`), "Tom &amp; &quot;Jerry&quot; &lt;3");
  for (const [input, out] of [
    ["@johnry", "@johnry"],
    ["johnry", "@johnry"],
    ["https://x.com/johnry", "@johnry"],
    ["https://twitter.com/john_ry/", "@john_ry"],
    ["not a handle", ""],
    ["@waytoolongusername123", ""],
  ]) {
    assert.equal(normalizeHandle(input), out, input);
  }
  assert.equal(absoluteUrl("example.com/a"), "https://example.com/a");
  assert.equal(absoluteUrl("http://example.com"), "http://example.com");
  assert.equal(hostOf("www.example.com/blog/post"), "example.com");

  const { html, next } = buildMetaTags({
    title: `Tom & "Jerry"`,
    description: "Line one\n  line two",
    pageUrl: "example.com/post",
    imageUrl: "example.com/x-image-1200x675.png",
    width: 1200,
    height: 675,
    siteName: "Example",
    handle: "example",
    alt: "A cat and a mouse",
  });
  assert.match(html, /<meta property="og:title" content="Tom &amp; &quot;Jerry&quot;" \/>/);
  assert.match(html, /<meta property="og:description" content="Line one line two" \/>/);
  assert.match(html, /<meta property="og:url" content="https:\/\/example.com\/post" \/>/);
  assert.match(html, /<meta property="og:image" content="https:\/\/example.com\/x-image-1200x675.png" \/>/);
  assert.match(html, /<meta property="og:image:width" content="1200" \/>/);
  assert.match(html, /<meta property="og:image:height" content="675" \/>/);
  assert.match(html, /<meta name="twitter:card" content="summary_large_image" \/>/);
  assert.match(html, /<meta name="twitter:site" content="@example" \/>/);
  assert.match(next, /openGraph: \{/);
  assert.match(next, /images: \[\{ url: "https:\/\/example.com\/x-image-1200x675.png", width: 1200, height: 675, alt: "A cat and a mouse" \}\]/);
  assert.match(next, /title: "Tom & \\"Jerry\\"",/);
  assert.match(next, /site: "@example",/);

  // Empty optional fields are left out instead of written as empty tags.
  const bare = buildMetaTags({ title: "T", description: "", pageUrl: "", imageUrl: "", width: 1200, height: 630, siteName: "", handle: "", alt: "" });
  assert.doesNotMatch(bare.html, /og:description|og:image|twitter:site|content=""/);
});

test("titles use the largest size that fits: a short title is not shrunk for lines it doesn't need", () => {
  const measure: Measure = (text, size) => Array.from(text).length * size * 0.56;
  const box = { width: 1040, height: 480, padX: 0, top: 210, footer: 0 };
  const short = layoutCard("A short quote", "Someone", box, measure, 1, { titleLines: 4, titleMax: 54, subLines: 1 });
  assert.equal(short.title.fontSize, 54);
  assert.equal(short.title.lines.length, 1);
  const long = layoutCard("word ".repeat(80), "Someone", box, measure, 1, { titleLines: 4, titleMax: 54, titleMin: 26, subLines: 1 });
  assert.ok(long.title.lines.length <= 4 && long.title.truncated);
  assert.ok(long.title.bottom <= long.subtitle.top && long.subtitle.bottom <= long.footerTop);
});
