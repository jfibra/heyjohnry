/**
 * SERP snippet preview: fits a title and description to the pixel widths
 * Google results are commonly measured at, the way Google cuts them off.
 *
 * Google doesn't publish limits and may rewrite titles and descriptions.
 * These are the working targets SEO tools use: about 600 px for a title in
 * 20 px Arial, about 920 px of description on desktop and 680 px on phones
 * (14 px Arial), roughly 155 and 120 characters.
 *
 * Plain TypeScript, no imports. The page measures with a canvas; tests and
 * the first render use estimateWidth.
 */

/** Arial, or a font with the same widths (Liberation Sans, Arimo) where Arial isn't installed. */
const FAMILY = "Arial, 'Liberation Sans', Arimo, Helvetica, sans-serif";
export const TITLE_FONT = `20px ${FAMILY}`;
export const DESCRIPTION_FONT = `14px ${FAMILY}`;
export const PREVIEW_FONT_FAMILY = FAMILY;
export const LIMITS = { title: 600, description: { desktop: 920, mobile: 680 } } as const;
export const SHORT = { title: 30, description: 70 } as const;

export type Device = "desktop" | "mobile";
export type Measure = (text: string, font: string) => number;

/** Arial advance widths per 1,000 units of font size, for the characters that differ most. */
const ARIAL: Record<string, number> = {
  " ": 278, "!": 278, '"': 355, "'": 191, "(": 333, ")": 333, ",": 278, "-": 333, ".": 278, "/": 278, ":": 278, ";": 278, "|": 260,
  f: 278, i: 222, j: 222, l: 222, r: 333, t: 278, m: 833, w: 722, c: 500, k: 500, s: 500, v: 500, x: 500, y: 500, z: 500,
  I: 278, J: 500, M: 833, W: 944, "@": 1015, "%": 889, "&": 667, "—": 1000, "–": 556, "₱": 556,
};

/** An estimate of Arial's width in pixels, close to a canvas measurement for ordinary text. */
export function estimateWidth(text: string, font: string): number {
  const size = Number(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? 16);
  let units = 0;
  for (const ch of text) {
    if (ch in ARIAL) units += ARIAL[ch];
    else if (/[0-9]/.test(ch)) units += 556;
    else if (/[A-Z]/.test(ch)) units += 667;
    else if (/[a-z]/.test(ch)) units += 556;
    else units += 600;
  }
  return (units / 1000) * size;
}

export interface Fitted {
  /** What Google would show, with " ..." when cut. */
  text: string;
  truncated: boolean;
  /** The full text's width in pixels. */
  width: number;
}

const clean = (text: string) => text.replace(/\s+/g, " ").trim();

/** Cuts text to fit maxPx the way Google does: at a word break, ending in " ...". */
export function fitToWidth(text: string, maxPx: number, font: string, measure: Measure = estimateWidth): Fitted {
  const full = clean(text);
  const width = measure(full, font);
  if (width <= maxPx) return { text: full, truncated: false, width };
  const fits = (n: number) => measure(`${full.slice(0, n).trimEnd()} ...`, font) <= maxPx;
  let lo = 0;
  let hi = full.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (fits(mid)) lo = mid;
    else hi = mid - 1;
  }
  let cut = full.slice(0, lo);
  // Prefer ending on a whole word, unless that throws away too much.
  const space = cut.lastIndexOf(" ");
  if (lo < full.length && full[lo] !== " " && space > lo * 0.6) cut = cut.slice(0, space);
  cut = cut.trimEnd().replace(/[\s,;:|\-–—]+$/, "");
  return { text: `${cut} ...`, truncated: true, width };
}

/** Phone results: the title wraps word by word, and what doesn't fit on `maxLines` lines is cut with " ...". */
export function fitLines(text: string, lineWidth: number, maxLines: number, font: string, measure: Measure = estimateWidth): Fitted {
  const full = clean(text);
  const width = measure(full, font);
  const words = full.split(" ").filter(Boolean);
  const lines: string[] = [];
  let current = "";
  let i = 0;
  for (; i < words.length; i++) {
    const candidate = current ? `${current} ${words[i]}` : words[i];
    if (!current || measure(candidate, font) <= lineWidth) {
      current = candidate;
      continue;
    }
    lines.push(current);
    current = words[i];
    if (lines.length === maxLines) break;
  }
  if (i === words.length) {
    if (current) lines.push(current);
    if (lines.length <= maxLines) return { text: full, truncated: false, width };
  }
  let last = lines[maxLines - 1];
  while (last.includes(" ") && measure(`${last} ...`, font) > lineWidth) last = last.slice(0, last.lastIndexOf(" "));
  lines.length = maxLines;
  lines[maxLines - 1] = `${last.replace(/[\s,;:|\-–—]+$/, "")} ...`;
  return { text: lines.join(" "), truncated: true, width };
}

/** Phone results are about 328 pixels wide; titles get up to two lines. */
export const PHONE = { width: 328, titleLines: 2 } as const;

export type Verdict = "empty" | "short" | "good" | "long";

export function verdict(kind: "title" | "description", text: string, width: number, device: Device = "desktop"): Verdict {
  const chars = clean(text).length;
  if (chars === 0) return "empty";
  const limit = kind === "title" ? LIMITS.title : LIMITS.description[device];
  if (width > limit) return "long";
  return chars < SHORT[kind] ? "short" : "good";
}

/** "https://www.example.com › blog › my-post", as Google shows the address above a result. */
export function displayUrl(input: string): { origin: string; path: string[] } | null {
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(input.trim()) ? input.trim() : `https://${input.trim()}`);
  } catch {
    return null;
  }
  if (!url.hostname.includes(".")) return null;
  const segments = url.pathname
    .split("/")
    .filter(Boolean)
    .map((s) => {
      try {
        return decodeURIComponent(s);
      } catch {
        return s;
      }
    });
  const path = segments.length > 3 ? [...segments.slice(0, 2), "..."] : segments;
  return { origin: url.origin, path };
}

/** A site name from the address when none is given: "www.my-shop.com.ph" → "My Shop". */
export function siteNameFrom(input: string): string {
  const u = displayUrl(input);
  if (!u) return "";
  const host = new URL(u.origin).hostname.replace(/^www\./, "");
  const label = host.split(".")[0];
  return label
    .split(/[-_]/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");
}

export interface Part {
  text: string;
  bold: boolean;
}

/** Splits text so the words of the search are bold, as Google does. */
export function boldWords(text: string, query: string): Part[] {
  const words = [...new Set(query.toLowerCase().split(/\s+/).filter((w) => w.length >= 2))].map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!words.length || !text) return text ? [{ text, bold: false }] : [];
  const re = new RegExp(`(?<![\\p{L}\\p{N}])(${words.join("|")})(?![\\p{L}\\p{N}])`, "giu");
  const parts: Part[] = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index! > last) parts.push({ text: text.slice(last, m.index), bold: false });
    parts.push({ text: m[0], bold: true });
    last = m.index! + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), bold: false });
  return parts;
}

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The two tags to paste into the page's head. */
export function metaTags(title: string, description: string): string {
  return `<title>${escapeHtml(clean(title))}</title>\n<meta name="description" content="${escapeHtml(clean(description))}">`;
}

/** "Dec 21, 2026" for the date Google sometimes shows before a description. */
export function snippetDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return "";
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const month = months[Number(m[2]) - 1];
  return month ? `${month} ${Number(m[3])}, ${m[1]}` : "";
}
