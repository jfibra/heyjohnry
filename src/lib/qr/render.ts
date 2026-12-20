/**
 * Renders a styled QR code as one self-contained SVG string: shaped dots and
 * corner markers, solid or gradient colors, a center image or icon, and an
 * optional frame with a call to action. The preview, every download (PNG is
 * drawn from this SVG, PDF converted from it) and the scan check all use the
 * same output. Pure: runs in the browser, on the server and in Node tests.
 */
import QRCode from "qrcode";
import { circlePath, dotPath, markerBorderPath, markerCenterPath, n, rectPath } from "./shapes.ts";
import { iconElements, iconGroupAttrs } from "./icons.ts";
import { FRAME_FONT_FAMILIES, effectiveEcc, type CenterImage, type Ecc, type FrameSettings, type QrDesign } from "./style.ts";

export class QrContentTooLongError extends Error {
  constructor() {
    super("That's too much for one QR code. Shorten the text, or put it on a web page and link to it.");
    this.name = "QrContentTooLongError";
  }
}

export interface QrMatrix {
  size: number;
  version: number;
  dark: (row: number, col: number) => boolean;
}

export function qrMatrix(text: string, ecc: Ecc): QrMatrix {
  let code: ReturnType<typeof QRCode.create>;
  try {
    code = QRCode.create(text, { errorCorrectionLevel: ecc });
  } catch (err) {
    if (err instanceof Error && /too big|amount of data/i.test(err.message)) throw new QrContentTooLongError();
    throw err;
  }
  const { size, data } = code.modules;
  return { size, version: code.version, dark: (r, c) => r >= 0 && c >= 0 && r < size && c < size && data[r * size + c] === 1 };
}

export const escapeXml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

const isFinder = (r: number, c: number, size: number) => (r < 7 && (c < 7 || c >= size - 7)) || (r >= size - 7 && c < 7);

export interface RenderOptions {
  text: string;
  design: QrDesign;
  image?: CenterImage | null;
  /** Prefix for gradient ids, so several codes can share a page. */
  idPrefix?: string;
  /** The width/height attributes (the drawing scales to any size). */
  px?: number;
}

