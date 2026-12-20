/**
 * Color harmonies on the HSL color wheel: each gives five colors around a
 * base color, including the base itself (named "Base").
 */
import { hexToRgb, hslToHex, normalizeHex, paletteFromHex, rgbToHsl, type Swatch } from "../color.ts";

export type Harmony = "balanced" | "complementary" | "analogous" | "triadic" | "tetradic" | "split" | "monochromatic";

export const HARMONIES: { id: Harmony; label: string; hint: string }[] = [
  { id: "balanced", label: "Balanced", hint: "A dark shade, the base, a neighbor (+30°), the complement and a light tint." },
  { id: "complementary", label: "Complementary", hint: "The base and the color opposite it (180°), each with a lighter version, plus a darker base." },
  { id: "analogous", label: "Analogous", hint: "Neighbors on the color wheel, 30° apart: calm and cohesive." },
  { id: "triadic", label: "Triadic", hint: "Three colors evenly spaced (120°), plus a lighter and darker base." },
  { id: "tetradic", label: "Tetradic", hint: "Four colors evenly spaced (90°, a square), plus a lighter base." },
  { id: "split", label: "Split-complementary", hint: "The base and the two colors beside its complement (150° and 210°)." },
  { id: "monochromatic", label: "Monochromatic", hint: "One hue from dark to light." },
];

const lighter = (l: number) => l + (100 - l) * 0.55;
const darker = (l: number) => l * 0.55;

export function harmony(hex: string, mode: Harmony): Swatch[] {
  const base = normalizeHex(hex) ?? "#000000";
  if (mode === "balanced") return paletteFromHex(base);
  const [h, s, l] = rgbToHsl(...hexToRgb(base));
  const at = (dh: number, name: string, light = l): Swatch => ({ hex: hslToHex(h + dh, s, light), name });
  const self = { hex: base, name: "Base" };
  switch (mode) {
    case "complementary":
      return [self, at(0, "Base, lighter", lighter(l)), at(0, "Base, darker", darker(l)), at(180, "Complement (180°)"), at(180, "Complement, lighter", lighter(l))];
    case "analogous":
      return [at(-60, "Analogous (−60°)"), at(-30, "Analogous (−30°)"), self, at(30, "Analogous (+30°)"), at(60, "Analogous (+60°)")];
    case "triadic":
      return [self, at(120, "Triad (+120°)"), at(240, "Triad (+240°)"), at(0, "Base, lighter", lighter(l)), at(0, "Base, darker", darker(l))];
    case "tetradic":
      return [self, at(90, "Square (+90°)"), at(180, "Square (+180°)"), at(270, "Square (+270°)"), at(0, "Base, lighter", lighter(l))];
    case "split":
      return [self, at(150, "Split complement (+150°)"), at(210, "Split complement (+210°)"), at(0, "Base, lighter", lighter(l)), at(0, "Base, darker", darker(l))];
    case "monochromatic": {
      const steps = [15, 33.75, 52.5, 71.25, 90];
      let nearest = 0;
      steps.forEach((v, i) => Math.abs(v - l) < Math.abs(steps[nearest] - l) && (nearest = i));
      return steps.map((v, i) => (i === nearest ? self : { hex: hslToHex(h, s, v), name: v < l ? "Darker" : "Lighter" }));
    }
  }
}

/** A random base color that makes pleasant palettes (not too gray, dark or light). */
export function randomBase(random: () => number = Math.random): string {
  return hslToHex(random() * 360, 45 + random() * 45, 38 + random() * 26);
}
