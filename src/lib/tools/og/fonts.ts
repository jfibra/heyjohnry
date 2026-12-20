/**
 * Fonts for the OG image generator. The files are Google Fonts, self-hosted
 * by next/font (see the tool's fonts.ts), so choosing one sends no request
 * to Google; each is downloaded only when it is first chosen.
 */

export type FontId =
  | "system"
  | "inter"
  | "poppins"
  | "montserrat"
  | "dm-sans"
  | "space-grotesk"
  | "playfair"
  | "lora"
  | "roboto-slab"
  | "oswald"
  | "bebas"
  | "archivo-black"
  | "jetbrains"
  | "caveat";

export interface FontInfo {
  id: FontId;
  label: string;
  group: "Sans serif" | "Serif" | "Display" | "Monospace" | "Handwriting";
  /** Weight used for headlines (and bold text). */
  bold: number;
  /** Weight used for body text. */
  regular: number;
}

export const FONTS: FontInfo[] = [
  { id: "system", label: "System UI (no download)", group: "Sans serif", bold: 700, regular: 400 },
  { id: "inter", label: "Inter", group: "Sans serif", bold: 800, regular: 400 },
  { id: "poppins", label: "Poppins", group: "Sans serif", bold: 700, regular: 400 },
  { id: "montserrat", label: "Montserrat", group: "Sans serif", bold: 800, regular: 400 },
  { id: "dm-sans", label: "DM Sans", group: "Sans serif", bold: 700, regular: 400 },
  { id: "space-grotesk", label: "Space Grotesk", group: "Sans serif", bold: 700, regular: 400 },
  { id: "playfair", label: "Playfair Display", group: "Serif", bold: 700, regular: 400 },
  { id: "lora", label: "Lora", group: "Serif", bold: 700, regular: 400 },
  { id: "roboto-slab", label: "Roboto Slab", group: "Serif", bold: 700, regular: 400 },
  { id: "oswald", label: "Oswald", group: "Display", bold: 600, regular: 400 },
  { id: "bebas", label: "Bebas Neue", group: "Display", bold: 400, regular: 400 },
  { id: "archivo-black", label: "Archivo Black", group: "Display", bold: 400, regular: 400 },
  { id: "jetbrains", label: "JetBrains Mono", group: "Monospace", bold: 700, regular: 400 },
  { id: "caveat", label: "Caveat", group: "Handwriting", bold: 700, regular: 400 },
];

export const fontInfo = (id: FontId): FontInfo => FONTS.find((f) => f.id === id) ?? FONTS[0];

/** The system font stack, also the fallback after every web font. */
export const SYSTEM_SANS = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
