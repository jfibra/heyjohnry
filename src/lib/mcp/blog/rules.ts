/**
 * Checks the connector applies to what an agent writes: no raw HTML or
 * unsafe links in the Markdown, cover images only from Studio's storage or
 * the site itself, the scheduling window, duplicate titles, and what an
 * uploaded image really is (from its bytes, not its name or headers).
 * No imports beyond the config, so it is unit tested directly.
 */
import { COVER_MAX_BYTES, SCHEDULE_MAX_LEAD_MS, SCHEDULE_MIN_LEAD_MS } from "../config.ts";

/** The Studio uploader's bucket; the agent's covers go to the same folder. */
export const COVER_BUCKET = "heyjohnry";
export const COVER_FOLDER = "blog";

// ---------------------------------------------------------------------------
// Markdown content
// ---------------------------------------------------------------------------

/** Code (fenced blocks and `inline` spans) and HTML comments, which may legitimately contain "<tags>". */
function withoutCodeAndComments(markdown: string): string {
  const kept: string[] = [];
  let fence: string | null = null;
  for (const line of markdown.replace(/<!--[\s\S]*?-->/g, "").split("\n")) {
    const marker = /^\s{0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (fence) {
      if (marker && marker[0] === fence[0] && marker.length >= fence.length) fence = null;
      continue;
    }
    if (marker) {
      fence = marker;
      continue;
    }
    kept.push(line);
  }
  return kept.join("\n").replace(/(`+)[^`]*?\1/g, "");
}

/**
 * The first raw HTML tag outside code and comments, or null. The site's
 * renderer never outputs HTML (it shows tags as literal text), so posts are
 * refused rather than published with "<div>" in the middle of a sentence.
 * <!-- comments --> stay allowed: Studio hides them (TODO-JOHNRY notes).
 */
export function findRawHtml(markdown: string): string | null {
  const m = /<\/?[A-Za-z][A-Za-z0-9-]*(?:\s[^<>]*)?\/?>/.exec(withoutCodeAndComments(markdown));
  return m ? m[0].slice(0, 60) : null;
}

const SAFE_SCHEME = /^(https?:|mailto:|tel:)/i;

/** Link and image targets in Markdown ([text](url) and ![alt](url)). */
function linkTargets(markdown: string): { url: string; image: boolean }[] {
  const out: { url: string; image: boolean }[] = [];
  const re = /(!?)\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g;
  for (const m of withoutCodeAndComments(markdown).matchAll(re)) out.push({ url: m[2]!, image: m[1] === "!" });
  return out;
}

/** The first link that isn't http(s), mailto, tel or a path on this site, e.g. javascript: or data:. */
export function findUnsafeLink(markdown: string): string | null {
  for (const { url } of linkTargets(markdown)) {
    const target = url.trim();
    if (target.startsWith("/") && !target.startsWith("//")) continue;
    if (target.startsWith("#")) continue;
    if (SAFE_SCHEME.test(target)) continue;
    // A relative path like "other-post" has no scheme; anything with "scheme:" does.
    if (!/^[a-z][a-z0-9+.-]*:/i.test(target) && !target.startsWith("//")) continue;
    return target.slice(0, 80);
  }
  return null;
}

/** Images the site won't show (not on heyjohnry.com or in Studio's storage). A warning, not an error. */
export function externalImages(markdown: string, storageOrigin: string): string[] {
  return linkTargets(markdown)
    .filter((l) => l.image)
    .map((l) => l.url)
    .filter((url) => !(url.startsWith("/") && !url.startsWith("//")) && !url.startsWith(`${storageOrigin}/storage/v1/object/public/`));
}

/** The page shows the title itself and skips a leading # heading. */
export function startsWithH1(markdown: string): boolean {
  return /^\s*#\s+\S/.test(markdown);
}

// ---------------------------------------------------------------------------
// Cover images
// ---------------------------------------------------------------------------
export function coverPublicPrefix(storageOrigin: string): string {
  return `${storageOrigin}/storage/v1/object/public/${COVER_BUCKET}/`;
}

/**
 * A cover the site will actually show: one uploaded to Studio's storage
 * (upload_cover_image returns these) or a path on this site, such as
 * /blog/default.png. Other hosts are dropped by the site, so they're refused.
 */
export function checkCoverUrl(value: string, storageOrigin: string): { ok: true; url: string } | { ok: false; error: string } {
  const url = value.trim();
  if (url.length > 2048) return { ok: false, error: "cover_image_url is too long." };
  if (url.startsWith("/") && !url.startsWith("//") && !url.includes("\\") && !/\s/.test(url)) return { ok: true, url };
  if (url.startsWith(coverPublicPrefix(storageOrigin)) && !url.includes("..")) {
    try {
      new URL(url);
      return { ok: true, url };
    } catch {
      // falls through
    }
  }
  return {
    ok: false,
    error: "Use a URL returned by upload_cover_image (or a path on heyjohnry.com such as /blog/default.png). Other image hosts aren't shown on the site; upload the image first.",
  };
}

// ---------------------------------------------------------------------------
// Scheduling
// ---------------------------------------------------------------------------
const ISO_WITH_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}:\d{2})$/;

