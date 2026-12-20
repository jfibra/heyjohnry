/**
 * QR code design settings: defaults, templates, contrast checks and the
 * "Save my style" format. Pure, so it runs in the browser, on the server and
 * in the Node tests.
 */
import {
  DOT_STYLES,
  MARKER_BORDER_STYLES,
  MARKER_CENTER_STYLES,
  type DotStyle,
  type MarkerBorderStyle,
  type MarkerCenterStyle,
} from "./shapes.ts";
import { isIconId, type IconId } from "./icons.ts";

export type Ecc = "L" | "M" | "Q" | "H";
export const ECC_LEVELS: readonly Ecc[] = ["L", "M", "Q", "H"];
export const ECC_LABELS: Record<Ecc, string> = { L: "Low (7%)", M: "Medium (15%)", Q: "Quartile (25%)", H: "High (30%)" };

export type FillType = "solid" | "linear" | "radial";
export interface Fill {
  type: FillType;
  /** The solid color, or the gradient's first stop. */
  color: string;
  /** The gradient's second stop. */
  color2: string;
  /** Linear gradients: 0 = left to right, 90 = top to bottom. */
  angle: number;
}

export const IMAGE_BACKDROPS = ["none", "square", "rounded", "circle"] as const;
export type ImageBackdrop = (typeof IMAGE_BACKDROPS)[number];

export const FRAME_STYLES = ["none", "box-bottom", "box-top", "bubble", "ticket", "badge", "phone", "banner"] as const;
export type FrameStyle = (typeof FRAME_STYLES)[number];
export const FRAME_LABELS: Record<FrameStyle, string> = {
  none: "No frame",
  "box-bottom": "Box, label below",
  "box-top": "Box, label above",
  bubble: "Speech bubble",
  ticket: "Ticket",
  badge: "Rounded badge",
  phone: "Phone",
  banner: "Banner",
};
export const FRAME_FONTS = ["sans", "serif", "mono"] as const;
export type FrameFont = (typeof FRAME_FONTS)[number];
export const FRAME_FONT_LABELS: Record<FrameFont, string> = { sans: "Sans", serif: "Serif", mono: "Mono" };
/** System fonts only: an SVG drawn as an image (PNG export) can't use the page's web fonts, and PDFs map these to Helvetica, Times and Courier. */
export const FRAME_FONT_FAMILIES: Record<FrameFont, string> = {
  sans: "Arial, Helvetica, sans-serif",
  serif: "Georgia, 'Times New Roman', serif",
  mono: "'Courier New', Courier, monospace",
};
export const FRAME_TEXT_SIZES = ["s", "m", "l"] as const;
export type FrameTextSize = (typeof FRAME_TEXT_SIZES)[number];
export const FRAME_TEXT_SIZE_LABELS: Record<FrameTextSize, string> = { s: "Small", m: "Medium", l: "Large" };
export const FRAME_TEXT_MAX = 30;
export const CTA_PRESETS = ["Scan me", "Scan for menu", "Scan to pay", "Scan for Wi-Fi", "Scan to connect"] as const;

export interface ImageSettings {
  /** Share of the code's width, 10–30%. */
  size: number;
  /** Space around the image, 0–10 px at 512 px. */
  padding: number;
  backdrop: ImageBackdrop;
  /** null: the code's background color (white when that is transparent). */
  backdropColor: string | null;
  clearDots: boolean;
}

export interface FrameSettings {
  style: FrameStyle;
  text: string;
  color: string;
  textColor: string;
  font: FrameFont;
  textSize: FrameTextSize;
}

export interface QrDesign {
  dots: DotStyle;
  markerBorder: MarkerBorderStyle;
  markerCenter: MarkerCenterStyle;
  /** Quiet zone in modules, 0–10. */
  margin: number;
  /** The level chosen; an image forces H while it's there (see effectiveEcc). */
  ecc: Ecc;
  dotsFill: Fill;
  markersSameAsDots: boolean;
  markerBorderColor: string;
  markerCenterColor: string;
  background: string;
  transparent: boolean;
  image: ImageSettings;
  frame: FrameSettings;
}

/** A center image: one of the built-in icons, or an upload already redrawn as a PNG. */
export type CenterImage = { kind: "icon"; id: IconId } | { kind: "upload"; dataUrl: string; width: number; height: number };

