/**
 * Color helpers for the palette generator: hex parsing, HSL conversion,
 * palettes from a base color or an image, and WCAG 2 contrast.
 */

export interface Swatch {
  hex: string;
  name: string;
}

/** "#e40a2d", "E40A2D", "#e0a" → "#E40A2D" / "#EE00AA"; null when invalid. */
export function normalizeHex(input: string): string | null {
  const v = input.trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(v)) {
    return `#${v.split("").map((c) => c + c).join("").toUpperCase()}`;
  }
  if (/^[0-9a-f]{6}$/i.test(v)) return `#${v.toUpperCase()}`;
  return null;
}

export function hexToRgb(hex: string): [number, number, number] {
  const v = (normalizeHex(hex) ?? "#000000").slice(1);
  return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16)) as [number, number, number];
}

export function rgbToHex(r: number, g: number, b: number): string {
  return `#${[r, g, b]
    .map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase()}`;
}

export function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l * 100];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  return [h, s * 100, l * 100];
}

export function hslToHex(h: number, s: number, l: number): string {
  h = ((h % 360) + 360) % 360;
  s = Math.max(0, Math.min(100, s)) / 100;
  l = Math.max(0, Math.min(100, l)) / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return rgbToHex(f(0) * 255, f(8) * 255, f(4) * 255);
}

/**
 * Five colors around a base: a dark shade, the base, an analogous hue
 * (+30°), the complement (+180°) and a light tint.
 */
export function paletteFromHex(hex: string): Swatch[] {
  const [h, s, l] = rgbToHsl(...hexToRgb(hex));
  const base = normalizeHex(hex) ?? hex;
  return [
    { hex: hslToHex(h, Math.min(s, 60), 12), name: "Dark shade" },
    { hex: base, name: "Base" },
    { hex: hslToHex(h + 30, s, l), name: "Analogous (+30°)" },
    { hex: hslToHex(h + 180, s, Math.max(35, Math.min(l, 65))), name: "Complementary" },
    { hex: hslToHex(h, Math.min(s, 70), 93), name: "Light tint" },
  ];
}

/** WCAG 2 relative luminance of a hex color. */
export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2 contrast ratio between two colors (1 to 21). */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Highest WCAG 2 level a ratio passes: AAA / AA for normal text, AA Large for 18pt+ or 14pt bold. */
export function wcagLevel(ratio: number): "AAA" | "AA" | "AA Large" | "Fail" {
  if (ratio >= 7) return "AAA";
  if (ratio >= 4.5) return "AA";
  if (ratio >= 3) return "AA Large";
  return "Fail";
}

/**
 * The `count` dominant colors of an image, most common first. The image is
 * drawn small on a canvas in the browser and its pixels grouped with k-means.
 */
export async function paletteFromImage(file: Blob, count = 5): Promise<Swatch[]> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("This image could not be read."));
      el.src = url;
    });
    const side = 96;
    const scale = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("Canvas is not supported in this browser.");
    ctx.drawImage(img, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;

    const pixels: [number, number, number][] = [];
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 128) continue; // skip transparent pixels
      pixels.push([data[i], data[i + 1], data[i + 2]]);
    }
    if (pixels.length === 0) throw new Error("This image has no visible pixels.");

    const centers = kMeans(pixels, Math.min(count, pixels.length));
    const total = pixels.length;
    return centers
      .sort((a, b) => b.size - a.size)
      .map((c) => ({
        hex: rgbToHex(...c.rgb),
        name: `From image · ${Math.max(1, Math.round((c.size / total) * 100))}%`,
      }));
  } finally {
    URL.revokeObjectURL(url);
  }
}

