/**
 * Unix timestamp converter: timestamps in seconds, milliseconds,
 * microseconds or nanoseconds to dates in any time zone, and dates back to
 * timestamps. Unix time counts seconds since 1 January 1970 00:00:00 UTC and
 * ignores leap seconds, as JavaScript's Date does.
 */

export type Unit = "s" | "ms" | "us" | "ns";
export const UNITS: Unit[] = ["s", "ms", "us", "ns"];
export const UNIT_LABEL: Record<Unit, string> = { s: "seconds", ms: "milliseconds", us: "microseconds", ns: "nanoseconds" };

/** The furthest a JavaScript Date reaches either side of 1970: 100 million days. */
export const MAX_MS = 8.64e15;

/** The time zones offered besides UTC and the visitor's own. */
export const ZONES: { id: string; label: string }[] = [
  { id: "UTC", label: "UTC" },
  { id: "Asia/Manila", label: "Philippines (Manila)" },
  { id: "Asia/Singapore", label: "Singapore" },
  { id: "Asia/Hong_Kong", label: "Hong Kong" },
  { id: "Asia/Tokyo", label: "Japan (Tokyo)" },
  { id: "Australia/Sydney", label: "Australia (Sydney)" },
  { id: "Asia/Kolkata", label: "India (Kolkata)" },
  { id: "Asia/Dubai", label: "UAE (Dubai)" },
  { id: "Europe/London", label: "UK (London)" },
  { id: "Europe/Berlin", label: "Central Europe (Berlin)" },
  { id: "America/New_York", label: "US Eastern (New York)" },
  { id: "America/Chicago", label: "US Central (Chicago)" },
  { id: "America/Denver", label: "US Mountain (Denver)" },
  { id: "America/Los_Angeles", label: "US Pacific (Los Angeles)" },
  { id: "Pacific/Honolulu", label: "Hawaii (Honolulu)" },
];

/** Guesses the unit from the number of digits before any decimal point. */
export function detectUnit(intDigits: string): Unit {
  const n = intDigits.replace(/^0+(?=\d)/, "").length;
  if (n <= 11) return "s"; // up to year 5138 in seconds
  if (n <= 14) return "ms";
  if (n <= 17) return "us";
  return "ns";
}

export type Parsed = { ok: true; ms: number; unit: Unit; detected: boolean; dropped: boolean } | { ok: false; error: string };

const big = (n: number) => BigInt(n);

/** floor(a / b) for BigInts, also for negative a. */
function floorDiv(a: bigint, b: bigint): bigint {
  const q = a / b;
  return a % b !== big(0) && a < big(0) ? q - big(1) : q;
}

/**
 * Reads a timestamp such as 1734567890, 1734567890123, -86400 or
 * 1734567890.5. Commas, spaces and underscores between digits are ignored.
 */
export function parseTimestamp(input: string, unit: Unit | "auto" = "auto"): Parsed {
  const cleaned = input.trim().replace(/[\s,_]/g, "");
  if (!cleaned) return { ok: false, error: "Enter a timestamp." };
  const m = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(cleaned);
  if (!m) return { ok: false, error: "A Unix timestamp is a whole number of seconds or milliseconds, such as 1767225600." };
  const [, sign, int, frac = ""] = m;
  const u = unit === "auto" ? detectUnit(int) : unit;
  // Everything in nanoseconds first, so no precision is lost before rounding to milliseconds.
  const perUnit: Record<Unit, number> = { s: 9, ms: 6, us: 3, ns: 0 };
  const digits = perUnit[u];
  const fracDigits = frac.slice(0, digits).padEnd(digits, "0");
  let ns = BigInt(int + fracDigits);
  if (sign === "-") ns = -ns;
  const msBig = floorDiv(ns, big(1_000_000));
  const dropped = ns - msBig * big(1_000_000) !== big(0) || frac.length > digits;
  const ms = Number(msBig);
  if (Math.abs(ms) > MAX_MS) return { ok: false, error: "That's outside the range a date can show: about 275,000 years either side of 1970." };
  return { ok: true, ms, unit: u, detected: unit === "auto", dropped };
}

export interface DateFields {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const partsFormatters = new Map<string, Intl.DateTimeFormat>();
function partsFormatter(timeZone: string): Intl.DateTimeFormat {
  let f = partsFormatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      era: "short",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    });
    partsFormatters.set(timeZone, f);
  }
  return f;
}

