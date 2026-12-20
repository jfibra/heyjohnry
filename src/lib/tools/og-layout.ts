/**
 * Text layout for the OG image generator: the title shrinks to fit, is
 * capped at three lines with an ellipsis, and the subtitle and footer row
 * always keep their space. `measure` returns the width of a string at a
 * font size (a canvas measureText in the browser, an estimate in tests).
 */

export type Measure = (text: string, fontSize: number, role?: "title" | "subtitle") => number;

export interface FitOptions {
  maxWidth: number;
  maxLines: number;
  maxSize: number;
  minSize: number;
  step?: number;
}

export interface FitResult {
  fontSize: number;
  lines: string[];
  /** True when the text didn't fit in maxLines at minSize and was cut with "…". */
  truncated: boolean;
}

/** Splits a word that's wider than the line into pieces that fit. */
function breakWord(word: string, maxWidth: number, size: number, measure: Measure): string[] {
  const parts: string[] = [];
  let current = "";
  for (const ch of Array.from(word)) {
    if (current && measure(current + ch, size) > maxWidth) {
      parts.push(current);
      current = ch;
    } else {
      current += ch;
    }
  }
  if (current) parts.push(current);
  return parts;
}

/** Greedy word wrap at one font size. */
export function wrapText(text: string, maxWidth: number, size: number, measure: Measure): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const pieces = measure(word, size) > maxWidth ? breakWord(word, maxWidth, size, measure) : [word];
    for (const piece of pieces) {
      const candidate = line ? `${line} ${piece}` : piece;
      if (line && measure(candidate, size) > maxWidth) {
        lines.push(line);
        line = piece;
      } else {
        line = candidate;
      }
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Cuts the last line so that it ends with "…" and still fits. */
function ellipsize(line: string, maxWidth: number, size: number, measure: Measure): string {
  let text = line.replace(/[\s.,;:!?-]+$/, "");
  while (text && measure(`${text}…`, size) > maxWidth) {
    const lastSpace = text.lastIndexOf(" ");
    text = (lastSpace > 0 ? text.slice(0, lastSpace) : text.slice(0, -1)).replace(/[\s.,;:!?-]+$/, "");
  }
  return `${text}…`;
}

/** The largest size (maxSize → minSize) at which the text fits in maxLines; otherwise minSize, cut with an ellipsis. */
export function fitText(text: string, opts: FitOptions, measure: Measure): FitResult {
  const step = opts.step ?? 2;
  for (let size = opts.maxSize; size >= opts.minSize; size -= step) {
    const lines = wrapText(text, opts.maxWidth, size, measure);
    if (lines.length <= opts.maxLines) return { fontSize: size, lines, truncated: false };
  }
  const size = opts.minSize;
  const lines = wrapText(text, opts.maxWidth, size, measure);
  const kept = lines.slice(0, opts.maxLines);
  kept[kept.length - 1] = ellipsize(`${kept[kept.length - 1]} ${lines[opts.maxLines] ?? ""}`, opts.maxWidth, size, measure);
  return { fontSize: size, lines: kept, truncated: true };
}

/** A card's text boxes, top to bottom, in canvas pixels (baselines in `baselines`). */
export interface CardLayout {
  title: FitResult & { baselines: number[]; lineHeight: number; top: number; bottom: number };
  subtitle: FitResult & { baselines: number[]; lineHeight: number; top: number; bottom: number };
  /** Top of the footer row (divider line); nothing above may reach it. */
  footerTop: number;
}

export interface CardBox {
  width: number;
  height: number;
  /** Left/right padding. */
  padX: number;
  /** Where the title area starts (below the category badge). */
  top: number;
  /** Height of the footer row at the bottom (divider + brand/domain). */
  footer: number;
}

/** Limits for a template's text, before `scale`. Defaults: a 3-line title of 30–68px and a 2-line subtitle of 20–26px. */
export interface CardText {
  titleLines?: number;
  titleMax?: number;
  titleMin?: number;
  subLines?: number;
  subMax?: number;
  subMin?: number;
}

export const LINE_HEIGHT = 1.16;
const SUBTITLE_LINE_HEIGHT = 1.3;
const GAP = 22;

/**
 * Lays out the title and subtitle between the badge and the footer row.
 * The subtitle (up to 2 lines by default) is fitted first and its space
 * reserved; the title gets the rest (up to 3 lines by default).
 */
export function layoutCard(title: string, subtitle: string, box: CardBox, measure: Measure, scale = 1, text: CardText = {}): CardLayout {
  const maxWidth = box.width - box.padX * 2;
  const footerTop = box.height - box.footer;
  const s = (n: number) => Math.round(n * scale);
  const { titleLines = 3, titleMax = 68, titleMin = 30, subLines = 2, subMax = 26, subMin = 20 } = text;
  const measureTitle: Measure = (t, size) => measure(t, size, "title");
  const measureSub: Measure = (t, size) => measure(t, size, "subtitle");

  const sub = subtitle.trim()
    ? fitText(subtitle, { maxWidth, maxLines: subLines, maxSize: s(subMax), minSize: s(subMin), step: 1 }, measureSub)
    : { fontSize: s(24), lines: [], truncated: false };
  const subLineHeight = sub.fontSize * SUBTITLE_LINE_HEIGHT;
  const subHeight = sub.lines.length * subLineHeight;

  // Title space: from `top` to above the subtitle and its gap, with a gap above the footer.
  const titleSpace = footerTop - GAP - (subHeight ? subHeight + GAP : 0) - box.top;
  // How many lines of a size fit in the space (at most titleLines): a short
  // title can be large on fewer lines; a long one gets more, smaller lines.
  const linesAt = (size: number) => Math.max(1, Math.min(titleLines, Math.floor(titleSpace / (size * LINE_HEIGHT))));
  const minSize = Math.max(8, Math.min(s(titleMin), Math.floor(titleSpace / LINE_HEIGHT)));
  let fit: FitResult | null = null;
  for (let size = Math.max(minSize, s(titleMax)); size >= minSize && !fit; size -= 2) {
    const lines = wrapText(title, maxWidth, size, measureTitle);
    if (lines.length <= linesAt(size)) fit = { fontSize: size, lines, truncated: false };
  }
  fit ??= fitText(title, { maxWidth, maxLines: linesAt(minSize), maxSize: minSize, minSize }, measureTitle);
  const lineHeight = fit.fontSize * LINE_HEIGHT;
  // Baseline sits about 0.8 em below the top of a line box.
  const titleBaselines = fit.lines.map((_, i) => box.top + i * lineHeight + fit.fontSize * 0.86);
  const titleBottom = box.top + fit.lines.length * lineHeight;
  const subTop = titleBottom + (fit.lines.length ? GAP : 0);
  const subBaselines = sub.lines.map((_, i) => subTop + i * subLineHeight + sub.fontSize * 0.9);

  return {
    title: { ...fit, baselines: titleBaselines, lineHeight, top: box.top, bottom: titleBottom },
    subtitle: { ...sub, baselines: subBaselines, lineHeight: subLineHeight, top: subTop, bottom: subTop + subHeight },
    footerTop,
  };
}