export interface RenderResult {
  svg: string;
  /** Size in SVG units (modules), frame included. */
  width: number;
  height: number;
  version: number;
  ecc: Ecc;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Where the center image goes and what it clears, in module units. */
function imageGeometry(size: number, margin: number, design: QrDesign) {
  const W = size + 2 * margin;
  const box = (size * design.image.size) / 100;
  const pad = (design.image.padding * W) / 512;
  const c = margin + size / 2;
  const backdrop = design.image.backdrop;
  if (backdrop === "circle") {
    const r = box / 2 + pad;
    // A picture's corners must stay inside the circle; the built-in icons are already round
    // (and have a margin in their 24-unit grid), so they use the whole box.
    const side = (box / 2) * Math.SQRT2 * 0.98;
    return {
      cleared: { kind: "circle" as const, cx: c, cy: c, r },
      image: { x: c - side / 2, y: c - side / 2, w: side, h: side },
      icon: { x: c - box / 2, y: c - box / 2, w: box, h: box },
      backdropPath: circlePath(c, c, r),
    };
  }
  const outer = box + 2 * pad;
  const cleared: Box = { x: c - outer / 2, y: c - outer / 2, w: outer, h: outer };
  const radius = backdrop === "rounded" ? outer * 0.2 : 0;
  return {
    cleared: { kind: "rect" as const, ...cleared },
    image: { x: c - box / 2, y: c - box / 2, w: box, h: box },
    icon: { x: c - box / 2, y: c - box / 2, w: box, h: box },
    backdropPath: backdrop === "none" ? "" : rectPath(cleared.x, cleared.y, cleared.w, cleared.h, [radius, radius, radius, radius]),
  };
}

type Cleared = ReturnType<typeof imageGeometry>["cleared"];

function overlaps(region: Cleared, x: number, y: number): boolean {
  if (region.kind === "rect") return x < region.x + region.w && x + 1 > region.x && y < region.y + region.h && y + 1 > region.y;
  const nx = Math.max(x, Math.min(region.cx, x + 1));
  const ny = Math.max(y, Math.min(region.cy, y + 1));
  return (nx - region.cx) ** 2 + (ny - region.cy) ** 2 < region.r ** 2;
}

function gradientDef(id: string, design: QrDesign, size: number, margin: number): string {
  const f = design.dotsFill;
  if (f.type === "solid") return "";
  const c = margin + size / 2;
  const stops = `<stop offset="0" stop-color="${f.color}"/><stop offset="1" stop-color="${f.color2}"/>`;
  if (f.type === "radial") {
    return `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${n(c)}" cy="${n(c)}" r="${n((size / 2) * Math.SQRT2)}">${stops}</radialGradient>`;
  }
  const a = (f.angle * Math.PI) / 180;
  const half = (size * (Math.abs(Math.cos(a)) + Math.abs(Math.sin(a)))) / 2;
  const dx = Math.cos(a) * half;
  const dy = Math.sin(a) * half;
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${n(c - dx)}" y1="${n(c - dy)}" x2="${n(c + dx)}" y2="${n(c + dy)}">${stops}</linearGradient>`;
}

/** The code itself, background and quiet zone included, at (0, 0), plus any gradient it needs. */
function codeLayer(matrix: QrMatrix, design: QrDesign, image: CenterImage | null, id: string) {
  const { size } = matrix;
  const m = design.margin;
  const W = size + 2 * m;
  const geo = image ? imageGeometry(size, m, design) : null;
  const clear = geo && design.image.clearDots ? geo.cleared : null;

  let dots = "";
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!matrix.dark(r, c) || isFinder(r, c, size)) continue;
      if (clear && overlaps(clear, m + c, m + r)) continue;
      const dark = (rr: number, cc: number) => matrix.dark(rr, cc) && !isFinder(rr, cc, size) && !(clear && overlaps(clear, m + cc, m + rr));
      dots += dotPath(design.dots, m + c, m + r, { top: dark(r - 1, c), right: dark(r, c + 1), bottom: dark(r + 1, c), left: dark(r, c - 1) });
    }
  }

  const gradientId = `${id}-dots`;
  const defs = gradientDef(gradientId, design, size, m);
  const dotsFill = design.dotsFill.type === "solid" ? design.dotsFill.color : `url(#${gradientId})`;
  const borderFill = design.markersSameAsDots ? dotsFill : design.markerBorderColor;
  const centerFill = design.markersSameAsDots ? dotsFill : design.markerCenterColor;

  const corners: [number, number][] = [
    [m, m],
    [m + size - 7, m],
    [m, m + size - 7],
  ];
  const borders = corners.map(([x, y]) => markerBorderPath(design.markerBorder, x, y)).join("");
  const centers = corners.map(([x, y]) => markerCenterPath(design.markerCenter, x, y)).join("");

  let body = design.transparent ? "" : `<rect width="${n(W)}" height="${n(W)}" fill="${design.background}"/>`;
  if (dots) body += `<path d="${dots}" fill="${dotsFill}"/>`;
  body += `<path d="${borders}" fill="${borderFill}" fill-rule="evenodd"/><path d="${centers}" fill="${centerFill}"/>`;

  if (image && geo) {
    if (geo.backdropPath) {
      const backdropColor = design.image.backdropColor ?? (design.transparent ? "#ffffff" : design.background);
      body += `<path d="${geo.backdropPath}" fill="${backdropColor}"/>`;
    }
    if (image.kind === "upload") {
      const b = geo.image;
      const href = escapeXml(image.dataUrl);
      body += `<image x="${n(b.x)}" y="${n(b.y)}" width="${n(b.w)}" height="${n(b.h)}" preserveAspectRatio="xMidYMid meet" href="${href}" xlink:href="${href}"/>`;
    } else {
      const b = geo.icon;
      const k = b.w / 24;
      const iconColor = design.dotsFill.color;
      body += `<g transform="translate(${n(b.x)} ${n(b.y)}) scale(${n(k)})" ${iconGroupAttrs(iconColor)}>${iconElements(image.id, iconColor)}</g>`;
    }
  }
  return { W, defs, body };
}

