/**
 * OKLab / OKLCH (Björn Ottosson, 2020): a color space where equal steps
 * look like equal changes, used for shade scales, hue names and "how
 * different do two colors look" checks.
 */
import { hexToRgb, rgbToHex } from "../color.ts";

export type Vec3 = [number, number, number];

export const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export const fromLinear = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

/** Hex → linear sRGB, 0–1. */
export function hexToLinear(hex: string): Vec3 {
  return hexToRgb(hex).map((v) => toLinear(v / 255)) as Vec3;
}

/** Linear sRGB (clamped to 0–1) → hex. */
export function linearToHex([r, g, b]: Vec3): string {
  const c = (v: number) => fromLinear(Math.max(0, Math.min(1, v))) * 255;
  return rgbToHex(c(r), c(g), c(b));
}

export function linearToOklab([r, g, b]: Vec3): Vec3 {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function oklabToLinear([L, a, b]: Vec3): Vec3 {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

export interface Oklch {
  l: number;
  c: number;
  /** Degrees, 0–360. */
  h: number;
}

export function hexToOklch(hex: string): Oklch {
  const [l, a, b] = linearToOklab(hexToLinear(hex));
  const h = (Math.atan2(b, a) * 180) / Math.PI;
  return { l, c: Math.hypot(a, b), h: (h + 360) % 360 };
}

const inGamut = ([r, g, b]: Vec3, eps = 1e-4) => [r, g, b].every((v) => v >= -eps && v <= 1 + eps);

function lchToLinear({ l, c, h }: Oklch): Vec3 {
  const rad = (h * Math.PI) / 180;
  return oklabToLinear([l, c * Math.cos(rad), c * Math.sin(rad)]);
}

/** OKLCH → hex, lowering the chroma (keeping lightness and hue) until it fits in sRGB. */
export function oklchToHex(color: Oklch): string {
  if (inGamut(lchToLinear(color))) return linearToHex(lchToLinear(color));
  let lo = 0;
  let hi = color.c;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (inGamut(lchToLinear({ ...color, c: mid }))) lo = mid;
    else hi = mid;
  }
  return linearToHex(lchToLinear({ ...color, c: lo }));
}

/** How different two colors look: distance in OKLab (0.02 is barely visible; under 0.08 is easy to confuse). */
export function deltaE(a: string, b: string): number {
  const p = linearToOklab(hexToLinear(a));
  const q = linearToOklab(hexToLinear(b));
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}
