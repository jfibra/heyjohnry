/**
 * Shade scales from 50 (lightest) to 950 (darkest), like Tailwind's, made in
 * OKLCH so the steps look even. The color itself is kept exactly, at the
 * step nearest its own lightness; the others follow its hue, with less
 * chroma near white and black, fitted into sRGB.
 */
import { normalizeHex } from "../color.ts";
import { hexToOklch, oklchToHex } from "./oklch.ts";

export const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;
export type Step = (typeof STEPS)[number];

/** OKLCH lightness of each step (close to Tailwind v4's palettes). */
const LIGHTNESS = [0.975, 0.945, 0.895, 0.83, 0.74, 0.64, 0.55, 0.47, 0.4, 0.345, 0.26];
/** Share of the chroma at each step. */
const CHROMA = [0.12, 0.25, 0.45, 0.7, 0.9, 1, 1, 0.92, 0.82, 0.72, 0.58];

export interface Shade {
  step: Step;
  hex: string;
}

export function shadeScale(hex: string): { shades: Shade[]; baseStep: Step } {
  const base = normalizeHex(hex) ?? "#000000";
  const { l, c, h } = hexToOklch(base);
  let at = 0;
  LIGHTNESS.forEach((v, i) => Math.abs(v - l) < Math.abs(LIGHTNESS[at] - l) && (at = i));
  const shades = STEPS.map((step, i) => {
    if (i === at) return { step, hex: base };
    const chroma = Math.min(c * 1.2, (c * CHROMA[i]) / CHROMA[at]);
    // Keep the order even when the base sits near a neighbor's lightness.
    const target = i < at ? Math.max(LIGHTNESS[i], l + 0.02 * (at - i)) : Math.min(LIGHTNESS[i], l - 0.02 * (i - at));
    return { step, hex: oklchToHex({ l: target, c: chroma, h }) };
  });
  return { shades, baseStep: STEPS[at] };
}
