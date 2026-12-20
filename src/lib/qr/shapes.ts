/**
 * Shapes for QR code modules ("dots") and the three corner markers, as SVG
 * path data in module units (1 = one module). Pure and DOM-free: used by the
 * renderer, by the style pickers' drawn samples and by the Node tests.
 */

export const DOT_STYLES = ["square", "rounded", "dots", "classy", "classy-rounded", "extra-rounded"] as const;
export type DotStyle = (typeof DOT_STYLES)[number];

export const MARKER_BORDER_STYLES = ["square", "rounded", "extra-rounded", "circle"] as const;
export type MarkerBorderStyle = (typeof MARKER_BORDER_STYLES)[number];

export const MARKER_CENTER_STYLES = ["square", "rounded", "circle"] as const;
export type MarkerCenterStyle = (typeof MARKER_CENTER_STYLES)[number];

export const DOT_LABELS: Record<DotStyle, string> = {
  square: "Square",
  rounded: "Rounded",
  dots: "Dots",
  classy: "Classy",
  "classy-rounded": "Classy rounded",
  "extra-rounded": "Extra rounded",
};
export const MARKER_BORDER_LABELS: Record<MarkerBorderStyle, string> = {
  square: "Square",
  rounded: "Rounded",
  "extra-rounded": "Extra rounded",
  circle: "Circle",
};
export const MARKER_CENTER_LABELS: Record<MarkerCenterStyle, string> = {
  square: "Square",
  rounded: "Rounded",
  circle: "Circle",
};

/** Numbers in path data: at most 3 decimals, no trailing zeros. */
export const n = (v: number) => String(Math.round(v * 1000) / 1000);

/** A rectangle with corner radii [top-left, top-right, bottom-right, bottom-left], drawn clockwise. */
export function rectPath(x: number, y: number, w: number, h: number, r: [number, number, number, number] = [0, 0, 0, 0]): string {
  const [tl, tr, br, bl] = r;
  let d = `M${n(x + tl)} ${n(y)}H${n(x + w - tr)}`;
  if (tr) d += `A${n(tr)} ${n(tr)} 0 0 1 ${n(x + w)} ${n(y + tr)}`;
  d += `V${n(y + h - br)}`;
  if (br) d += `A${n(br)} ${n(br)} 0 0 1 ${n(x + w - br)} ${n(y + h)}`;
  d += `H${n(x + bl)}`;
  if (bl) d += `A${n(bl)} ${n(bl)} 0 0 1 ${n(x)} ${n(y + h - bl)}`;
  d += `V${n(y + tl)}`;
  if (tl) d += `A${n(tl)} ${n(tl)} 0 0 1 ${n(x + tl)} ${n(y)}`;
  return `${d}Z`;
}

/** A circle, drawn clockwise like rectPath so overlapping shapes never cancel out. */
export function circlePath(cx: number, cy: number, r: number): string {
  return `M${n(cx - r)} ${n(cy)}A${n(r)} ${n(r)} 0 1 1 ${n(cx + r)} ${n(cy)}A${n(r)} ${n(r)} 0 1 1 ${n(cx - r)} ${n(cy)}Z`;
}

export interface Neighbours {
  top: boolean;
  right: boolean;
  bottom: boolean;
  left: boolean;
}

// Modules that touch a neighbour overlap it slightly, so no hairline shows
// between them when the image is scaled.
const OVERLAP = 0.04;

/**
 * One dark module at (x, y). Rounded styles round only the corners that
 * aren't joined to a neighbour, so runs of modules read as one shape.
 */
export function dotPath(style: DotStyle, x: number, y: number, nb: Neighbours): string {
  if (style === "dots") return circlePath(x + 0.5, y + 0.5, 0.47);
  const w = 1 + (nb.right ? OVERLAP : 0);
  const h = 1 + (nb.bottom ? OVERLAP : 0);
  const free = {
    tl: !nb.top && !nb.left,
    tr: !nb.top && !nb.right,
    br: !nb.bottom && !nb.right,
    bl: !nb.bottom && !nb.left,
  };
  const radius = (corner: keyof typeof free, r: number) => (free[corner] ? r : 0);
  switch (style) {
    case "square":
      return rectPath(x, y, w, h);
    case "rounded":
      return rectPath(x, y, w, h, [radius("tl", 0.3), radius("tr", 0.3), radius("br", 0.3), radius("bl", 0.3)]);
    case "extra-rounded":
      return rectPath(x, y, w, h, [radius("tl", 0.5), radius("tr", 0.5), radius("br", 0.5), radius("bl", 0.5)]);
    case "classy":
      return rectPath(x, y, w, h, [radius("tl", 0.5), 0, radius("br", 0.5), 0]);
    case "classy-rounded":
      return rectPath(x, y, w, h, [radius("tl", 0.5), radius("tr", 0.18), radius("br", 0.5), radius("bl", 0.18)]);
  }
}

/** The 7×7 ring of a corner marker at (x, y): outer and inner outline, for fill-rule="evenodd". */
export function markerBorderPath(style: MarkerBorderStyle, x: number, y: number): string {
  switch (style) {
    case "square":
      return rectPath(x, y, 7, 7) + rectPath(x + 1, y + 1, 5, 5);
    case "rounded":
      return rectPath(x, y, 7, 7, [1.6, 1.6, 1.6, 1.6]) + rectPath(x + 1, y + 1, 5, 5, [0.8, 0.8, 0.8, 0.8]);
    case "extra-rounded":
      return rectPath(x, y, 7, 7, [2.7, 2.7, 2.7, 2.7]) + rectPath(x + 1, y + 1, 5, 5, [1.8, 1.8, 1.8, 1.8]);
    case "circle":
      return circlePath(x + 3.5, y + 3.5, 3.5) + circlePath(x + 3.5, y + 3.5, 2.5);
  }
}

/** The 3×3 centre of a corner marker at (x, y). */
export function markerCenterPath(style: MarkerCenterStyle, x: number, y: number): string {
  switch (style) {
    case "square":
      return rectPath(x + 2, y + 2, 3, 3);
    case "rounded":
      return rectPath(x + 2, y + 2, 3, 3, [0.9, 0.9, 0.9, 0.9]);
    case "circle":
      return circlePath(x + 3.5, y + 3.5, 1.5);
  }
}

/** Path data for a grid of modules (true = dark), using the same neighbour rules as the code. */
export function modulesPath(style: DotStyle, grid: readonly (readonly boolean[])[], offsetX = 0, offsetY = 0): string {
  let d = "";
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      if (!grid[r][c]) continue;
      d += dotPath(style, offsetX + c, offsetY + r, {
        top: !!grid[r - 1]?.[c],
        right: !!grid[r][c + 1],
        bottom: !!grid[r + 1]?.[c],
        left: !!grid[r][c - 1],
      });
    }
  }
  return d;
}

/** A small fixed pattern for the dot-style picker samples (5×5 modules). */
export const SAMPLE_GRID: readonly (readonly boolean[])[] = [
  [true, true, false, true, false],
  [true, false, false, true, true],
  [false, false, true, false, true],
  [true, true, true, false, false],
  [false, true, false, true, true],
].map((row) => row.map(Boolean));
