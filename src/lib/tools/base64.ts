/**
 * Base64 (RFC 4648) for the Base64 and JWT tools: text and bytes, standard
 * and URL-safe alphabets, data URIs, and a few file signatures so decoded
 * files can be previewed and saved with the right extension. No imports, so
 * it runs in the browser and in unit tests.
 */

const STANDARD = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const URL_SAFE = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const LOOKUP: Record<string, number> = {};
for (let i = 0; i < 64; i++) {
  LOOKUP[STANDARD[i]] = i;
  LOOKUP[URL_SAFE[i]] = i;
}

export interface EncodeOptions {
  /** base64url: - and _ instead of + and /, without = padding (as in JWTs). */
  urlSafe?: boolean;
  /** Line break every 76 characters, as in email (MIME). */
  wrap?: boolean;
}

export function bytesToBase64(bytes: Uint8Array, options: EncodeOptions = {}): string {
  const alphabet = options.urlSafe ? URL_SAFE : STANDARD;
  const parts: string[] = [];
  let chunk = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const n = (a << 16) | (b << 8) | c;
    chunk += alphabet[(n >> 18) & 63] + alphabet[(n >> 12) & 63];
    chunk += i + 1 < bytes.length ? alphabet[(n >> 6) & 63] : options.urlSafe ? "" : "=";
    chunk += i + 2 < bytes.length ? alphabet[n & 63] : options.urlSafe ? "" : "=";
    if (chunk.length >= 8192) {
      parts.push(chunk);
      chunk = "";
    }
  }
  parts.push(chunk);
  const out = parts.join("");
  if (!options.wrap) return out;
  const lines: string[] = [];
  for (let i = 0; i < out.length; i += 76) lines.push(out.slice(i, i + 76));
  return lines.join("\n");
}

export function encodeText(text: string, options: EncodeOptions = {}): string {
  return bytesToBase64(new TextEncoder().encode(text), options);
}

export type DecodeResult =
  | { ok: true; bytes: Uint8Array; urlSafe: boolean; mime: string | null }
  | { ok: false; error: string };

const DATA_URI = /^data:([^,;]*)((?:;[^,;]*)*?);base64,/i;

/**
 * Decodes standard or URL-safe Base64, with or without padding, ignoring
 * spaces and line breaks. A data URI ("data:image/png;base64,...") is
 * accepted too, and its type is returned.
 */
export function decodeBase64(input: string): DecodeResult {
  let text = input.trim();
  let mime: string | null = null;
  const uri = DATA_URI.exec(text);
  if (uri) {
    mime = uri[1].trim().toLowerCase() || null;
    text = text.slice(uri[0].length);
  } else if (/^data:/i.test(text)) {
    return { ok: false, error: "This data URI isn't Base64 (it has no ;base64, part), so there's nothing to decode." };
  }
  const clean: string[] = [];
  let padding = 0;
  let urlSafe = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === " " || ch === "\n" || ch === "\r" || ch === "\t") continue;
    if (ch === "=") {
      padding++;
      continue;
    }
    if (padding > 0) return { ok: false, error: `Padding (=) can only come at the end, but "${ch}" follows it at character ${i + 1}.` };
    if (!(ch in LOOKUP)) {
      const shown = ch === '"' ? "a quotation mark" : `"${ch}"`;
      return { ok: false, error: `${shown} at character ${i + 1} isn't used in Base64. It uses only A–Z, a–z, 0–9, + and / (or - and _ in URL-safe Base64).` };
    }
    if (ch === "-" || ch === "_") urlSafe = true;
    clean.push(ch);
  }
  if (padding > 2) return { ok: false, error: "Base64 ends with at most two = signs." };
  if (clean.length % 4 === 1) return { ok: false, error: "The text is one character too long or too short to be Base64. It may have been cut off when copied." };
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let o = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const n =
      (LOOKUP[clean[i]] << 18) |
      (LOOKUP[clean[i + 1]] << 12) |
      ((i + 2 < clean.length ? LOOKUP[clean[i + 2]] : 0) << 6) |
      (i + 3 < clean.length ? LOOKUP[clean[i + 3]] : 0);
    out[o++] = (n >> 16) & 255;
    if (i + 2 < clean.length) out[o++] = (n >> 8) & 255;
    if (i + 3 < clean.length) out[o++] = n & 255;
  }
  return { ok: true, bytes: out.subarray(0, o), urlSafe, mime };
}

