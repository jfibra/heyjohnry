/**
 * How a palette looks with color vision deficiency, using the matrices of
 * Machado, Oliveira & Fernandes (2009) at full severity, applied in linear
 * sRGB; achromatopsia shows luminance only.
 */
import { deltaE, hexToLinear, linearToHex, type Vec3 } from "./oklch.ts";

export type Vision = "normal" | "protanopia" | "deuteranopia" | "tritanopia" | "achromatopsia";

export const VISIONS: { id: Vision; label: string; hint: string }[] = [
  { id: "normal", label: "Normal vision", hint: "" },
  { id: "protanopia", label: "Protanopia", hint: "No red cones (about 1% of men)." },
  { id: "deuteranopia", label: "Deuteranopia", hint: "No green cones (about 1% of men); reds and greens look alike." },
  { id: "tritanopia", label: "Tritanopia", hint: "No blue cones (rare); blues and greens, yellows and pinks look alike." },
  { id: "achromatopsia", label: "Achromatopsia", hint: "No color at all (very rare): only lightness tells colors apart." },
];

const MATRICES: Record<"protanopia" | "deuteranopia" | "tritanopia", number[]> = {
  protanopia: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deuteranopia: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritanopia: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
};

export function simulate(hex: string, vision: Vision): string {
  if (vision === "normal") return hex;
  const [r, g, b] = hexToLinear(hex);
  if (vision === "achromatopsia") {
    const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return linearToHex([y, y, y]);
  }
  const m = MATRICES[vision];
  const out: Vec3 = [m[0] * r + m[1] * g + m[2] * b, m[3] * r + m[4] * g + m[5] * b, m[6] * r + m[7] * g + m[8] * b];
  return linearToHex(out);
}

/** Below this OKLab distance two colors are easy to confuse. */
export const CONFUSABLE = 0.08;

/** Pairs (by index) that are distinct with normal vision but easy to confuse with `vision`. */
export function confusedPairs(hexes: string[], vision: Vision): [number, number][] {
  if (vision === "normal") return [];
  const sim = hexes.map((h) => simulate(h, vision));
  const pairs: [number, number][] = [];
  for (let i = 0; i < hexes.length; i++)
    for (let j = i + 1; j < hexes.length; j++)
      if (deltaE(hexes[i], hexes[j]) >= CONFUSABLE && deltaE(sim[i], sim[j]) < CONFUSABLE) pairs.push([i, j]);
  return pairs;
}
