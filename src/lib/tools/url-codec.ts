/**
 * URL percent-encoding (RFC 3986) for the URL encode and decode tool. The
 * decoder works byte by byte, so it can say where a bad % sequence is
 * instead of failing like decodeURIComponent. No imports.
 */

export type EncodeMode = "component" | "uri";

export type CodecResult = { ok: true; text: string } | { ok: false; error: string };

/**
 * component: everything except A–Z a–z 0–9 - _ . ! ~ * ' ( ) is encoded, as
 * encodeURIComponent does (for a query value or one path segment).
 * uri: a whole address, keeping : / ? # [ ] @ & = + $ , ; as encodeURI does.
 * plusForSpace: spaces become + (HTML form encoding).
 */
export function urlEncode(text: string, options: { mode: EncodeMode; plusForSpace?: boolean }): CodecResult {
  let out: string;
  try {
    out = options.mode === "uri" ? encodeURI(text) : encodeURIComponent(text);
  } catch {
    return { ok: false, error: "The text contains a broken character (half of an emoji or other symbol), which can't be encoded." };
  }
  return { ok: true, text: options.plusForSpace ? out.replace(/%20/g, "+") : out };
}

const HEX = /^[0-9a-fA-F]{2}$/;

export function urlDecode(text: string, options: { plusAsSpace?: boolean } = {}): CodecResult {
  const input = options.plusAsSpace ? text.replace(/\+/g, " ") : text;
  let out = "";
  let i = 0;
  const decoder = new TextDecoder("utf-8", { fatal: true });
  while (i < input.length) {
    if (input[i] !== "%") {
      const next = input.indexOf("%", i);
      const end = next === -1 ? input.length : next;
      out += input.slice(i, end);
      i = end;
      continue;
    }
    // A run of %XX sequences is one stretch of UTF-8 bytes.
    const start = i;
    const bytes: number[] = [];
    while (i < input.length && input[i] === "%") {
      const hex = input.slice(i + 1, i + 3);
      if (!HEX.test(hex)) {
        return { ok: false, error: `The % at character ${i + 1} isn't followed by two hexadecimal digits (like %20), so the text can't be decoded. A literal % sign is written %25.` };
      }
      bytes.push(parseInt(hex, 16));
      i += 3;
    }
    try {
      out += decoder.decode(new Uint8Array(bytes));
    } catch {
      return { ok: false, error: `${input.slice(start, i)} at character ${start + 1} isn't valid UTF-8 text. It may have been encoded with another character set.` };
    }
  }
  return { ok: true, text: out };
}

/** True when decoded text still looks percent-encoded (encoded twice, e.g. %2520). */
export function looksEncodedTwice(decoded: string): boolean {
  return /%[0-9a-fA-F]{2}/.test(decoded);
}

export interface UrlParts {
  protocol: string;
  host: string;
  pathname: string;
  hash: string;
  params: [string, string][];
}

/** The parts of an absolute URL, with query parameters decoded; null if the text isn't one. */
export function urlParts(text: string): UrlParts | null {
  const trimmed = text.trim();
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) || /\s/.test(trimmed)) return null;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  let pathname = url.pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    // Keep the encoded path when it doesn't decode.
  }
  return {
    protocol: url.protocol.replace(/:$/, ""),
    host: url.host,
    pathname,
    hash: url.hash ? decodeSafely(url.hash.slice(1)) : "",
    params: Array.from(url.searchParams.entries()),
  };
}

function decodeSafely(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}