/** The bytes as UTF-8 text, or null when they aren't text (invalid UTF-8 or control characters other than tabs and line breaks). */
export function bytesToText(bytes: Uint8Array): string | null {
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
  return /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(text) ? null : text;
}

export interface FileKind {
  mime: string;
  ext: string;
  label: string;
}

const startsWith = (bytes: Uint8Array, sig: number[], at = 0) => sig.every((b, i) => bytes[at + i] === b);
const ascii = (s: string) => Array.from(s, (c) => c.charCodeAt(0));

/** Recognizes common file types by their first bytes. */
export function sniffFile(bytes: Uint8Array): FileKind | null {
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { mime: "image/png", ext: "png", label: "PNG image" };
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return { mime: "image/jpeg", ext: "jpg", label: "JPEG image" };
  if (startsWith(bytes, ascii("GIF87a")) || startsWith(bytes, ascii("GIF89a"))) return { mime: "image/gif", ext: "gif", label: "GIF image" };
  if (startsWith(bytes, ascii("RIFF")) && startsWith(bytes, ascii("WEBP"), 8)) return { mime: "image/webp", ext: "webp", label: "WebP image" };
  if (startsWith(bytes, ascii("ftypavif"), 4)) return { mime: "image/avif", ext: "avif", label: "AVIF image" };
  if (startsWith(bytes, ascii("ftyp"), 4)) return { mime: "video/mp4", ext: "mp4", label: "MP4 video" };
  if (startsWith(bytes, [0x00, 0x00, 0x01, 0x00])) return { mime: "image/x-icon", ext: "ico", label: "ICO icon" };
  if (startsWith(bytes, ascii("BM"))) return { mime: "image/bmp", ext: "bmp", label: "BMP image" };
  if (startsWith(bytes, ascii("%PDF-"))) return { mime: "application/pdf", ext: "pdf", label: "PDF document" };
  if (startsWith(bytes, [0x50, 0x4b, 0x03, 0x04])) return { mime: "application/zip", ext: "zip", label: "ZIP archive (or a Word, Excel or PowerPoint file)" };
  if (startsWith(bytes, [0x1f, 0x8b])) return { mime: "application/gzip", ext: "gz", label: "Gzip archive" };
  if (startsWith(bytes, ascii("ID3")) || startsWith(bytes, [0xff, 0xfb])) return { mime: "audio/mpeg", ext: "mp3", label: "MP3 audio" };
  if (startsWith(bytes, ascii("wOF2"))) return { mime: "font/woff2", ext: "woff2", label: "WOFF2 font" };
  if (startsWith(bytes, ascii("wOFF"))) return { mime: "font/woff", ext: "woff", label: "WOFF font" };
  return null;
}

/** Extension for a MIME type from a data URI, when sniffing finds nothing. */
export function extensionFor(mime: string | null): string {
  if (!mime) return "bin";
  const known: Record<string, string> = { "image/svg+xml": "svg", "text/plain": "txt", "text/html": "html", "text/css": "css", "application/json": "json", "text/csv": "csv" };
  return known[mime] ?? mime.split("/")[1]?.replace(/[^a-z0-9]/gi, "").slice(0, 8) ?? "bin";
}

/** "89 50 4E 47 …" for the first `max` bytes. */
export function hexPreview(bytes: Uint8Array, max = 32): string {
  const shown = Array.from(bytes.subarray(0, max), (b) => b.toString(16).toUpperCase().padStart(2, "0")).join(" ");
  return bytes.length > max ? `${shown} …` : shown;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} byte${n === 1 ? "" : "s"}`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}
