/**
 * Draws a social share image on a canvas: ten templates, each laid out for
 * landscape sizes (1200×630, 1200×675, 1200×627) and the 1000×1500 Pinterest
 * pin. Text is fitted with layoutCard, so titles shrink, wrap and end with "…"
 * instead of running into the subtitle or footer.
 */
import { layoutCard, type CardText, type Measure } from "../og-layout.ts";
import { contrastRatio, hexToRgb, rgbToHex } from "../color.ts";
import type { FontId } from "./fonts.ts";

export type TemplateId = "glow" | "minimal" | "bold" | "split" | "photo" | "centered" | "editorial" | "terminal" | "quote" | "frame";

export interface CardColors {
  bg: string;
  bg2: string;
  text: string;
  accent: string;
}

export interface TemplateInfo {
  id: TemplateId;
  label: string;
  hint: string;
  titleFont: FontId;
  bodyFont: FontId;
  colors: CardColors;
  /** How strongly a background photo is tinted with the background color, 0–1. */
  overlay: number;
  /** Which of the colors uses "Background 2" (shown in the color controls). */
  bg2: string | null;
}

/** White behind the text in the Frame template. */
const CARD = "#FFFFFF";

export const TEMPLATES: TemplateInfo[] = [
  { id: "glow", label: "Glow", hint: "Dark gradient, grid and soft glow, with a badge and footer.", titleFont: "system", bodyFont: "system", colors: { bg: "#080C14", bg2: "#0F172A", text: "#FFFFFF", accent: "#3B82F6" }, overlay: 0.7, bg2: "Gradient end" },
  { id: "minimal", label: "Minimal", hint: "Plain background, an accent bar and plenty of space.", titleFont: "inter", bodyFont: "inter", colors: { bg: "#FFFFFF", bg2: "#F1F5F9", text: "#0F172A", accent: "#2563EB" }, overlay: 0.85, bg2: null },
  { id: "bold", label: "Bold", hint: "A strong color with a heavy headline.", titleFont: "archivo-black", bodyFont: "inter", colors: { bg: "#4F46E5", bg2: "#3730A3", text: "#FFFFFF", accent: "#FACC15" }, overlay: 0.8, bg2: "Shapes" },
  { id: "split", label: "Split", hint: "Text on one side; your photo, logo or initial on the other.", titleFont: "dm-sans", bodyFont: "dm-sans", colors: { bg: "#0F172A", bg2: "#7C2D12", text: "#F8FAFC", accent: "#F97316" }, overlay: 0, bg2: "Panel gradient end" },
  { id: "photo", label: "Photo", hint: "A full-bleed background photo with the headline at the bottom.", titleFont: "poppins", bodyFont: "poppins", colors: { bg: "#0B0B0F", bg2: "#1F2937", text: "#FFFFFF", accent: "#22D3EE" }, overlay: 0.75, bg2: "Gradient end (no photo)" },
  { id: "centered", label: "Centered", hint: "Logo on top and centered text on a soft gradient.", titleFont: "montserrat", bodyFont: "montserrat", colors: { bg: "#F8FAFC", bg2: "#E0E7FF", text: "#1E1B4B", accent: "#4F46E5" }, overlay: 0.85, bg2: "Gradient end" },
  { id: "editorial", label: "Editorial", hint: "A magazine look: serif headline, rules and a paper tone.", titleFont: "playfair", bodyFont: "lora", colors: { bg: "#F5F1E8", bg2: "#E9E2D0", text: "#1C1917", accent: "#B45309" }, overlay: 0.88, bg2: null },
  { id: "terminal", label: "Terminal", hint: "A code window, for developer posts and docs.", titleFont: "jetbrains", bodyFont: "jetbrains", colors: { bg: "#0B1020", bg2: "#151B2E", text: "#E2E8F0", accent: "#22C55E" }, overlay: 0.8, bg2: "Window" },
  { id: "quote", label: "Quote", hint: "A large quotation mark; the subtitle becomes the attribution.", titleFont: "lora", bodyFont: "inter", colors: { bg: "#111827", bg2: "#1F2937", text: "#F9FAFB", accent: "#F59E0B" }, overlay: 0.8, bg2: "Gradient end" },
  { id: "frame", label: "Frame", hint: "A white card on a colorful gradient frame.", titleFont: "inter", bodyFont: "inter", colors: { bg: "#7C3AED", bg2: "#DB2777", text: "#111827", accent: "#7C3AED" }, overlay: 0.3, bg2: "Gradient end" },
];

