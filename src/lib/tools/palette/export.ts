/**
 * Palette names and code exports: CSS custom properties, Tailwind v4
 * @theme, a Tailwind v3 config, SCSS and design tokens (W3C Design Tokens
 * format, JSON), with or without the 50–950 shade scales; plus the share
 * link (?colors=…).
 */
import { normalizeHex } from "../color.ts";
import { hexToOklch } from "./oklch.ts";
import { HARMONIES, type Harmony } from "./harmony.ts";
import { shadeScale } from "./shades.ts";

/** Hue names, at Tailwind v4's OKLCH hues. */
const HUES: [string, number][] = [
  ["red", 25], ["orange", 47], ["amber", 70], ["yellow", 90], ["lime", 128], ["green", 150], ["emerald", 163], ["teal", 183],
  ["cyan", 212], ["sky", 237], ["blue", 260], ["indigo", 277], ["violet", 293], ["purple", 305], ["fuchsia", 322], ["pink", 350], ["rose", 10],
];

/** A token name from a color's hue ("blue", "rose"; "gray" for colors with little chroma). */
export function hueName(hex: string): string {
  const { c, h } = hexToOklch(hex);
  if (c < 0.035) return "gray";
  let best = HUES[0];
  const dist = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
  for (const entry of HUES) if (dist(entry[1], h) < dist(best[1], h)) best = entry;
  return best[0];
}

/** Makes a name safe for CSS, SCSS and JS keys: lowercase letters, digits and dashes. */
export function slugName(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .replace(/[\s_]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "") || "color"
  );
}

/** Token names for a palette: slugged, with "-2", "-3" added to repeats. */
export function tokenNames(names: string[]): string[] {
  const seen = new Map<string, number>();
  return names.map((n) => {
    const base = slugName(n);
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    return count === 1 ? base : `${base}-${count}`;
  });
}

export interface PaletteColor {
  name: string;
  hex: string;
}

export type ExportFormat = "css" | "tailwind4" | "tailwind3" | "scss" | "json";

export const EXPORTS: { id: ExportFormat; label: string; file: string }[] = [
  { id: "css", label: "CSS variables", file: "palette.css" },
  { id: "tailwind4", label: "Tailwind v4", file: "theme.css" },
  { id: "tailwind3", label: "Tailwind v3", file: "tailwind.config.js" },
  { id: "scss", label: "SCSS", file: "_palette.scss" },
  { id: "json", label: "JSON tokens", file: "palette.tokens.json" },
];

/** Each color with its token name and, with shades, its 50–950 scale. */
function entries(colors: PaletteColor[], shades: boolean) {
  const names = tokenNames(colors.map((c) => c.name));
  return colors.map((c, i) => ({ name: names[i], hex: c.hex, scale: shades ? shadeScale(c.hex).shades : [] }));
}

const lower = (hex: string) => hex.toLowerCase();

export function exportPalette(colors: PaletteColor[], format: ExportFormat, shades: boolean): string {
  const list = entries(colors, shades);
  const vars = (prefix: string) =>
    list.flatMap((e) => (shades ? e.scale.map((s) => `  ${prefix}${e.name}-${s.step}: ${lower(s.hex)};`) : [`  ${prefix}${e.name}: ${lower(e.hex)};`]));
  switch (format) {
    case "css":
      return `:root {\n${vars("--color-").join("\n")}\n}\n`;
    case "tailwind4":
      return `/* In your main CSS file, after @import "tailwindcss"; */\n@theme {\n${vars("--color-").join("\n")}\n}\n`;
    case "tailwind3": {
      const body = list
        .map((e) =>
          shades
            ? `        "${e.name}": {\n${e.scale.map((s) => `          ${s.step}: "${lower(s.hex)}",`).join("\n")}\n          DEFAULT: "${lower(e.hex)}",\n        },`
            : `        "${e.name}": "${lower(e.hex)}",`
        )
        .join("\n");
      return `/** @type {import('tailwindcss').Config} */\nmodule.exports = {\n  theme: {\n    extend: {\n      colors: {\n${body}\n      },\n    },\n  },\n};\n`;
    }
    case "scss": {
      const lines = list.flatMap((e) => (shades ? e.scale.map((s) => `$${e.name}-${s.step}: ${lower(s.hex)};`) : [`$${e.name}: ${lower(e.hex)};`]));
      const map = list
        .map((e) => (shades ? `  "${e.name}": (\n${e.scale.map((s) => `    ${s.step}: $${e.name}-${s.step},`).join("\n")}\n  ),` : `  "${e.name}": $${e.name},`))
        .join("\n");
      return `${lines.join("\n")}\n\n$palette: (\n${map}\n);\n`;
    }
    case "json": {
      const token = (hex: string) => ({ $type: "color", $value: lower(hex) });
      const color = Object.fromEntries(
        list.map((e) => [e.name, shades ? Object.fromEntries(e.scale.map((s) => [String(s.step), token(s.hex)])) : token(e.hex)])
      );
      return `${JSON.stringify({ color }, null, 2)}\n`;
    }
  }
}

/** The share link's query: ?colors=080c14-3b82f6&names=…&harmony=triadic */
export function shareQuery(colors: PaletteColor[], harmony: Harmony): string {
  const params = new URLSearchParams();
  params.set("colors", colors.map((c) => c.hex.replace("#", "").toLowerCase()).join("-"));
  params.set("names", colors.map((c) => slugName(c.name)).join("."));
  if (harmony !== "balanced") params.set("harmony", harmony);
  return `?${params.toString()}`;
}

/** Reads a share link's query; null when it has no valid colors. At most `max` colors. */
export function readShareQuery(search: string, max = 5): { colors: PaletteColor[]; harmony: Harmony } | null {
  const params = new URLSearchParams(search);
  const hexes = (params.get("colors") ?? "")
    .split(/[-,\s]+/)
    .map((v) => normalizeHex(v))
    .filter((v): v is string => !!v)
    .slice(0, max);
  if (!hexes.length) return null;
  const names = (params.get("names") ?? "").split(".");
  const h = params.get("harmony");
  return {
    colors: hexes.map((hex, i) => ({ hex, name: names[i] ? slugName(names[i]) : hueName(hex) })),
    harmony: HARMONIES.some((x) => x.id === h) ? (h as Harmony) : "balanced",
  };
}