/** The wall-clock date and time in a zone at a moment. */
export function fieldsIn(ms: number, timeZone: string): DateFields {
  const parts: Record<string, string> = {};
  for (const p of partsFormatter(timeZone).formatToParts(ms)) parts[p.type] = p.value;
  let year = Number(parts.year);
  if (parts.era === "BC" || parts.era === "B") year = 1 - year;
  return { year, month: Number(parts.month), day: Number(parts.day), hour: Number(parts.hour) % 24, minute: Number(parts.minute), second: Number(parts.second) };
}

/** Milliseconds since 1970 for a wall-clock time read as UTC (works for years below 100 too). */
function utcOf(f: DateFields): number {
  const d = new Date(0);
  d.setUTCFullYear(f.year, f.month - 1, f.day);
  d.setUTCHours(f.hour, f.minute, f.second, 0);
  return d.getTime();
}

/** The zone's offset from UTC at a moment, in minutes (Manila: 480). */
export function offsetMinutes(ms: number, timeZone: string): number {
  const whole = Math.floor(ms / 1000) * 1000;
  return Math.round((utcOf(fieldsIn(whole, timeZone)) - whole) / 60000);
}

/** +08:00, -05:00, +05:30. */
export function offsetText(minutes: number, iso = true): string {
  const sign = minutes < 0 ? "-" : "+";
  const abs = Math.abs(minutes);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  if (iso) return `${sign}${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  return `UTC${minutes < 0 ? "−" : "+"}${h}${m ? `:${String(m).padStart(2, "0")}` : ""}`;
}

const pad = (n: number, w = 2) => String(Math.abs(n)).padStart(w, "0");

/** ISO 8601 with the zone's offset: 2026-12-21T18:00:00+08:00, or …Z in UTC. */
export function isoIn(ms: number, timeZone: string): string {
  const f = fieldsIn(ms, timeZone);
  const off = timeZone === "UTC" ? 0 : offsetMinutes(ms, timeZone);
  const year = f.year < 0 || f.year > 9999 ? `${f.year < 0 ? "-" : "+"}${pad(f.year, 6)}` : pad(f.year, 4);
  const frac = ((ms % 1000) + 1000) % 1000;
  return `${year}-${pad(f.month)}-${pad(f.day)}T${pad(f.hour)}:${pad(f.minute)}:${pad(f.second)}${frac ? `.${pad(frac, 3)}` : ""}${timeZone === "UTC" ? "Z" : offsetText(off)}`;
}

/** Monday, December 21, 2026 at 6:00:00 PM. */
export function readableIn(ms: number, timeZone: string, locale = "en-US"): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone,
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
  }).format(ms);
}

export type Zoned = { ok: true; ms: number; note: string | null } | { ok: false; error: string };

/**
 * The moment a wall-clock time happens in a zone. A time skipped when the
 * clocks go forward moves forward with them; a time that happens twice when
 * they go back gives the first. Both come with a note.
 */
export function zonedToMs(f: DateFields, timeZone: string): Zoned {
  if (![f.year, f.month, f.day, f.hour, f.minute, f.second].every(Number.isInteger)) return { ok: false, error: "Pick a date and a time." };
  const asUtc = utcOf(f);
  if (!Number.isFinite(asUtc) || Math.abs(asUtc) > MAX_MS - 2 * 86400000) return { ok: false, error: "That date is outside the range a date can show." };
  // The offsets in force around this time: before and after any change of the clocks.
  const offsets = new Set([-86400000, 0, 86400000].map((d) => offsetMinutes(asUtc + d, timeZone)));
  const candidates = [...offsets].map((o) => asUtc - o * 60000);
  const exact = [...new Set(candidates.filter((c) => utcOf(fieldsIn(c, timeZone)) === asUtc))].sort((a, b) => a - b);
  if (!exact.length) {
    const ms = Math.max(...candidates);
    const w = fieldsIn(ms, timeZone);
    return {
      ok: true,
      ms,
      note: `That time doesn't exist in this zone: the clocks skip it when daylight saving time starts. This is ${pad(w.hour)}:${pad(w.minute)}, the same time after the clocks move forward.`,
    };
  }
  if (exact.length > 1) {
    const gap = (exact[1] - exact[0]) / 1000;
    return { ok: true, ms: exact[0], note: `This time happens twice in this zone, because the clocks go back. This is the first; the second is ${gap.toLocaleString("en-US")} seconds later.` };
  }
  return { ok: true, ms: exact[0], note: null };
}

/** The visitor's own time zone, such as Asia/Manila. */
export function localZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}