export const templateInfo = (id: TemplateId): TemplateInfo => TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0];

/** The colors the headline sits on, for the contrast check. */
export function textSurfaces(id: TemplateId, c: CardColors): string[] {
  switch (id) {
    case "glow":
    case "centered":
    case "quote":
      return [c.bg, c.bg2];
    case "terminal":
      return [c.bg2];
    case "frame":
      return [CARD];
    default:
      return [c.bg];
  }
}

/** The lowest contrast between the text color and what it sits on (WCAG 2 ratio). */
export function textContrast(id: TemplateId, c: CardColors): number {
  return Math.min(...textSurfaces(id, c).map((s) => contrastRatio(c.text, s)));
}

export interface CardImage {
  source: CanvasImageSource;
  width: number;
  height: number;
}

export interface CardFont {
  /** CSS font-family list. */
  family: string;
  regular: number;
  bold: number;
}

export interface CardSpec {
  width: number;
  height: number;
  template: TemplateId;
  colors: CardColors;
  titleFont: CardFont;
  bodyFont: CardFont;
  title: string;
  subtitle: string;
  category: string;
  brand: string;
  domain: string;
  background: CardImage | null;
  /** 0–1. */
  overlay: number;
  logo: CardImage | null;
}

// ---------- color helpers ----------

export function mix(a: string, b: string, t: number): string {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return rgbToHex(...(A.map((v, i) => Math.round(v + (B[i] - v) * t)) as [number, number, number]));
}

export function rgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

/** Black or white, whichever reads better on `hex`. */
export const inkOn = (hex: string) => (contrastRatio(hex, "#FFFFFF") >= contrastRatio(hex, "#000000") ? "#FFFFFF" : "#000000");

/** The accent (or a lighter or darker version of it) that reads on `bg` at 4.5:1; black or white if none does. */
export function readable(accent: string, bg: string): string {
  for (const c of [accent, mix(accent, "#FFFFFF", 0.35), mix(accent, "#000000", 0.35), mix(accent, "#FFFFFF", 0.6), mix(accent, "#000000", 0.6)]) {
    if (contrastRatio(c, bg) >= 4.5) return c;
  }
  return inkOn(bg);
}

// ---------- drawing helpers ----------

type Ctx = CanvasRenderingContext2D;
const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

const font = (f: CardFont, size: number, weight: number) => `${weight} ${Math.round(size)}px ${f.family}`;

function cover(ctx: Ctx, img: CardImage, x: number, y: number, w: number, h: number) {
  const r = Math.max(w / img.width, h / img.height);
  const sw = w / r;
  const sh = h / r;
  ctx.drawImage(img.source, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
}

/** Draws the logo inside maxW × maxH (keeping its shape) and returns the width used. */
function drawLogo(ctx: Ctx, logo: CardImage, x: number, yCenter: number, maxW: number, maxH: number, align: "left" | "center" | "right" = "left"): number {
  const r = Math.min(maxW / logo.width, maxH / logo.height);
  const w = logo.width * r;
  const h = logo.height * r;
  const left = align === "center" ? x - w / 2 : align === "right" ? x - w : x;
  ctx.drawImage(logo.source, left, yCenter - h / 2, w, h);
  return w;
}

function background(ctx: Ctx, s: CardSpec, kind: "solid" | "diagonal" | "vertical") {
  const { width: W, height: H, colors: c } = s;
  if (kind === "solid") ctx.fillStyle = c.bg;
  else {
    const g = kind === "diagonal" ? ctx.createLinearGradient(0, 0, W, H) : ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, c.bg);
    g.addColorStop(1, c.bg2);
    ctx.fillStyle = g;
  }
  ctx.fillRect(0, 0, W, H);
  if (s.background) {
    cover(ctx, s.background, 0, 0, W, H);
    ctx.fillStyle = rgba(c.bg, s.overlay);
    ctx.fillRect(0, 0, W, H);
  }
}