export const DEFAULT_DESIGN: QrDesign = {
  dots: "square",
  markerBorder: "square",
  markerCenter: "square",
  margin: 4,
  ecc: "M",
  dotsFill: { type: "solid", color: "#000000", color2: "#e40a2d", angle: 45 },
  markersSameAsDots: true,
  markerBorderColor: "#000000",
  markerCenterColor: "#000000",
  background: "#ffffff",
  transparent: false,
  image: { size: 20, padding: 4, backdrop: "rounded", backdropColor: null, clearDots: true },
  frame: { style: "none", text: "Scan me", color: "#111111", textColor: "#ffffff", font: "sans", textSize: "m" },
};

export const effectiveEcc = (design: QrDesign, image: CenterImage | null): Ecc => (image ? "H" : design.ecc);

// ---------------------------------------------------------------- templates

type TemplateLook = Pick<QrDesign, "dots" | "markerBorder" | "markerCenter" | "dotsFill" | "markersSameAsDots" | "markerBorderColor" | "markerCenterColor" | "background">;

const solid = (color: string): Fill => ({ type: "solid", color, color2: color, angle: 45 });

export const TEMPLATES = {
  classic: { label: "Classic", look: { dots: "square", markerBorder: "square", markerCenter: "square", dotsFill: solid("#000000"), markersSameAsDots: true, markerBorderColor: "#000000", markerCenterColor: "#000000", background: "#ffffff" } },
  soft: { label: "Soft", look: { dots: "rounded", markerBorder: "rounded", markerCenter: "rounded", dotsFill: solid("#1f2937"), markersSameAsDots: true, markerBorderColor: "#1f2937", markerCenterColor: "#1f2937", background: "#ffffff" } },
  bubbles: { label: "Bubbles", look: { dots: "dots", markerBorder: "circle", markerCenter: "circle", dotsFill: solid("#4c1d95"), markersSameAsDots: true, markerBorderColor: "#4c1d95", markerCenterColor: "#4c1d95", background: "#ffffff" } },
  elegant: { label: "Elegant", look: { dots: "classy-rounded", markerBorder: "extra-rounded", markerCenter: "rounded", dotsFill: solid("#1e293b"), markersSameAsDots: false, markerBorderColor: "#1e293b", markerCenterColor: "#7c2d12", background: "#fffdf7" } },
  "brand-red": { label: "Brand red", look: { dots: "extra-rounded", markerBorder: "rounded", markerCenter: "circle", dotsFill: solid("#c8102e"), markersSameAsDots: false, markerBorderColor: "#111111", markerCenterColor: "#c8102e", background: "#ffffff" } },
  night: { label: "Night", look: { dots: "classy", markerBorder: "extra-rounded", markerCenter: "circle", dotsFill: { type: "linear", color: "#0f172a", color2: "#3730a3", angle: 45 }, markersSameAsDots: true, markerBorderColor: "#0f172a", markerCenterColor: "#0f172a", background: "#eef2ff" } },
  ocean: { label: "Ocean", look: { dots: "rounded", markerBorder: "extra-rounded", markerCenter: "rounded", dotsFill: { type: "radial", color: "#0c4a6e", color2: "#0e7490", angle: 0 }, markersSameAsDots: false, markerBorderColor: "#0c4a6e", markerCenterColor: "#0e7490", background: "#f0f9ff" } },
  minimal: { label: "Minimal", look: { dots: "dots", markerBorder: "rounded", markerCenter: "square", dotsFill: solid("#111111"), markersSameAsDots: true, markerBorderColor: "#111111", markerCenterColor: "#111111", background: "#ffffff" } },
} as const satisfies Record<string, { label: string; look: TemplateLook }>;

export type TemplateId = keyof typeof TEMPLATES;
export const TEMPLATE_IDS = Object.keys(TEMPLATES) as TemplateId[];
export const isTemplateId = (v: unknown): v is TemplateId => typeof v === "string" && Object.prototype.hasOwnProperty.call(TEMPLATES, v);

/** Fills in every shape and color setting; the quiet zone, error correction, image and frame are kept. */
export function applyTemplate(design: QrDesign, id: TemplateId): QrDesign {
  const look = TEMPLATES[id].look;
  return { ...design, ...look, dotsFill: { ...look.dotsFill }, transparent: false };
}