/**
 * publish_at for a scheduled post: an ISO 8601 time with a time zone, at
 * least an hour and at most 90 days ahead, so there is always time to
 * review a post before it goes live.
 */
export function checkPublishAt(value: string, now: number): { ok: true; iso: string } | { ok: false; error: string } {
  const text = value.trim();
  if (!ISO_WITH_ZONE.test(text)) {
    return { ok: false, error: "publish_at must be an ISO 8601 time with a time zone, e.g. 2026-12-24T09:00:00+08:00 (9 AM Manila time)." };
  }
  // Date.parse quietly rolls 2027-02-30 over to March 2 and accepts 24:00; refuse both.
  const [y, mo, d, h] = text.slice(0, 13).split(/[-T]/).map(Number) as [number, number, number, number];
  const daysInMonth = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const ms = Date.parse(text);
  if (Number.isNaN(ms) || mo < 1 || mo > 12 || d < 1 || d > daysInMonth || h > 23) {
    return { ok: false, error: "publish_at isn't a real date and time." };
  }
  if (ms < now + SCHEDULE_MIN_LEAD_MS) {
    return { ok: false, error: "publish_at must be at least 1 hour from now, so there is time to review the post. Use a later time, or save it as a draft." };
  }
  if (ms > now + SCHEDULE_MAX_LEAD_MS) return { ok: false, error: "publish_at can be at most 90 days from now." };
  return { ok: true, iso: new Date(ms).toISOString() };
}

/** Titles count as duplicates ignoring case, spacing and curly quotes. */
export function normalizeTitle(title: string): string {
  return title
    .normalize("NFKC")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

// ---------------------------------------------------------------------------
// Image files
// ---------------------------------------------------------------------------
export type CoverType = "png" | "jpeg" | "webp";
export const COVER_MIME: Record<CoverType, string> = { png: "image/png", jpeg: "image/jpeg", webp: "image/webp" };
export const COVER_EXT: Record<CoverType, string> = { png: "png", jpeg: "jpg", webp: "webp" };

export interface SniffedImage {
  type: CoverType;
  width: number | null;
  height: number | null;
}

const u16be = (b: Uint8Array, i: number) => (b[i]! << 8) | b[i + 1]!;
const u32be = (b: Uint8Array, i: number) => ((b[i]! << 24) >>> 0) + (b[i + 1]! << 16) + (b[i + 2]! << 8) + b[i + 3]!;
const u24le = (b: Uint8Array, i: number) => b[i]! | (b[i + 1]! << 8) | (b[i + 2]! << 16);
const ascii = (b: Uint8Array, i: number, n: number) => String.fromCharCode(...b.subarray(i, i + n));

function jpegSize(b: Uint8Array): { width: number; height: number } | null {
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) return null;
    const marker = b[i + 1]!;
    if (marker === 0xff) {
      i++;
      continue;
    }
    if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      i += 2;
      continue;
    }
    const length = u16be(b, i + 2);
    // Start-of-frame markers carry the size (C4 DHT, C8 JPG and CC DAC aren't frames).
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: u16be(b, i + 5), width: u16be(b, i + 7) };
    }
    i += 2 + length;
  }
  return null;
}

