/**
 * Smaller PNGs by reducing the number of colors (a "lossy" PNG), with
 * UPNG.js (MIT). Photos and screenshots often look the same with 256 colors
 * or fewer, and a palette PNG is usually far smaller. Transparency is kept.
 */
import UPNG from "upng-js";

/**
 * Quality (0.1–0.95, like JPEG) → number of colors (2–256). The square root
 * keeps the upper half of the scale near 256 colors, where most images
 * still look right.
 */
export function colorsForQuality(quality: number): number {
  const t = Math.min(1, Math.max(0, (quality - 0.1) / 0.85));
  return Math.max(2, Math.min(256, Math.round(2 ** (1 + 7 * Math.sqrt(t)))));
}

/** RGBA pixels → a PNG with at most `colors` colors. */
export function encodePngColors(rgba: Uint8ClampedArray | Uint8Array, width: number, height: number, colors: number): Uint8Array {
  const copy = new Uint8Array(rgba.length);
  copy.set(rgba);
  return new Uint8Array(UPNG.encode([copy.buffer], width, height, Math.max(2, Math.min(256, Math.round(colors)))));
}
