/**
 * Geometry for the image resizer when the new size has a different shape
 * from the image: crop (default), fit with padding, or stretch.
 */

export type FitMode = "crop" | "fit" | "stretch";

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** True when two sizes have the same aspect ratio (within 0.5%, so rounding doesn't count as a change). */
export function sameRatio(w1: number, h1: number, w2: number, h2: number, tolerance = 0.005): boolean {
  if (w1 <= 0 || h1 <= 0 || w2 <= 0 || h2 <= 0) return true;
  return Math.abs(w1 / h1 / (w2 / h2) - 1) <= tolerance;
}

/**
 * The crop area in source pixels: the largest rectangle with the target's
 * shape, divided by `zoom` (1 = as large as possible), centred on `center`
 * (0–1 of the source) and kept inside the image.
 */
export function cropRect(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  zoom = 1,
  center: { x: number; y: number } = { x: 0.5, y: 0.5 },
): Rect {
  const ratio = dstW / dstH;
  let width = srcW;
  let height = srcW / ratio;
  if (height > srcH) {
    height = srcH;
    width = srcH * ratio;
  }
  const z = Math.max(1, zoom);
  width /= z;
  height /= z;
  return clampRect({ x: center.x * srcW - width / 2, y: center.y * srcH - height / 2, width, height }, srcW, srcH);
}

/** Moves a rectangle back inside the image without changing its size. */
export function clampRect(rect: Rect, srcW: number, srcH: number): Rect {
  const width = Math.min(rect.width, srcW);
  const height = Math.min(rect.height, srcH);
  return {
    x: Math.min(Math.max(0, rect.x), srcW - width),
    y: Math.min(Math.max(0, rect.y), srcH - height),
    width,
    height,
  };
}

/** Centre of a crop rectangle as 0–1 of the source (to keep the position when the zoom or size changes). */
export function rectCenter(rect: Rect, srcW: number, srcH: number): { x: number; y: number } {
  return { x: (rect.x + rect.width / 2) / srcW, y: (rect.y + rect.height / 2) / srcH };
}

/** Where to take pixels from (s*) and where to put them (d*) on the target canvas. */
export interface DrawPlan {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  dx: number;
  dy: number;
  dw: number;
  dh: number;
  /** True when the canvas has empty areas to fill (fit mode with a different shape). */
  padded: boolean;
}

export function drawPlan(mode: FitMode, srcW: number, srcH: number, dstW: number, dstH: number, crop?: Rect): DrawPlan {
  const whole = { sx: 0, sy: 0, sw: srcW, sh: srcH };
  if (sameRatio(srcW, srcH, dstW, dstH) || mode === "stretch") {
    return { ...whole, dx: 0, dy: 0, dw: dstW, dh: dstH, padded: false };
  }
  if (mode === "fit") {
    const scale = Math.min(dstW / srcW, dstH / srcH);
    const dw = srcW * scale;
    const dh = srcH * scale;
    return { ...whole, dx: (dstW - dw) / 2, dy: (dstH - dh) / 2, dw, dh, padded: true };
  }
  const r = crop ? clampRect(crop, srcW, srcH) : cropRect(srcW, srcH, dstW, dstH);
  return { sx: r.x, sy: r.y, sw: r.width, sh: r.height, dx: 0, dy: 0, dw: dstW, dh: dstH, padded: false };
}

/**
 * How the new size is chosen, so one setting works for a batch of images
 * of different sizes: a percentage of each image, a width or height with
 * the other side following each image's shape, or one exact size for all.
 */
export type SizeRule =
  | { kind: "percent"; percent: number }
  | { kind: "width"; width: number }
  | { kind: "height"; height: number }
  | { kind: "exact"; width: number; height: number };

/** The size a rule gives an image of srcW × srcH (0 when the rule's number is 0 or missing). */
export function dimsFor(rule: SizeRule, srcW: number, srcH: number): { width: number; height: number } {
  const r = (v: number) => (Number.isFinite(v) && v > 0 ? Math.max(1, Math.round(v)) : 0);
  switch (rule.kind) {
    case "percent":
      return { width: r((srcW * rule.percent) / 100), height: r((srcH * rule.percent) / 100) };
    case "width":
      return { width: r(rule.width), height: r(rule.width) && r((rule.width * srcH) / srcW) };
    case "height":
      return { width: r(rule.height) && r((rule.height * srcW) / srcH), height: r(rule.height) };
    default:
      return { width: r(rule.width), height: r(rule.height) };
  }
}