function glowOrb(ctx: Ctx, x: number, y: number, r: number, color: string, alpha: number, s: CardSpec) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s.width, s.height);
}

/** A rounded label sized to its text; returns its width. */
function pill(ctx: Ctx, s: CardSpec, text: string, x: number, y: number, u: number, look: { fill: string; stroke?: string; color: string }): number {
  const label = text.trim().toUpperCase();
  if (!label) return 0;
  const size = 16 * u;
  const h = 40 * u;
  ctx.font = font(s.bodyFont, size, s.bodyFont.bold);
  const w = Math.min(s.width - 2 * x, ctx.measureText(label).width + 48 * u);
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fillStyle = look.fill;
  ctx.fill();
  if (look.stroke) {
    ctx.strokeStyle = look.stroke;
    ctx.lineWidth = 2 * u;
    ctx.stroke();
  }
  ctx.fillStyle = look.color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x + w / 2, y + h / 2 + 1 * u, w - 24 * u);
  ctx.textBaseline = "alphabetic";
  return w;
}

/** Small uppercase text (category labels). */
function label(ctx: Ctx, s: CardSpec, text: string, x: number, baseline: number, u: number, color: string, align: CanvasTextAlign = "left", maxWidth?: number) {
  const t = text.trim().toUpperCase();
  if (!t) return;
  ctx.font = font(s.bodyFont, 17 * u, s.bodyFont.bold);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(t, x, baseline, maxWidth ?? s.width * 0.6);
}

/** Logo and brand on the left, domain on the right. */
function footerRow(
  ctx: Ctx,
  s: CardSpec,
  o: { x: number; w: number; baseline: number; u: number; brandColor: string; domainColor: string; mono?: boolean; showDomain?: boolean; size?: number },
) {
  const { x, w, baseline, u } = o;
  const size = (o.size ?? 22) * u;
  let left = x;
  if (s.logo) {
    left += drawLogo(ctx, s.logo, x, baseline - size * 0.36, w * 0.3, 40 * u) + 14 * u;
  }
  ctx.textAlign = "left";
  ctx.fillStyle = o.brandColor;
  ctx.font = font(s.bodyFont, size, s.bodyFont.bold);
  if (s.brand.trim()) ctx.fillText(s.brand.trim(), left, baseline, Math.max(10, x + w * 0.56 - left));
  if (o.showDomain === false || !s.domain.trim()) return;
  ctx.fillStyle = o.domainColor;
  ctx.font = o.mono ? `${Math.round(18 * u)}px ${MONO}` : font(s.bodyFont, size * 0.86, s.bodyFont.regular);
  ctx.textAlign = "right";
  ctx.fillText(s.domain.trim(), x + w, baseline, w * 0.4);
}

interface Block {
  x: number;
  y: number;
  w: number;
  h: number;
  align?: "left" | "center";
  valign?: "top" | "center" | "bottom";
  text?: CardText;
  title?: string;
  subtitle?: string;
  titleColor: string;
  subColor: string;
}