/** What the bytes are: PNG, JPEG or WebP (with the size when it can be read), or null for anything else. */
export function sniffImage(bytes: Uint8Array): SniffedImage | null {
  const b = bytes;
  if (b.length >= 24 && b[0] === 0x89 && ascii(b, 1, 3) === "PNG" && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) {
    return { type: "png", width: ascii(b, 12, 4) === "IHDR" ? u32be(b, 16) : null, height: ascii(b, 12, 4) === "IHDR" ? u32be(b, 20) : null };
  }
  if (b.length >= 4 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
    const size = jpegSize(b);
    return { type: "jpeg", width: size?.width ?? null, height: size?.height ?? null };
  }
  if (b.length >= 16 && ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 4) === "WEBP") {
    const chunk = ascii(b, 12, 4);
    if (chunk === "VP8X" && b.length >= 30) return { type: "webp", width: u24le(b, 24) + 1, height: u24le(b, 27) + 1 };
    if (chunk === "VP8L" && b.length >= 25 && b[20] === 0x2f) {
      const bits = b[21]! | (b[22]! << 8) | (b[23]! << 16) | (b[24]! << 24);
      return { type: "webp", width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
    }
    if (chunk === "VP8 " && b.length >= 30 && b[23] === 0x9d && b[24] === 0x01 && b[25] === 0x2a) {
      return { type: "webp", width: u16le(b, 26) & 0x3fff, height: u16le(b, 28) & 0x3fff };
    }
    return { type: "webp", width: null, height: null };
  }
  return null;
}

function u16le(b: Uint8Array, i: number): number {
  return b[i]! | (b[i + 1]! << 8);
}

/** A cover upload's bytes: must be a PNG, JPEG or WebP of at most 5 MB. */
export function checkCoverBytes(bytes: Uint8Array): { ok: true; image: SniffedImage } | { ok: false; error: string } {
  if (bytes.length === 0) return { ok: false, error: "The image is empty." };
  if (bytes.length > COVER_MAX_BYTES) return { ok: false, error: `The image is ${(bytes.length / 1024 / 1024).toFixed(1)} MB; the limit is 5 MB.` };
  const image = sniffImage(bytes);
  if (!image) return { ok: false, error: "That file isn't a PNG, JPEG or WebP image." };
  return { ok: true, image };
}

/** base64 or a data: URL; returns the bytes or why not. */
export function decodeBase64Image(input: string, maxBytes: number): { ok: true; bytes: Uint8Array } | { ok: false; error: string } {
  let data = input.trim();
  const dataUrl = /^data:([^;,]+)?(;[^,]*)?,/i.exec(data);
  if (dataUrl) {
    if (!/;base64/i.test(dataUrl[2] ?? "")) return { ok: false, error: "data: URLs must be base64-encoded." };
    data = data.slice(dataUrl[0].length);
  }
  data = data.replace(/\s+/g, "");
  if (!data || !/^[A-Za-z0-9+/_-]+={0,2}$/.test(data)) return { ok: false, error: "image_base64 isn't valid base64." };
  if (Math.floor((data.length * 3) / 4) > maxBytes + 3) {
    return { ok: false, error: `base64 images can be at most ${Math.round(maxBytes / 1024 / 1024)} MB. For a larger file, pass a public image_url instead.` };
  }
  const bytes = new Uint8Array(Buffer.from(data.replace(/-/g, "+").replace(/_/g, "/"), "base64"));
  return { ok: true, bytes };
}
