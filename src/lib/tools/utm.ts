/**
 * Builds a campaign URL for Google Analytics: removes any utm_ tags the link
 * already has (whatever their case or encoding) and adds the new ones.
 * Every other part of the link (other parameters, the #fragment) is kept
 * exactly as it was typed.
 */

export const UTM_KEYS = ["source", "medium", "campaign", "term", "content"] as const;
export type UtmKey = (typeof UTM_KEYS)[number];
export const REQUIRED_KEYS: UtmKey[] = ["source", "medium", "campaign"];

export type UtmValues = Record<UtmKey, string>;

export interface UtmReplacement {
  /** Parameter name as found in the link, lowercased (utm_source). */
  name: string;
  oldValue: string;
  /** The new value, or null when the old tag was removed without a replacement. */
  newValue: string | null;
}

export type UtmResult =
  | { ok: true; url: string; replaced: UtmReplacement[] }
  | { ok: false; error: string };

/** Lowercase, trimmed, spaces → underscores ("Summer Sale " → "summer_sale"). */
export function normalizeUtmValue(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, "_");
}

/** Required fields that are empty. */
export function missingRequired(values: UtmValues): UtmKey[] {
  return REQUIRED_KEYS.filter((key) => !values[key].trim());
}

function decode(part: string): string {
  try {
    return decodeURIComponent(part.replace(/\+/g, " "));
  } catch {
    return part;
  }
}

/** The link the user typed, with https:// added when there is no scheme. Only http and https. */
export function parseBaseUrl(raw: string): URL | null {
  const value = raw.trim();
  if (!value || /\s/.test(value)) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(value) && !/^[^:/]+:\d+(\/|$)/.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (!url.hostname || (!url.hostname.includes(".") && url.hostname !== "localhost")) return null;
    return url;
  } catch {
    return null;
  }
}

export function buildUtmUrl(base: string, values: UtmValues, options: { normalize?: boolean } = {}): UtmResult {
  const url = parseBaseUrl(base);
  if (!url) return { ok: false, error: "Enter a full web address, like https://example.com/page." };

  const clean = (v: string) => (options.normalize ? normalizeUtmValue(v) : v.trim());
  const next = new Map<string, string>();
  for (const key of UTM_KEYS) {
    const v = clean(values[key]);
    if (v) next.set(`utm_${key}`, v);
  }

  const kept: string[] = [];
  const replaced: UtmReplacement[] = [];
  for (const part of url.search.replace(/^\?/, "").split("&")) {
    if (!part) continue;
    const eq = part.indexOf("=");
    const name = decode(eq < 0 ? part : part.slice(0, eq)).trim().toLowerCase();
    if (name.startsWith("utm_")) {
      replaced.push({ name, oldValue: eq < 0 ? "" : decode(part.slice(eq + 1)), newValue: next.get(name) ?? null });
    } else {
      kept.push(part);
    }
  }

  const added = [...next].map(([name, value]) => `${name}=${encodeURIComponent(value)}`);
  const query = [...kept, ...added].join("&");
  const withoutQuery = url.href.slice(0, url.href.length - url.search.length - url.hash.length);
  return { ok: true, url: `${withoutQuery}${query ? `?${query}` : ""}${url.hash}`, replaced };
}
