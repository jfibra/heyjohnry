import { test } from "node:test";
import assert from "node:assert/strict";
import { hexToRgb, hexToRgb as rgb, rgbToHsl } from "../src/lib/tools/color.ts";
import { deltaE, hexToOklch, oklchToHex, hexToLinear } from "../src/lib/tools/palette/oklch.ts";
import { harmony, randomBase, HARMONIES } from "../src/lib/tools/palette/harmony.ts";
import { shadeScale, STEPS } from "../src/lib/tools/palette/shades.ts";
import { simulate, confusedPairs, VISIONS } from "../src/lib/tools/palette/vision.ts";
import { exportPalette, hueName, readShareQuery, shareQuery, slugName, tokenNames, type PaletteColor } from "../src/lib/tools/palette/export.ts";

const hue = (hex: string) => rgbToHsl(...hexToRgb(hex))[0];
const hueGap = (a: string, b: string) => {
  const d = Math.abs(hue(a) - hue(b)) % 360;
  return Math.round(Math.min(d, 360 - d));
};

test("OKLCH conversions match known values", () => {
  const white = hexToOklch("#FFFFFF");
  assert.ok(Math.abs(white.l - 1) < 1e-6 && white.c < 1e-6);
  const blue = hexToOklch("#3B82F6"); // Tailwind v3 blue-500: oklch(62.3% 0.188 259.8)
  assert.ok(Math.abs(blue.l - 0.623) < 0.001 && Math.abs(blue.c - 0.188) < 0.001 && Math.abs(blue.h - 259.8) < 0.1);
  // Round trip, and out-of-gamut colors are brought into sRGB.
  assert.equal(oklchToHex(hexToOklch("#E40A2D")), "#E40A2D");
  assert.match(oklchToHex({ l: 0.7, c: 0.4, h: 140 }), /^#[0-9A-F]{6}$/);
  assert.equal(deltaE("#123456", "#123456"), 0);
  assert.ok(deltaE("#000000", "#FFFFFF") > 0.99);
});

test("harmonies: the base is kept and the other hues sit at the right angles", () => {
  const base = "#E40A2D";
  const pick = (mode: Parameters<typeof harmony>[1]) => harmony(base, mode);
  for (const { id } of HARMONIES) {
    const p = pick(id);
    assert.equal(p.length, 5, id);
    assert.ok(p.some((s) => s.hex === base), `${id} keeps the base`);
    for (const s of p) assert.match(s.hex, /^#[0-9A-F]{6}$/);
  }
  const named = (mode: Parameters<typeof harmony>[1], name: string) => pick(mode).find((s) => s.name.startsWith(name))!.hex;
  assert.equal(hueGap(base, named("complementary", "Complement (180°)")), 180);
  assert.equal(hueGap(base, named("triadic", "Triad (+120°)")), 120);
  assert.equal(hueGap(base, named("triadic", "Triad (+240°)")), 120);
  assert.equal(hueGap(base, named("tetradic", "Square (+90°)")), 90);
  assert.equal(hueGap(base, named("tetradic", "Square (+180°)")), 180);
  assert.equal(hueGap(base, named("split", "Split complement (+150°)")), 150);
  assert.deepEqual(pick("analogous").map((s) => hueGap(base, s.hex)), [60, 30, 0, 30, 60]);
  // Monochromatic: one hue, dark to light.
  const mono = harmony("#3B82F6", "monochromatic");
  const lights = mono.map((s) => hexToOklch(s.hex).l);
  assert.deepEqual([...lights].sort((a, b) => a - b), lights);
  for (const s of mono) assert.ok(hueGap("#3B82F6", s.hex) <= 1, s.hex);
  // Random bases are colorful enough to build on.
  let seed = 1;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < 50; i++) assert.ok(hexToOklch(randomBase(rand)).c > 0.05);
});

test("shade scales: 11 steps, light to dark, with the color itself at its nearest step", () => {
  const { shades, baseStep } = shadeScale("#3B82F6");
  assert.deepEqual(shades.map((s) => s.step), [...STEPS]);
  assert.equal(baseStep, 500);
  assert.equal(shades.find((s) => s.step === 500)!.hex, "#3B82F6");
  for (const hex of ["#3B82F6", "#E40A2D", "#22C55E", "#F59E0B", "#080C14", "#FAFAFA", "#808080", "#FFFF00"]) {
    const scale = shadeScale(hex);
    const ls = scale.shades.map((s) => hexToOklch(s.hex).l);
    for (let i = 1; i < ls.length; i++) assert.ok(ls[i] < ls[i - 1], `${hex}: step ${scale.shades[i].step} darker than ${scale.shades[i - 1].step}`);
    assert.ok(scale.shades.some((s) => s.hex === hex), `${hex} is in its own scale`);
    assert.equal(new Set(scale.shades.map((s) => s.hex)).size, 11, `${hex}: 11 different shades`);
  }
  assert.equal(shadeScale("#080C14").baseStep, 950);
  assert.equal(shadeScale("#FAFAFA").baseStep, 50);
});

test("color vision: white and grays stay put; reds and greens collapse for deuteranopia", () => {
  for (const v of VISIONS) {
    assert.equal(simulate("#FFFFFF", v.id), "#FFFFFF", v.id);
    assert.equal(simulate("#000000", v.id), "#000000", v.id);
  }
  const gray = simulate("#3B82F6", "achromatopsia");
  const [r, g, b] = rgb(gray);
  assert.ok(r === g && g === b);
  // Same luminance as the original.
  const lin = hexToLinear("#3B82F6");
  const y = 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  assert.ok(Math.abs(hexToLinear(gray)[0] - y) < 0.005);
  assert.equal(simulate("#3B82F6", "normal"), "#3B82F6");

  const palette = ["#E53935", "#43A047", "#1E88E5"];
  assert.deepEqual(confusedPairs(palette, "deuteranopia"), [[0, 1]]);
  assert.deepEqual(confusedPairs(palette, "normal"), []);
  // Two colors that already look alike aren't reported as a color vision problem.
  assert.deepEqual(confusedPairs(["#E53935", "#E53936"], "protanopia"), []);
});

test("token names from hues, slugged and unique", () => {
  assert.equal(hueName("#3B82F6"), "blue");
  assert.equal(hueName("#EF4444"), "red");
  assert.equal(hueName("#22C55E"), "green");
  assert.equal(hueName("#F59E0B"), "amber");
  assert.equal(hueName("#8B5CF6"), "violet");
  assert.equal(hueName("#EC4899"), "pink");
  assert.equal(hueName("#06B6D4"), "cyan");
  assert.equal(hueName("#808080"), "gray");
  assert.equal(hueName("#080C14"), "gray");
  assert.equal(slugName("  Brand Primary!! "), "brand-primary");
  assert.equal(slugName("Café_Au Lait"), "cafe-au-lait");
  assert.equal(slugName("***"), "color");
  assert.deepEqual(tokenNames(["blue", "Blue", "red", "blue"]), ["blue", "blue-2", "red", "blue-3"]);
});

const PALETTE: PaletteColor[] = [
  { name: "brand", hex: "#3B82F6" },
  { name: "accent", hex: "#E40A2D" },
];

test("exports: CSS, Tailwind v4 and v3, SCSS and JSON tokens, with and without shades", () => {
  assert.equal(exportPalette(PALETTE, "css", false), ":root {\n  --color-brand: #3b82f6;\n  --color-accent: #e40a2d;\n}\n");
  const v4 = exportPalette(PALETTE, "tailwind4", true);
  assert.match(v4, /^\/\* In your main CSS file, after @import "tailwindcss"; \*\/\n@theme \{\n/);
  assert.match(v4, /  --color-brand-500: #3b82f6;\n/);
  assert.match(v4, /  --color-accent-600: #e40a2d;\n/);
  assert.equal(v4.match(/--color-/g)!.length, 22);

  const v3 = exportPalette(PALETTE, "tailwind3", true);
  const config = new Function("module", `${v3}; return module.exports;`)({}) as { theme: { extend: { colors: Record<string, Record<string, string>> } } };
  assert.equal(config.theme.extend.colors.brand[500], "#3b82f6");
  assert.equal(config.theme.extend.colors.brand.DEFAULT, "#3b82f6");
  assert.equal(Object.keys(config.theme.extend.colors.accent).length, 12);
  const flat = new Function("module", `${exportPalette(PALETTE, "tailwind3", false)}; return module.exports;`)({}) as { theme: { extend: { colors: Record<string, string> } } };
  assert.deepEqual(flat.theme.extend.colors, { brand: "#3b82f6", accent: "#e40a2d" });

  const scss = exportPalette(PALETTE, "scss", true);
  assert.match(scss, /^\$brand-50: #[0-9a-f]{6};/);
  assert.match(scss, /\$palette: \(\n  "brand": \(\n    50: \$brand-50,/);
  assert.equal(exportPalette(PALETTE, "scss", false), '$brand: #3b82f6;\n$accent: #e40a2d;\n\n$palette: (\n  "brand": $brand,\n  "accent": $accent,\n);\n');

  const tokens = JSON.parse(exportPalette(PALETTE, "json", true));
  assert.deepEqual(tokens.color.brand["500"], { $type: "color", $value: "#3b82f6" });
  assert.equal(Object.keys(tokens.color.accent).length, 11);
  assert.deepEqual(JSON.parse(exportPalette(PALETTE, "json", false)), {
    color: { brand: { $type: "color", $value: "#3b82f6" }, accent: { $type: "color", $value: "#e40a2d" } },
  });
  // Repeated names stay separate.
  assert.match(exportPalette([{ name: "Blue", hex: "#3B82F6" }, { name: "blue", hex: "#1E88E5" }], "css", false), /--color-blue: #3b82f6;\n  --color-blue-2: #1e88e5;/);
});

test("share links round-trip and ignore bad input", () => {
  const query = shareQuery(PALETTE, "triadic");
  assert.equal(query, "?colors=3b82f6-e40a2d&names=brand.accent&harmony=triadic");
  assert.deepEqual(readShareQuery(query), { colors: [{ hex: "#3B82F6", name: "brand" }, { hex: "#E40A2D", name: "accent" }], harmony: "triadic" });
  assert.deepEqual(readShareQuery("?colors=zzz-12-ff0000&harmony=nope"), { colors: [{ hex: "#FF0000", name: "red" }], harmony: "balanced" });
  assert.equal(readShareQuery("?colors="), null);
  assert.equal(readShareQuery(""), null);
  assert.equal(readShareQuery("?colors=" + Array(9).fill("ffffff").join("-"))!.colors.length, 5);
  assert.equal(shareQuery(PALETTE, "balanced"), "?colors=3b82f6-e40a2d&names=brand.accent");
});