interface FrameLayout {
  width: number;
  height: number;
  codeX: number;
  codeY: number;
  under: string;
  over: string;
}

const LABEL_BAND = { s: 15, m: 19, l: 24 } as const;

function frameText(f: FrameSettings, cx: number, cy: number, band: number, maxWidth: number): string {
  const text = f.text.trim();
  if (!text) return "";
  // Rough bold glyph width, so long labels shrink to fit instead of overflowing.
  const perChar = f.font === "mono" ? 0.62 : 0.6;
  const size = Math.min(band * 0.5, maxWidth / Math.max(1, text.length * perChar));
  return `<text x="${n(cx)}" y="${n(cy + size * 0.35)}" text-anchor="middle" font-family="${escapeXml(FRAME_FONT_FAMILIES[f.font])}" font-size="${n(size)}" font-weight="700" fill="${f.textColor}">${escapeXml(text)}</text>`;
}

/** The frame drawn around a W×W code: its shapes go under the code, the label over it. */
function frameLayout(W: number, f: FrameSettings): FrameLayout {
  const s = W / 100;
  const band = LABEL_BAND[f.textSize] * s;
  const fill = (d: string, extra = "") => `<path d="${d}" fill="${f.color}"${extra}/>`;
  switch (f.style) {
    case "none":
      return { width: W, height: W, codeX: 0, codeY: 0, under: "", over: "" };
    case "box-bottom":
    case "badge": {
      const p = f.style === "badge" ? 8 * s : 5 * s;
      const r = f.style === "badge" ? 16 * s : 5 * s;
      const w = W + 2 * p;
      const h = p + W + band + p * 0.6;
      const window = rectPath(p, p, W, W);
      return {
        width: w,
        height: h,
        codeX: p,
        codeY: p,
        under: fill(rectPath(0, 0, w, h, [r, r, r, r]) + window, ` fill-rule="evenodd"`),
        over: frameText(f, w / 2, (p + W + h) / 2, band, w - 2 * p),
      };
    }
    case "box-top": {
      const p = 5 * s;
      const w = W + 2 * p;
      const top = p * 0.6 + band;
      const h = top + W + p;
      return {
        width: w,
        height: h,
        codeX: p,
        codeY: top,
        under: fill(rectPath(0, 0, w, h, [p, p, p, p]) + rectPath(p, top, W, W), ` fill-rule="evenodd"`),
        over: frameText(f, w / 2, top / 2, band, w - 2 * p),
      };
    }
    case "ticket": {
      const p = 5 * s;
      const w = W + 2 * p;
      const notchY = p + W + p * 0.5;
      const nr = 3.2 * s;
      const h = notchY + band + p * 0.4;
      const r = 4 * s;
      const outline =
        `M${n(r)} 0H${n(w - r)}A${n(r)} ${n(r)} 0 0 1 ${n(w)} ${n(r)}V${n(notchY - nr)}A${n(nr)} ${n(nr)} 0 0 0 ${n(w)} ${n(notchY + nr)}` +
        `V${n(h - r)}A${n(r)} ${n(r)} 0 0 1 ${n(w - r)} ${n(h)}H${n(r)}A${n(r)} ${n(r)} 0 0 1 0 ${n(h - r)}V${n(notchY + nr)}A${n(nr)} ${n(nr)} 0 0 0 0 ${n(notchY - nr)}V${n(r)}A${n(r)} ${n(r)} 0 0 1 ${n(r)} 0Z`;
      const dash = `<path d="M${n(nr + 2 * s)} ${n(notchY)}H${n(w - nr - 2 * s)}" stroke="${f.textColor}" stroke-opacity="0.55" stroke-width="${n(0.6 * s)}" stroke-dasharray="${n(2 * s)} ${n(1.6 * s)}" fill="none"/>`;
      return {
        width: w,
        height: h,
        codeX: p,
        codeY: p,
        under: fill(outline + rectPath(p, p, W, W), ` fill-rule="evenodd"`),
        over: dash + frameText(f, w / 2, (notchY + h) / 2, band, w - 2 * p),
      };
    }
    case "bubble": {
      const t = 2.6 * s;
      const w = W + 2 * t;
      const tipY = w + 2.5 * s;
      const top = tipY + 3.5 * s;
      const h = top + band;
      const cx = w / 2;
      const pointer = `M${n(cx)} ${n(tipY)}L${n(cx + 3.5 * s)} ${n(top + 0.5 * s)}H${n(cx - 3.5 * s)}Z`;
      return {
        width: w,
        height: h,
        codeX: t,
        codeY: t,
        under: fill(rectPath(0, 0, w, w, [3 * s, 3 * s, 3 * s, 3 * s]) + rectPath(t, t, W, W), ` fill-rule="evenodd"`) + fill(pointer + rectPath(0, top, w, band, [band / 2, band / 2, band / 2, band / 2])),
        over: frameText(f, cx, top + band / 2, band, w - band),
      };
    }
    case "phone": {
      const side = 6 * s;
      const top = 13 * s;
      const w = W + 2 * side;
      const h = top + W + band + 9 * s;
      const r = 12 * s;
      const details =
        `<path d="${rectPath(w / 2 - 8 * s, 5 * s, 16 * s, 2.6 * s, [1.3 * s, 1.3 * s, 1.3 * s, 1.3 * s])}" fill="${f.textColor}" fill-opacity="0.6"/>` +
        `<path d="${rectPath(w / 2 - 10 * s, h - 5 * s, 20 * s, 1.8 * s, [0.9 * s, 0.9 * s, 0.9 * s, 0.9 * s])}" fill="${f.textColor}" fill-opacity="0.6"/>`;
      return {
        width: w,
        height: h,
        codeX: side,
        codeY: top,
        under: fill(rectPath(0, 0, w, h, [r, r, r, r]) + rectPath(side, top, W, W), ` fill-rule="evenodd"`),
        over: details + frameText(f, w / 2, top + W + band / 2 + 1 * s, band, w - 2 * side),
      };
    }
    case "banner": {
      const t = 2.4 * s;
      const e = 5 * s;
      const ring = W + 2 * t;
      const w = ring + 2 * e;
      const top = ring + 2 * s;
      const tailTop = top + band * 0.25;
      const tailBottom = top + band * 1.25;
      const tailIn = e * 1.8;
      const h = tailBottom;
      const leftTail = `M0 ${n(tailTop)}H${n(tailIn)}V${n(tailBottom)}H0L${n(e * 0.7)} ${n((tailTop + tailBottom) / 2)}Z`;
      const rightTail = `M${n(w)} ${n(tailTop)}H${n(w - tailIn)}V${n(tailBottom)}H${n(w)}L${n(w - e * 0.7)} ${n((tailTop + tailBottom) / 2)}Z`;
      return {
        width: w,
        height: h,
        codeX: e + t,
        codeY: t,
        under:
          fill(rectPath(e, 0, ring, ring, [2 * s, 2 * s, 2 * s, 2 * s]) + rectPath(e + t, t, W, W), ` fill-rule="evenodd"`) +
          fill(leftTail + rightTail, ` fill-opacity="0.72"`) +
          fill(rectPath(e * 0.9, top, w - e * 1.8, band, [s, s, s, s])),
        over: frameText(f, w / 2, top + band / 2, band, w - e * 2.4),
      };
    }
  }
}

/** Throws QrContentTooLongError when the text doesn't fit in a QR code at this error correction level. */
export function renderQr({ text, design, image = null, idPrefix = "qr", px = 512 }: RenderOptions): RenderResult {
  const ecc = effectiveEcc(design, image);
  const matrix = qrMatrix(text, ecc);
  const code = codeLayer(matrix, design, image, idPrefix);
  const frame = frameLayout(code.W, design.frame);
  const scale = px / frame.width;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" version="1.1" ` +
    `width="${n(frame.width * scale)}" height="${n(frame.height * scale)}" viewBox="0 0 ${n(frame.width)} ${n(frame.height)}">` +
    (code.defs ? `<defs>${code.defs}</defs>` : "") +
    frame.under +
    `<g transform="translate(${n(frame.codeX)} ${n(frame.codeY)})">${code.body}</g>` +
    frame.over +
    `</svg>`;
  return { svg, width: frame.width, height: frame.height, version: matrix.version, ecc };
}