export const resetStyleTab = (d: QrDesign): QrDesign => ({
  ...d,
  dots: DEFAULT_DESIGN.dots,
  markerBorder: DEFAULT_DESIGN.markerBorder,
  markerCenter: DEFAULT_DESIGN.markerCenter,
  margin: DEFAULT_DESIGN.margin,
  ecc: DEFAULT_DESIGN.ecc,
});
export const resetColorsTab = (d: QrDesign): QrDesign => ({
  ...d,
  dotsFill: { ...DEFAULT_DESIGN.dotsFill },
  markersSameAsDots: DEFAULT_DESIGN.markersSameAsDots,
  markerBorderColor: DEFAULT_DESIGN.markerBorderColor,
  markerCenterColor: DEFAULT_DESIGN.markerCenterColor,
  background: DEFAULT_DESIGN.background,
  transparent: DEFAULT_DESIGN.transparent,
});
export const resetImageTab = (d: QrDesign): QrDesign => ({ ...d, image: { ...DEFAULT_DESIGN.image } });

// ---------------------------------------------------------------- colors and contrast

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
export const isHexColor = (v: unknown): v is string => typeof v === "string" && HEX.test(v.trim());

/** "#abc" → "#aabbcc", lower case; null if it isn't #RGB or #RRGGBB. */
export function normalizeHex(v: string): string | null {
  const s = v.trim().toLowerCase();
  if (!HEX.test(s)) return null;
  return s.length === 4 ? `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}` : s;
}

/** WCAG relative luminance, 0 (black) to 1 (white). */
export function luminance(hex: string): number {
  const h = normalizeHex(hex) ?? "#000000";
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio, 1 to 21. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Below this the preview warns; below BLOCK_CONTRAST downloads wait for "I tested this code". */
export const WARN_CONTRAST = 4;
export const BLOCK_CONTRAST = 2.5;

/** Every color the dark parts can have: both gradient stops, and the marker colors when they're set separately. */
export function foregroundColors(d: QrDesign): string[] {
  const dots = d.dotsFill.type === "solid" ? [d.dotsFill.color] : [d.dotsFill.color, d.dotsFill.color2];
  return d.markersSameAsDots ? dots : [...dots, d.markerBorderColor, d.markerCenterColor];
}

export interface ContrastReport {
  /** The lowest contrast between any foreground color and the background. */
  ratio: number;
  /** The foreground color that gives it. */
  weakest: string;
  /** What the ratio was measured against: the background, or white for a transparent one. */
  against: string;
  /** The dots are lighter than the background: many phone cameras can't read that. */
  inverted: boolean;
  level: "ok" | "warn" | "block";
}

/**
 * Scanners need every dark part to stand out, so the weakest color counts:
 * a gradient from black to light grey fails on its light end. A transparent
 * background is measured as white, the usual paper.
 */
export function contrastReport(d: QrDesign): ContrastReport {
  const against = d.transparent ? "#ffffff" : d.background;
  const colors = foregroundColors(d);
  let ratio = Infinity;
  let weakest = colors[0];
  for (const c of colors) {
    const r = contrastRatio(c, against);
    if (r < ratio) {
      ratio = r;
      weakest = c;
    }
  }
  const darkestDots = Math.min(...(d.dotsFill.type === "solid" ? [d.dotsFill.color] : [d.dotsFill.color, d.dotsFill.color2]).map(luminance));
  const inverted = darkestDots > luminance(against);
  const level = ratio < BLOCK_CONTRAST ? "block" : ratio < WARN_CONTRAST ? "warn" : "ok";
  return { ratio, weakest, against, inverted, level };
}

/** Swaps the dots and the background; markers set separately follow the dots. */
export function swapColors(d: QrDesign): QrDesign {
  const bg = d.transparent ? "#ffffff" : d.background;
  const fg = d.dotsFill.color;
  return {
    ...d,
    dotsFill: { ...d.dotsFill, type: "solid", color: bg, color2: bg },
    markerBorderColor: bg,
    markerCenterColor: bg,
    background: fg,
    transparent: false,
  };
}

// ---------------------------------------------------------------- "Save my style"

export const STYLE_STORAGE_KEY = "hj_qr_style_v1";
/** An uploaded center image is saved only when its data is smaller than this. */
export const SAVED_IMAGE_MAX_BYTES = 200 * 1024;

export interface SavedStyle {
  design: QrDesign;
  image: CenterImage | null;
  template: TemplateId | null;
}

/** Approximate decoded size of a base64 data: URL. */
export const dataUrlBytes = (dataUrl: string) => Math.floor(((dataUrl.length - dataUrl.indexOf(",") - 1) * 3) / 4);

/**
 * The JSON kept in localStorage. Built field by field from the design, so
 * nothing else (the link, text, Wi-Fi password or contact details) can end
 * up in it.
 */
export function serializeStyle(s: SavedStyle): string {
  const d = sanitizeDesign(s.design);
  let image: CenterImage | null = null;
  if (s.image?.kind === "icon") image = { kind: "icon", id: s.image.id };
  else if (s.image?.kind === "upload" && /^data:image\/png;base64,[a-z0-9+/=]+$/i.test(s.image.dataUrl) && dataUrlBytes(s.image.dataUrl) < SAVED_IMAGE_MAX_BYTES) {
    image = { kind: "upload", dataUrl: s.image.dataUrl, width: s.image.width, height: s.image.height };
  }
  return JSON.stringify({ v: 1, design: d, image, template: isTemplateId(s.template) ? s.template : null });
}

/** Reads saved JSON back; anything missing or invalid falls back to the defaults. */
export function restoreStyle(json: string | null): SavedStyle | null {
  if (!json) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return null;
  }
  if (!raw || typeof raw !== "object" || (raw as { v?: unknown }).v !== 1) return null;
  const r = raw as { design?: unknown; image?: unknown; template?: unknown };
  let image: CenterImage | null = null;
  const img = r.image as Record<string, unknown> | null | undefined;
  if (img && img.kind === "icon" && isIconId(img.id)) image = { kind: "icon", id: img.id };
  else if (
    img &&
    img.kind === "upload" &&
    typeof img.dataUrl === "string" &&
    /^data:image\/png;base64,[a-z0-9+/=]+$/i.test(img.dataUrl) &&
    dataUrlBytes(img.dataUrl) < SAVED_IMAGE_MAX_BYTES &&
    typeof img.width === "number" &&
    typeof img.height === "number" &&
    img.width > 0 &&
    img.height > 0
  ) {
    image = { kind: "upload", dataUrl: img.dataUrl, width: img.width, height: img.height };
  }
  return { design: sanitizeDesign(r.design), image, template: isTemplateId(r.template) ? r.template : null };
}