function dist2(a: number[], b: number[]): number {
  return (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
}

/** k-means with farthest-point seeding (deterministic), 12 iterations. */
function kMeans(pixels: [number, number, number][], k: number): { rgb: [number, number, number]; size: number }[] {
  const centers: number[][] = [pixels[Math.floor(pixels.length / 2)].slice()];
  while (centers.length < k) {
    let best = 0;
    let bestD = -1;
    for (let i = 0; i < pixels.length; i += 3) {
      const d = Math.min(...centers.map((c) => dist2(pixels[i], c)));
      if (d > bestD) {
        bestD = d;
        best = i;
      }
    }
    centers.push(pixels[best].slice());
  }

  let sizes = new Array(k).fill(0);
  for (let iter = 0; iter < 12; iter++) {
    const sums = centers.map(() => [0, 0, 0]);
    sizes = new Array(k).fill(0);
    for (const p of pixels) {
      let ci = 0;
      let cd = Infinity;
      for (let j = 0; j < k; j++) {
        const d = dist2(p, centers[j]);
        if (d < cd) {
          cd = d;
          ci = j;
        }
      }
      sums[ci][0] += p[0];
      sums[ci][1] += p[1];
      sums[ci][2] += p[2];
      sizes[ci]++;
    }
    for (let j = 0; j < k; j++) {
      if (sizes[j]) centers[j] = sums[j].map((v) => v / sizes[j]);
    }
  }
  return centers
    .map((c, j) => ({ rgb: [c[0], c[1], c[2]] as [number, number, number], size: sizes[j] }))
    .filter((c) => c.size > 0);
}

/** CSS named colors (CSS Color Module Level 4), lowercase → hex. */
export const CSS_COLOR_NAMES: Record<string, string> = {
  aliceblue: "#F0F8FF", antiquewhite: "#FAEBD7", aqua: "#00FFFF", aquamarine: "#7FFFD4", azure: "#F0FFFF",
  beige: "#F5F5DC", bisque: "#FFE4C4", black: "#000000", blanchedalmond: "#FFEBCD", blue: "#0000FF",
  blueviolet: "#8A2BE2", brown: "#A52A2A", burlywood: "#DEB887", cadetblue: "#5F9EA0", chartreuse: "#7FFF00",
  chocolate: "#D2691E", coral: "#FF7F50", cornflowerblue: "#6495ED", cornsilk: "#FFF8DC", crimson: "#DC143C",
  cyan: "#00FFFF", darkblue: "#00008B", darkcyan: "#008B8B", darkgoldenrod: "#B8860B", darkgray: "#A9A9A9",
  darkgreen: "#006400", darkgrey: "#A9A9A9", darkkhaki: "#BDB76B", darkmagenta: "#8B008B", darkolivegreen: "#556B2F",
  darkorange: "#FF8C00", darkorchid: "#9932CC", darkred: "#8B0000", darksalmon: "#E9967A", darkseagreen: "#8FBC8F",
  darkslateblue: "#483D8B", darkslategray: "#2F4F4F", darkslategrey: "#2F4F4F", darkturquoise: "#00CED1", darkviolet: "#9400D3",
  deeppink: "#FF1493", deepskyblue: "#00BFFF", dimgray: "#696969", dimgrey: "#696969", dodgerblue: "#1E90FF",
  firebrick: "#B22222", floralwhite: "#FFFAF0", forestgreen: "#228B22", fuchsia: "#FF00FF", gainsboro: "#DCDCDC",
  ghostwhite: "#F8F8FF", gold: "#FFD700", goldenrod: "#DAA520", gray: "#808080", green: "#008000",
  greenyellow: "#ADFF2F", grey: "#808080", honeydew: "#F0FFF0", hotpink: "#FF69B4", indianred: "#CD5C5C",
  indigo: "#4B0082", ivory: "#FFFFF0", khaki: "#F0E68C", lavender: "#E6E6FA", lavenderblush: "#FFF0F5",
  lawngreen: "#7CFC00", lemonchiffon: "#FFFACD", lightblue: "#ADD8E6", lightcoral: "#F08080", lightcyan: "#E0FFFF",
  lightgoldenrodyellow: "#FAFAD2", lightgray: "#D3D3D3", lightgreen: "#90EE90", lightgrey: "#D3D3D3", lightpink: "#FFB6C1",
  lightsalmon: "#FFA07A", lightseagreen: "#20B2AA", lightskyblue: "#87CEFA", lightslategray: "#778899", lightslategrey: "#778899",
  lightsteelblue: "#B0C4DE", lightyellow: "#FFFFE0", lime: "#00FF00", limegreen: "#32CD32", linen: "#FAF0E6",
  magenta: "#FF00FF", maroon: "#800000", mediumaquamarine: "#66CDAA", mediumblue: "#0000CD", mediumorchid: "#BA55D3",
  mediumpurple: "#9370DB", mediumseagreen: "#3CB371", mediumslateblue: "#7B68EE", mediumspringgreen: "#00FA9A", mediumturquoise: "#48D1CC",
  mediumvioletred: "#C71585", midnightblue: "#191970", mintcream: "#F5FFFA", mistyrose: "#FFE4E1", moccasin: "#FFE4B5",
  navajowhite: "#FFDEAD", navy: "#000080", oldlace: "#FDF5E6", olive: "#808000", olivedrab: "#6B8E23",
  orange: "#FFA500", orangered: "#FF4500", orchid: "#DA70D6", palegoldenrod: "#EEE8AA", palegreen: "#98FB98",
  paleturquoise: "#AFEEEE", palevioletred: "#DB7093", papayawhip: "#FFEFD5", peachpuff: "#FFDAB9", peru: "#CD853F",
  pink: "#FFC0CB", plum: "#DDA0DD", powderblue: "#B0E0E6", purple: "#800080", rebeccapurple: "#663399",
  red: "#FF0000", rosybrown: "#BC8F8F", royalblue: "#4169E1", saddlebrown: "#8B4513", salmon: "#FA8072",
  sandybrown: "#F4A460", seagreen: "#2E8B57", seashell: "#FFF5EE", sienna: "#A0522D", silver: "#C0C0C0",
  skyblue: "#87CEEB", slateblue: "#6A5ACD", slategray: "#708090", slategrey: "#708090", snow: "#FFFAFA",
  springgreen: "#00FF7F", steelblue: "#4682B4", tan: "#D2B48C", teal: "#008080", thistle: "#D8BFD8",
  tomato: "#FF6347", turquoise: "#40E0D0", violet: "#EE82EE", wheat: "#F5DEB3", white: "#FFFFFF",
  whitesmoke: "#F5F5F5", yellow: "#FFFF00", yellowgreen: "#9ACD32",
};

export type ParsedColor = { ok: true; hex: string; alpha: number } | { ok: false; error: string };

const NUM = String.raw`[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?`;

/** "50%" → 0.5 of `scale`, "128" → 128; null when not a number. */
function component(value: string, scale: number): number | null {
  const m = new RegExp(`^(${NUM})(%)?$`, "i").exec(value.trim());
  if (!m) return null;
  const n = Number(m[1]);
  return m[2] ? (n / 100) * scale : n;
}

/** Arguments of rgb()/hsl() in comma or space syntax, with an optional alpha after a comma or slash. */
function splitArgs(body: string): { values: string[]; alpha: string | null } | null {
  const trimmed = body.trim();
  if (trimmed.includes(",")) {
    const parts = trimmed.split(",").map((p) => p.trim());
    if (parts.length !== 3 && parts.length !== 4) return null;
    return { values: parts.slice(0, 3), alpha: parts[3] ?? null };
  }
  const [main, alpha, extra] = trimmed.split("/").map((p) => p.trim());
  if (extra !== undefined) return null;
  const values = main.split(/\s+/).filter(Boolean);
  if (values.length !== 3) return null;
  return { values, alpha: alpha ?? null };
}

function parseAlpha(value: string | null): number | null {
  if (value === null) return 1;
  const a = component(value, 1);
  return a === null ? null : Math.max(0, Math.min(1, a));
}

/**
 * Reads a color the way people type it: hex with 3, 4, 6 or 8 digits (with
 * or without #), rgb()/rgba(), hsl()/hsla() and CSS color names. The hex
 * drops the alpha, which is returned separately.
 */
export function parseColor(input: string): ParsedColor {
  const raw = input.trim();
  if (!raw) return { ok: false, error: "Enter a color, like #E40A2D, rgb(228 10 45), hsl(350 92% 47%) or crimson." };
  const lower = raw.toLowerCase();

  if (CSS_COLOR_NAMES[lower]) return { ok: true, hex: CSS_COLOR_NAMES[lower], alpha: 1 };
  if (lower === "transparent") return { ok: true, hex: "#000000", alpha: 0 };

  const hexBody = raw.replace(/^#/, "");
  if (/^[0-9a-f]+$/i.test(hexBody)) {
    let full = hexBody;
    if (full.length === 3 || full.length === 4) full = full.split("").map((c) => c + c).join("");
    if (full.length === 6 || full.length === 8) {
      const alpha = full.length === 8 ? parseInt(full.slice(6), 16) / 255 : 1;
      return { ok: true, hex: `#${full.slice(0, 6).toUpperCase()}`, alpha };
    }
    return { ok: false, error: `A hex color has 3, 4, 6 or 8 digits; "${raw}" has ${hexBody.length}.` };
  }
  if (raw.startsWith("#")) {
    return { ok: false, error: `"${raw}" isn't a hex color: use only 0–9 and A–F, like #E40A2D.` };
  }

  const fn = /^(rgba?|hsla?)\((.*)\)$/i.exec(raw);
  if (fn) {
    const name = fn[1].toLowerCase();
    const args = splitArgs(fn[2]);
    const alpha = args ? parseAlpha(args.alpha) : null;
    if (!args || alpha === null) return { ok: false, error: `Check the numbers in ${name}(): it takes three values and an optional alpha.` };
    if (name.startsWith("rgb")) {
      const rgb = args.values.map((v) => component(v, 255));
      if (rgb.some((v) => v === null)) return { ok: false, error: "rgb() values are numbers from 0 to 255 or percentages." };
      const [r, g, b] = rgb as number[];
      return { ok: true, hex: rgbToHex(r, g, b), alpha };
    }
    const hueMatch = new RegExp(`^(${NUM})(deg)?$`, "i").exec(args.values[0]);
    const h = hueMatch ? Number(hueMatch[1]) : null;
    const s = component(args.values[1], 100);
    const l = component(args.values[2], 100);
    if (h === null || Number.isNaN(h) || s === null || l === null) {
      return { ok: false, error: "hsl() takes a hue in degrees and two percentages, like hsl(350 92% 47%)." };
    }
    return { ok: true, hex: hslToHex(h, s, l), alpha };
  }

  return { ok: false, error: `"${raw}" isn't a color this tool knows. Try #E40A2D, rgb(228 10 45), hsl(350 92% 47%) or a CSS name like crimson.` };
}
