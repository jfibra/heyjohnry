import { test } from "node:test";
import assert from "node:assert/strict";
import { buildIco, buildManifest, buildSvg, graphemes, htmlSnippet, readIcoDirectory } from "../src/lib/tools/favicon.ts";

const fakePng = (n: number, fill: number) => Uint8Array.from({ length: n }, () => fill);

test("buildIco packs 16, 32 and 48 px PNGs with a valid directory", () => {
  const images = [
    { size: 16, png: fakePng(70, 1) },
    { size: 32, png: fakePng(120, 2) },
    { size: 48, png: fakePng(200, 3) },
  ];
  const ico = buildIco(images);
  assert.deepEqual(Array.from(ico.slice(0, 6)), [0, 0, 1, 0, 3, 0]);
  const dir = readIcoDirectory(ico);
  assert.deepEqual(dir.map((d) => d.size), [16, 32, 48]);
  assert.equal(dir[0].offset, 6 + 16 * 3);
  for (const [i, d] of dir.entries()) {
    assert.equal(d.bytes, images[i].png.length);
    assert.deepEqual(Array.from(ico.slice(d.offset, d.offset + d.bytes)), Array.from(images[i].png));
  }
  assert.equal(ico.length, 6 + 48 + 70 + 120 + 200);
  assert.equal(readIcoDirectory(buildIco([{ size: 256, png: fakePng(4, 9) }]))[0].size, 256);
  assert.throws(() => buildIco([]));
  assert.throws(() => buildIco([{ size: 300, png: fakePng(1, 1) }]));
});

test("the SVG favicon has a dark-mode variant and escapes the text", () => {
  const svg = buildSvg({
    text: "A<&",
    isEmoji: false,
    font: "serif",
    shape: "rounded",
    light: { background: "#3b82f6", foreground: "#ffffff" },
    dark: { background: "#1e293b", foreground: "#93c5fd" },
  });
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 100 100">/);
  assert.match(svg, /\.bg\{fill:#3b82f6\}\.fg\{fill:#ffffff\}/);
  assert.match(svg, /@media \(prefers-color-scheme:dark\)\{\.bg\{fill:#1e293b\}\.fg\{fill:#93c5fd\}\}/);
  assert.match(svg, /<rect class="bg" width="100" height="100" rx="22"\/>/);
  assert.match(svg, />A&lt;&amp;<\/text>/);
  assert.match(svg, /font-family="Georgia, &apos;Times New Roman&apos;, Times, serif"/);
  const transparent = buildSvg({ text: "🚀", isEmoji: true, font: "sans", shape: "circle", light: { background: null, foreground: "#000000" }, dark: { background: null, foreground: "#ffffff" } });
  assert.match(transparent, /\.bg\{fill:none\}/);
  assert.match(transparent, /<circle class="bg"/);
  // Bad color values never reach the CSS.
  assert.match(buildSvg({ text: "x", isEmoji: false, font: "sans", shape: "square", light: { background: "red;}</style><script>", foreground: "#fff" }, dark: { background: null, foreground: "#000000" } }), /\.bg\{fill:none\}\.fg\{fill:none\}/);
});

test("letters are capped at 3 characters and an emoji with modifiers counts as one", () => {
  assert.deepEqual(graphemes("👩‍💻ab"), ["👩‍💻", "a", "b"]);
  const svg = buildSvg({ text: "ABCDE", isEmoji: false, font: "sans", shape: "square", light: { background: "#000000", foreground: "#ffffff" }, dark: { background: "#000000", foreground: "#ffffff" } });
  assert.match(svg, />ABC<\/text>/);
});

test("the manifest lists the 192, 512 and maskable icons", () => {
  const m = JSON.parse(buildManifest({ name: "Acme Studio Website", themeColor: "#3b82f6", backgroundColor: "#ffffff" }));
  assert.equal(m.name, "Acme Studio Website");
  assert.equal(m.short_name, "Acme Studio");
  assert.deepEqual(m.icons.map((i: { src: string }) => i.src), ["/icon-192.png", "/icon-512.png", "/icon-512-maskable.png"]);
  assert.equal(m.icons[2].purpose, "maskable");
  assert.equal(m.theme_color, "#3b82f6");
  assert.equal(JSON.parse(buildManifest({ name: "", themeColor: "bad", backgroundColor: "#000000" })).theme_color, "#ffffff");
});

test("the HTML snippet is the modern set", () => {
  assert.equal(
    htmlSnippet(true),
    '<link rel="icon" href="/favicon.ico" sizes="32x32">\n<link rel="icon" href="/favicon.svg" type="image/svg+xml">\n<link rel="apple-touch-icon" href="/apple-touch-icon.png">\n<link rel="manifest" href="/site.webmanifest">',
  );
  assert.doesNotMatch(htmlSnippet(false), /favicon\.svg/);
});
