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

function hexToRgb(hex: string): [number, number, number] {
  const v = (normalizeHex(hex) ?? "#000000").slice(1);
  return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16)) as [number, number, number];
}

function rgbToHex(r: number, g: number, b: number): string {
  return `#${[r, g, b]
    .map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase()}`;
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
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

function hslToHex(h: number, s: number, l: number): string {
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
