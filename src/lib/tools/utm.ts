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

// ---------------------------------------------------------------- bulk mode

export const BULK_LIMIT = 500;

export interface BulkRow {
  line: number;
  input: string;
  /** utm_content for this line ("url, content"), or "" to use the shared value. */
  content: string;
  result: UtmResult;
}

/**
 * One link per line. A comma after the link starts a utm_content value for
 * that line only (commas inside the link itself must be encoded as %2C).
 */
export function buildBulk(text: string, values: UtmValues, options: { normalize?: boolean } = {}): { rows: BulkRow[]; skipped: number } {
  const lines = text.split(/\r?\n/).map((l, i) => ({ line: i + 1, text: l.trim() })).filter((l) => l.text);
  const rows = lines.slice(0, BULK_LIMIT).map(({ line, text }) => {
    const comma = text.indexOf(",");
    const input = (comma < 0 ? text : text.slice(0, comma)).trim();
    const content = comma < 0 ? "" : text.slice(comma + 1).trim();
    return { line, input, content, result: buildUtmUrl(input, content ? { ...values, content } : values, options) };
  });
  return { rows, skipped: Math.max(0, lines.length - BULK_LIMIT) };
}

/** A CSV cell: quoted when needed, and spreadsheet formulas neutralised. */
export function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function bulkCsv(rows: BulkRow[], values: UtmValues, options: { normalize?: boolean } = {}): string {
  const clean = (v: string) => (options.normalize ? normalizeUtmValue(v) : v.trim());
  const header = ["original_url", "tagged_url", "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "error"];
  const lines = rows.map((r) =>
    [
      r.input,
      r.result.ok ? r.result.url : "",
      clean(values.source),
      clean(values.medium),
      clean(values.campaign),
      clean(values.term),
      clean(r.content || values.content),
      r.result.ok ? "" : r.result.error,
    ]
      .map(csvCell)
      .join(","),
  );
  return [header.join(","), ...lines].join("\r\n") + "\r\n";
}

// ---------------------------------------------------------------- presets and history (stored in the browser)

export interface UtmPreset {
  name: string;
  values: UtmValues;
}

export interface UtmHistoryEntry {
  url: string;
  values: UtmValues;
  /** ISO time it was used. */
  at: string;
}

export const HISTORY_LIMIT = 20;
export const PRESET_LIMIT = 30;

/** Newest first, no duplicate links, at most HISTORY_LIMIT entries. */
export function addToHistory(list: UtmHistoryEntry[], entry: UtmHistoryEntry): UtmHistoryEntry[] {
  return [entry, ...list.filter((e) => e.url !== entry.url)].slice(0, HISTORY_LIMIT);
}

/** Adds or replaces (by name, ignoring case) a preset, keeping the list sorted by name. */
export function savePreset(list: UtmPreset[], preset: UtmPreset): UtmPreset[] {
  const name = preset.name.trim().slice(0, 40);
  if (!name) return list;
  const rest = list.filter((p) => p.name.toLowerCase() !== name.toLowerCase());
  return [...rest, { name, values: preset.values }].sort((a, b) => a.name.localeCompare(b.name)).slice(0, PRESET_LIMIT);
}

const isValues = (v: unknown): v is UtmValues =>
  !!v && typeof v === "object" && UTM_KEYS.every((k) => typeof (v as Record<string, unknown>)[k] === "string");

/** Reads stored presets or history, dropping anything malformed. */
export function parseStored<T extends UtmPreset | UtmHistoryEntry>(raw: string | null, kind: "presets" | "history"): T[] {
  try {
    const data: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(data)) return [];
    return data.filter((item): item is T =>
      kind === "presets"
        ? !!item && typeof item.name === "string" && isValues(item.values)
        : !!item && typeof item.url === "string" && typeof item.at === "string" && isValues(item.values),
    );
  } catch {
    return [];
  }
}

/** Values that have uppercase letters (GA4 reports "Facebook" and "facebook" separately). */
export function mixedCaseKeys(values: UtmValues): UtmKey[] {
  return UTM_KEYS.filter((k) => /[A-Z]/.test(values[k]));
}