/** Fits the title and subtitle into a box and draws them; returns where the text starts and ends. */
function textBlock(ctx: Ctx, s: CardSpec, u: number, b: Block): { top: number; bottom: number } {
  const measure: Measure = (text, size, role) => {
    ctx.font = role === "subtitle" ? font(s.bodyFont, size, s.bodyFont.regular) : font(s.titleFont, size, s.titleFont.bold);
    return ctx.measureText(text).width;
  };
  const layout = layoutCard(b.title ?? s.title, b.subtitle ?? s.subtitle, { width: b.w, height: b.y + b.h, padX: 0, top: b.y, footer: 0 }, measure, u, b.text);
  const end = layout.subtitle.lines.length ? layout.subtitle.bottom : layout.title.bottom;
  const free = Math.max(0, b.y + b.h - end);
  const dy = b.valign === "center" ? free / 2 : b.valign === "bottom" ? free : 0;
  const x = b.align === "center" ? b.x + b.w / 2 : b.x;
  ctx.textAlign = b.align ?? "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = b.titleColor;
  ctx.font = font(s.titleFont, layout.title.fontSize, s.titleFont.bold);
  layout.title.lines.forEach((line, i) => ctx.fillText(line, x, layout.title.baselines[i] + dy));
  ctx.fillStyle = b.subColor;
  ctx.font = font(s.bodyFont, layout.subtitle.fontSize, s.bodyFont.regular);
  layout.subtitle.lines.forEach((line, i) => ctx.fillText(line, x, layout.subtitle.baselines[i] + dy));
  return { top: layout.title.top + dy, bottom: end + dy };
}

/** Text limits for a tall (Pinterest) image: more, larger lines. */
const TALL: CardText = { titleLines: 6, titleMax: 104, titleMin: 40, subLines: 3, subMax: 36, subMin: 24 };

// ---------- templates ----------

type Draw = (ctx: Ctx, s: CardSpec, g: { W: number; H: number; u: number; pad: number; tall: boolean }) => void;