const pick = <T extends string>(v: unknown, options: readonly T[], fallback: T): T => (options.includes(v as T) ? (v as T) : fallback);
const color = (v: unknown, fallback: string) => (typeof v === "string" && normalizeHex(v)) || fallback;
const num = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;
const bool = (v: unknown, fallback: boolean) => (typeof v === "boolean" ? v : fallback);

/** Copies only known design fields, each checked against its allowed values. */
export function sanitizeDesign(input: unknown): QrDesign {
  const d = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const D = DEFAULT_DESIGN;
  const f = (d.dotsFill && typeof d.dotsFill === "object" ? d.dotsFill : {}) as Record<string, unknown>;
  const img = (d.image && typeof d.image === "object" ? d.image : {}) as Record<string, unknown>;
  const fr = (d.frame && typeof d.frame === "object" ? d.frame : {}) as Record<string, unknown>;
  const text = typeof fr.text === "string" ? fr.text.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, FRAME_TEXT_MAX) : D.frame.text;
  return {
    dots: pick(d.dots, DOT_STYLES, D.dots),
    markerBorder: pick(d.markerBorder, MARKER_BORDER_STYLES, D.markerBorder),
    markerCenter: pick(d.markerCenter, MARKER_CENTER_STYLES, D.markerCenter),
    margin: num(d.margin, 0, 10, D.margin),
    ecc: pick(d.ecc, ECC_LEVELS, D.ecc),
    dotsFill: {
      type: pick(f.type, ["solid", "linear", "radial"] as const, D.dotsFill.type),
      color: color(f.color, D.dotsFill.color),
      color2: color(f.color2, D.dotsFill.color2),
      angle: num(f.angle, 0, 360, D.dotsFill.angle),
    },
    markersSameAsDots: bool(d.markersSameAsDots, D.markersSameAsDots),
    markerBorderColor: color(d.markerBorderColor, D.markerBorderColor),
    markerCenterColor: color(d.markerCenterColor, D.markerCenterColor),
    background: color(d.background, D.background),
    transparent: bool(d.transparent, D.transparent),
    image: {
      size: num(img.size, 10, 30, D.image.size),
      padding: num(img.padding, 0, 10, D.image.padding),
      backdrop: pick(img.backdrop, IMAGE_BACKDROPS, D.image.backdrop),
      backdropColor: img.backdropColor === null ? null : color(img.backdropColor, "") || null,
      clearDots: bool(img.clearDots, D.image.clearDots),
    },
    frame: {
      style: pick(fr.style, FRAME_STYLES, D.frame.style),
      text,
      color: color(fr.color, D.frame.color),
      textColor: color(fr.textColor, D.frame.textColor),
      font: pick(fr.font, FRAME_FONTS, D.frame.font),
      textSize: pick(fr.textSize, FRAME_TEXT_SIZES, D.frame.textSize),
    },
  };
}