const DRAW: Record<TemplateId, Draw> = {
  glow(ctx, s, { W, H, u, pad, tall }) {
    const c = s.colors;
    background(ctx, s, "diagonal");
    if (!s.background) {
      ctx.strokeStyle = rgba(c.text, 0.04);
      ctx.lineWidth = 1;
      const step = 40 * u;
      for (let x = 0; x < W; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 0; y < H; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }
    }
    glowOrb(ctx, 200 * u, 150 * u, 400 * u, c.accent, 0.25, s);
    glowOrb(ctx, W - 200 * u, H - 130 * u, 350 * u, mix(c.accent, "#EC4899", 0.7), 0.2, s);
    const accentText = readable(mix(c.accent, "#FFFFFF", 0.3), c.bg);
    pill(ctx, s, s.category, pad, 80 * u, u, { fill: rgba(c.accent, 0.2), stroke: rgba(c.accent, 0.6), color: accentText });
    const footerTop = H - 100 * u;
    textBlock(ctx, s, u, { x: pad, y: 150 * u, w: W - 2 * pad, h: footerTop - 150 * u, valign: tall ? "center" : "top", text: tall ? TALL : undefined, titleColor: c.text, subColor: mix(c.text, c.bg, 0.38) });
    ctx.fillStyle = rgba(c.text, 0.1);
    ctx.fillRect(pad, footerTop, W - 2 * pad, Math.max(1, u));
    footerRow(ctx, s, { x: pad, w: W - 2 * pad, baseline: H - 55 * u, u, brandColor: c.text, domainColor: accentText, mono: true });
  },

  minimal(ctx, s, { W, H, u, pad, tall }) {
    const c = s.colors;
    background(ctx, s, "solid");
    const muted = mix(c.text, c.bg, 0.35);
    const accentText = readable(c.accent, c.bg);
    if (s.logo) drawLogo(ctx, s.logo, pad, pad + 24 * u, 320 * u, 52 * u);
    else if (s.brand.trim()) {
      ctx.font = font(s.bodyFont, 26 * u, s.bodyFont.bold);
      ctx.fillStyle = c.text;
      ctx.textAlign = "left";
      ctx.fillText(s.brand.trim(), pad, pad + 33 * u, W * 0.5);
    }
    label(ctx, s, s.category, W - pad, pad + 31 * u, u, accentText, "right", W * 0.4);
    const top = pad + 110 * u;
    const block = textBlock(ctx, s, u, { x: pad, y: top, w: W - 2 * pad, h: H - pad - 70 * u - top, valign: "center", text: tall ? { ...TALL, titleLines: 7 } : undefined, titleColor: c.text, subColor: muted });
    ctx.fillStyle = c.accent;
    ctx.fillRect(pad, block.top - 34 * u, 72 * u, 8 * u);
    if (s.domain.trim()) {
      ctx.font = font(s.bodyFont, 22 * u, s.bodyFont.regular);
      ctx.fillStyle = muted;
      ctx.textAlign = "left";
      ctx.fillText(s.domain.trim(), pad, H - pad + 6 * u, W - 2 * pad);
    }
  },

  bold(ctx, s, { W, H, u, pad, tall }) {
    const c = s.colors;
    background(ctx, s, "solid");
    ctx.fillStyle = rgba(c.bg2, 0.6);
    ctx.beginPath();
    ctx.arc(W - 120 * u, H + 60 * u, (tall ? 560 : 380) * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rgba(c.text, 0.14);
    ctx.lineWidth = 3 * u;
    ctx.beginPath();
    ctx.arc(W - 70 * u, 120 * u, 140 * u, 0, Math.PI * 2);
    ctx.stroke();
    pill(ctx, s, s.category, pad, pad, u, { fill: c.accent, color: inkOn(c.accent) });
    const top = pad + 80 * u;
    textBlock(ctx, s, u, {
      x: pad,
      y: top,
      w: W - 2 * pad,
      h: H - pad - 70 * u - top,
      valign: "center",
      text: tall ? { ...TALL, titleMax: 130 } : { titleLines: 3, titleMax: 86, titleMin: 34 },
      titleColor: c.text,
      subColor: mix(c.text, c.bg, 0.2),
    });
    footerRow(ctx, s, { x: pad, w: W - 2 * pad, baseline: H - pad + 10 * u, u, brandColor: c.text, domainColor: mix(c.text, c.bg, 0.2) });
  },

  split(ctx, s, { W, H, u, tall }) {
    const c = s.colors;
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, W, H);
    const pad = 64 * u;
    const area = tall ? { x: 0, y: 0, w: W, h: Math.round(H * 0.42) } : { x: Math.round(W * 0.58), y: 0, w: W - Math.round(W * 0.58), h: H };
    const text = tall ? { x: 0, y: area.h, w: W, h: H - area.h } : { x: 0, y: 0, w: area.x, h: H };
    if (s.background) cover(ctx, s.background, area.x, area.y, area.w, area.h);
    else {
      const g = ctx.createLinearGradient(area.x, area.y, area.x + area.w, area.y + area.h);
      g.addColorStop(0, c.accent);
      g.addColorStop(1, c.bg2);
      ctx.fillStyle = g;
      ctx.fillRect(area.x, area.y, area.w, area.h);
      const cx = area.x + area.w / 2;
      const cy = area.y + area.h / 2;
      if (s.logo) drawLogo(ctx, s.logo, cx, cy, area.w * 0.55, area.h * 0.45, "center");
      else {
        const initial = Array.from((s.brand.trim() || s.title.trim() || "A").toUpperCase())[0];
        ctx.font = font(s.titleFont, Math.min(area.w, area.h) * 0.55, s.titleFont.bold);
        ctx.fillStyle = rgba(inkOn(c.accent), 0.92);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(initial, cx, cy);
        ctx.textBaseline = "alphabetic";
      }
    }
    label(ctx, s, s.category, text.x + pad, text.y + pad + 14 * u, u, readable(c.accent, c.bg), "left", text.w - 2 * pad);
    const top = text.y + pad + 50 * u;
    textBlock(ctx, s, u, {
      x: text.x + pad,
      y: top,
      w: text.w - 2 * pad,
      h: text.y + text.h - pad - 60 * u - top,
      valign: "center",
      text: tall ? { titleLines: 5, titleMax: 84, titleMin: 36, subLines: 3, subMax: 32, subMin: 22 } : { titleLines: 4, titleMax: 58, titleMin: 28, subLines: 3, subMax: 24, subMin: 18 },
      titleColor: c.text,
      subColor: mix(c.text, c.bg, 0.35),
    });
    const logoInFooter = s.background ? s : { ...s, logo: null };
    footerRow(ctx, logoInFooter, { x: text.x + pad, w: text.w - 2 * pad, baseline: text.y + text.h - pad + 8 * u, u, brandColor: c.text, domainColor: readable(c.accent, c.bg), size: 20 });
  },

  photo(ctx, s, { W, H, u, pad, tall }) {
    const c = s.colors;
    if (s.background) cover(ctx, s.background, 0, 0, W, H);
    else {
      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, c.bg2);
      g.addColorStop(1, c.bg);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      glowOrb(ctx, W * 0.8, H * 0.2, W * 0.55, c.accent, 0.35, s);
    }
    const o = s.overlay;
    const scrim = ctx.createLinearGradient(0, 0, 0, H);
    scrim.addColorStop(0, rgba(c.bg, o * 0.35));
    scrim.addColorStop(0.45, rgba(c.bg, o * 0.6));
    scrim.addColorStop(1, rgba(c.bg, Math.min(1, o + 0.25)));
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, W, H);
    pill(ctx, s, s.category, pad, pad, u, { fill: c.accent, color: inkOn(c.accent) });
    if (s.logo) drawLogo(ctx, s.logo, W - pad, pad + 20 * u, 280 * u, 56 * u, "right");
    else if (s.brand.trim()) {
      ctx.font = font(s.bodyFont, 24 * u, s.bodyFont.bold);
      ctx.fillStyle = c.text;
      ctx.textAlign = "right";
      ctx.fillText(s.brand.trim(), W - pad, pad + 28 * u, W * 0.4);
    }
    const top = H * 0.3;
    textBlock(ctx, s, u, { x: pad, y: top, w: W - 2 * pad, h: H - pad - 50 * u - top, valign: "bottom", text: tall ? TALL : { titleLines: 3, titleMax: 70, titleMin: 32 }, titleColor: c.text, subColor: mix(c.text, c.bg, 0.2) });
    if (s.domain.trim()) {
      ctx.font = font(s.bodyFont, 20 * u, s.bodyFont.bold);
      ctx.fillStyle = readable(c.accent, c.bg);
      ctx.textAlign = "left";
      ctx.fillText(s.domain.trim(), pad, H - pad + 8 * u, W - 2 * pad);
    }
  },

  centered(ctx, s, { W, H, u, pad, tall }) {
    const c = s.colors;
    background(ctx, s, "vertical");
    glowOrb(ctx, W / 2, H * 0.05, W * 0.6, c.accent, 0.14, s);
    if (s.logo) drawLogo(ctx, s.logo, W / 2, pad + 30 * u, 360 * u, 64 * u, "center");
    else if (s.brand.trim()) {
      ctx.font = font(s.bodyFont, 24 * u, s.bodyFont.bold);
      ctx.fillStyle = c.text;
      ctx.textAlign = "center";
      ctx.fillText(s.brand.trim(), W / 2, pad + 38 * u, W - 2 * pad);
    }
    label(ctx, s, s.category, W / 2, pad + 108 * u, u, readable(c.accent, c.bg), "center", W - 2 * pad);
    const top = pad + 130 * u;
    textBlock(ctx, s, u, { x: pad * 1.5, y: top, w: W - 3 * pad, h: H - pad - 60 * u - top, align: "center", valign: "center", text: tall ? TALL : { titleLines: 3, titleMax: 64, titleMin: 30 }, titleColor: c.text, subColor: mix(c.text, c.bg, 0.35) });
    if (s.domain.trim()) {
      ctx.font = font(s.bodyFont, 20 * u, s.bodyFont.bold);
      ctx.fillStyle = readable(c.accent, c.bg2);
      ctx.textAlign = "center";
      ctx.fillText(s.domain.trim(), W / 2, H - pad + 10 * u, W - 2 * pad);
    }
  },

  editorial(ctx, s, { W, H, u, pad, tall }) {
    const c = s.colors;
    background(ctx, s, "solid");
    ctx.strokeStyle = rgba(c.text, 0.18);
    ctx.lineWidth = 2 * u;
    ctx.strokeRect(28 * u, 28 * u, W - 56 * u, H - 56 * u);
    label(ctx, s, s.category, pad, pad + 20 * u, u, readable(c.accent, c.bg), "left", W * 0.5);
    if (s.logo) drawLogo(ctx, s.logo, W - pad, pad + 12 * u, 260 * u, 40 * u, "right");
    else if (s.brand.trim()) {
      ctx.font = font(s.titleFont, 24 * u, s.titleFont.bold);
      ctx.fillStyle = c.text;
      ctx.textAlign = "right";
      ctx.fillText(s.brand.trim(), W - pad, pad + 20 * u, W * 0.4);
    }
    ctx.fillStyle = c.text;
    ctx.fillRect(pad, pad + 42 * u, W - 2 * pad, 3 * u);
    ctx.fillRect(pad, pad + 50 * u, W - 2 * pad, 1 * u);
    const top = pad + 80 * u;
    const bottomRule = H - pad - 40 * u;
    textBlock(ctx, s, u, { x: pad, y: top, w: W - 2 * pad, h: bottomRule - 20 * u - top, valign: "center", text: tall ? TALL : { titleLines: 3, titleMax: 70, titleMin: 32 }, titleColor: c.text, subColor: mix(c.text, c.bg, 0.3) });
    ctx.fillStyle = rgba(c.text, 0.45);
    ctx.fillRect(pad, bottomRule, W - 2 * pad, 1 * u);
    if (s.domain.trim()) {
      ctx.font = font(s.bodyFont, 19 * u, s.bodyFont.regular);
      ctx.fillStyle = mix(c.text, c.bg, 0.25);
      ctx.textAlign = "left";
      ctx.fillText(s.domain.trim(), pad, H - pad + 2 * u, W - 2 * pad);
    }
  },

  terminal(ctx, s, { W, H, u, pad, tall }) {
    const c = s.colors;
    background(ctx, s, "solid");
    const m = pad * 0.6;
    const win = { x: m, y: m, w: W - 2 * m, h: H - 2 * m };
    ctx.beginPath();
    ctx.roundRect(win.x, win.y, win.w, win.h, 18 * u);
    ctx.fillStyle = c.bg2;
    ctx.fill();
    ctx.strokeStyle = rgba(c.text, 0.1);
    ctx.lineWidth = 2 * u;
    ctx.stroke();
    const bar = 52 * u;
    ctx.fillStyle = rgba(c.text, 0.08);
    ctx.fillRect(win.x, win.y + bar, win.w, Math.max(1, u));
    ["#FF5F57", "#FEBC2E", "#28C840"].forEach((dot, i) => {
      ctx.beginPath();
      ctx.arc(win.x + 30 * u + i * 26 * u, win.y + bar / 2, 8 * u, 0, Math.PI * 2);
      ctx.fillStyle = dot;
      ctx.fill();
    });
    const muted = mix(c.text, c.bg2, 0.4);
    if (s.domain.trim()) {
      ctx.font = font(s.bodyFont, 17 * u, s.bodyFont.regular);
      ctx.fillStyle = muted;
      ctx.textAlign = "center";
      ctx.fillText(s.domain.trim(), win.x + win.w / 2, win.y + bar / 2 + 6 * u, win.w * 0.5);
    }
    const x0 = win.x + 48 * u;
    const inner = win.w - 96 * u;
    const accentText = readable(c.accent, c.bg2);
    let top = win.y + bar + 44 * u;
    if (s.category.trim()) {
      ctx.font = font(s.bodyFont, 22 * u, s.bodyFont.bold);
      ctx.fillStyle = accentText;
      ctx.textAlign = "left";
      ctx.fillText(`$ ${s.category.trim().toLowerCase()}`, x0, top + 6 * u, inner);
      top += 40 * u;
    }
    const footBase = win.y + win.h - 40 * u;
    textBlock(ctx, s, u, {
      x: x0,
      y: top,
      w: inner,
      h: footBase - 50 * u - top,
      valign: "center",
      subtitle: s.subtitle.trim() ? `// ${s.subtitle.trim()}` : "",
      text: tall ? { ...TALL, titleMax: 88 } : { titleLines: 3, titleMax: 56, titleMin: 28, subMax: 24, subMin: 18 },
      titleColor: c.text,
      subColor: muted,
    });
    footerRow(ctx, s, { x: x0, w: inner, baseline: footBase, u, brandColor: muted, domainColor: muted, showDomain: false, size: 20 });
    ctx.fillStyle = c.accent;
    ctx.fillRect(x0 + inner - 16 * u, footBase - 24 * u, 16 * u, 30 * u);
  },

  quote(ctx, s, { W, H, u, pad, tall }) {
    const c = s.colors;
    background(ctx, s, "diagonal");
    ctx.font = font(s.titleFont, 300 * u, s.titleFont.bold);
    ctx.fillStyle = rgba(c.accent, 0.9);
    ctx.textAlign = "left";
    ctx.fillText("\u201C", pad - 12 * u, pad + 210 * u);
    label(ctx, s, s.category, W - pad, pad + 20 * u, u, readable(c.accent, c.bg), "right", W * 0.5);
    const top = pad + 130 * u;
    textBlock(ctx, s, u, {
      x: pad,
      y: top,
      w: W - 2 * pad,
      h: H - pad - 70 * u - top,
      valign: "center",
      subtitle: s.subtitle.trim() ? `\u2014 ${s.subtitle.trim()}` : "",
      text: tall ? { titleLines: 8, titleMax: 80, titleMin: 34, subLines: 2, subMax: 34, subMin: 24 } : { titleLines: 4, titleMax: 54, titleMin: 26, subLines: 1, subMax: 26, subMin: 18 },
      titleColor: c.text,
      subColor: readable(c.accent, c.bg),
    });
    footerRow(ctx, s, { x: pad, w: W - 2 * pad, baseline: H - pad + 10 * u, u, brandColor: c.text, domainColor: mix(c.text, c.bg, 0.35) });
  },

  frame(ctx, s, { W, H, u, tall }) {
    const c = s.colors;
    background(ctx, s, "diagonal");
    const m = 48 * u;
    const p = 56 * u;
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.28)";
    ctx.shadowBlur = 50 * u;
    ctx.shadowOffsetY = 16 * u;
    ctx.beginPath();
    ctx.roundRect(m, m, W - 2 * m, H - 2 * m, 28 * u);
    ctx.fillStyle = CARD;
    ctx.fill();
    ctx.restore();
    const x = m + p;
    const w = W - 2 * (m + p);
    const accentText = readable(c.accent, CARD);
    pill(ctx, s, s.category, x, m + p - 8 * u, u, { fill: rgba(c.accent, 0.12), color: accentText });
    const top = m + p + 60 * u;
    const divider = H - m - p - 44 * u;
    textBlock(ctx, s, u, { x, y: top, w, h: divider - 16 * u - top, valign: "center", text: tall ? TALL : { titleLines: 3, titleMax: 58, titleMin: 28, subMax: 24, subMin: 18 }, titleColor: c.text, subColor: mix(c.text, CARD, 0.38) });
    ctx.fillStyle = rgba(c.text, 0.1);
    ctx.fillRect(x, divider, w, Math.max(1, u));
    footerRow(ctx, s, { x, w, baseline: H - m - p + 6 * u, u, brandColor: c.text, domainColor: accentText, size: 20 });
  },
};

/** Draws the card on a context whose drawing area is spec.width × spec.height. */
export function renderCard(ctx: CanvasRenderingContext2D, spec: CardSpec): void {
  const W = spec.width;
  const H = spec.height;
  const tall = H > W;
  // Tall pins are seen small in a feed: labels and margins are drawn larger.
  const u = tall ? W / 960 : W / 1200;
  ctx.save();
  ctx.textBaseline = "alphabetic";
  ctx.clearRect(0, 0, W, H);
  DRAW[spec.template](ctx, spec, { W, H, u, pad: 80 * u, tall });
  ctx.restore();
}
