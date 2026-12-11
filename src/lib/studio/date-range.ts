/**
 * Date-range filters shared by every Studio report. Boundaries are computed
 * in the business timezone (default Asia/Manila) and returned as UTC Dates.
 * Safe for both server and client.
 */
export const DEFAULT_TZ = "Asia/Manila";

export const RANGE_PRESETS = [
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "7d", label: "Last 7 days" },
  { key: "30d", label: "Last 30 days" },
  { key: "90d", label: "Last 90 days" },
] as const;

export type RangeKey = (typeof RANGE_PRESETS)[number]["key"] | "custom";
export type Bucket = "hour" | "day" | "week" | "month";

export interface DateRange {
  key: RangeKey;
  label: string;
  from: Date;
  to: Date;
  /** Previous period of equal length, for comparisons. */
  prevFrom: Date;
  prevTo: Date;
  bucket: Bucket;
  tz: string;
  /** YYYY-MM-DD (local) for custom inputs */
  fromDate: string;
  toDate: string;
}

function parts(date: Date, tz: string) {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const p = Object.fromEntries(fmt.formatToParts(date).map((x) => [x.type, x.value]));
  return { y: Number(p.year), m: Number(p.month), d: Number(p.day), h: Number(p.hour), mi: Number(p.minute), s: Number(p.second) };
}

function offsetMinutes(date: Date, tz: string): number {
  const p = parts(date, tz);
  const asUtc = Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s);
  return Math.round((asUtc - date.getTime()) / 60000);
}

/** Midnight of a local calendar date in tz, as a UTC Date. */
export function zonedMidnight(y: number, m: number, d: number, tz = DEFAULT_TZ): Date {
  const guess = Date.UTC(y, m - 1, d);
  const off = offsetMinutes(new Date(guess), tz);
  return new Date(guess - off * 60000);
}

/** Local YYYY-MM-DD for a Date in tz. */
export function localDateString(date: Date, tz = DEFAULT_TZ): string {
  const p = parts(date, tz);
  return `${p.y}-${String(p.m).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
}

function startOfLocalDay(date: Date, tz: string): Date {
  const p = parts(date, tz);
  return zonedMidnight(p.y, p.m, p.d, tz);
}

function addDays(date: Date, days: number, tz: string): Date {
  const p = parts(date, tz);
  const shifted = new Date(Date.UTC(p.y, p.m - 1, p.d + days));
  return zonedMidnight(shifted.getUTCFullYear(), shifted.getUTCMonth() + 1, shifted.getUTCDate(), tz);
}

function parseLocalDate(value: string | undefined, tz: string): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split("-").map(Number);
  const date = zonedMidnight(y, m, d, tz);
  return Number.isNaN(date.getTime()) ? null : date;
}

function pickBucket(from: Date, to: Date): Bucket {
  const days = (to.getTime() - from.getTime()) / 86400000;
  if (days <= 2) return "hour";
  if (days <= 120) return "day";
  if (days <= 730) return "week";
  return "month";
}

export type RangeSearchParams = { range?: string | string[]; from?: string | string[]; to?: string | string[] };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Resolve ?range=7d | ?range=custom&from=YYYY-MM-DD&to=YYYY-MM-DD. */
export function resolveDateRange(sp: RangeSearchParams | undefined, defaultKey: RangeKey = "30d", tz = DEFAULT_TZ, now = new Date()): DateRange {
  const requested = first(sp?.range) as RangeKey | undefined;
  const key: RangeKey = requested && (requested === "custom" || RANGE_PRESETS.some((p) => p.key === requested)) ? requested : defaultKey;
  const todayStart = startOfLocalDay(now, tz);

  let from: Date;
  let to: Date;
  let label: string;

  switch (key) {
    case "today":
      from = todayStart;
      to = now;
      label = "Today";
      break;
    case "yesterday":
      from = addDays(todayStart, -1, tz);
      to = todayStart;
      label = "Yesterday";
      break;
    case "7d":
    case "30d":
    case "90d": {
      const days = key === "7d" ? 7 : key === "30d" ? 30 : 90;
      from = addDays(todayStart, -(days - 1), tz);
      to = now;
      label = RANGE_PRESETS.find((p) => p.key === key)!.label;
      break;
    }
    case "custom":
    default: {
      const f = parseLocalDate(first(sp?.from), tz);
      const t = parseLocalDate(first(sp?.to), tz);
      if (!f || !t || t < f) {
        return resolveDateRange({ range: "30d" }, "30d", tz, now);
      }
      from = f;
      to = addDays(t, 1, tz);
      if (to > now) to = now;
      label = `${first(sp?.from)} → ${first(sp?.to)}`;
      break;
    }
  }

  const span = Math.max(to.getTime() - from.getTime(), 3600000);
  return {
    key,
    label,
    from,
    to,
    prevFrom: new Date(from.getTime() - span),
    prevTo: from,
    bucket: pickBucket(from, to),
    tz,
    fromDate: localDateString(from, tz),
    toDate: localDateString(new Date(Math.max(from.getTime(), to.getTime() - 1)), tz),
  };
}

/** Query-string fragment that preserves the current range in links. */
export function rangeQuery(range: Pick<DateRange, "key" | "fromDate" | "toDate">): string {
  if (range.key === "custom") return `range=custom&from=${range.fromDate}&to=${range.toDate}`;
  return `range=${range.key}`;
}

/**
 * Converts a local "YYYY-MM-DD" or "YYYY-MM-DDTHH:mm" value (as produced by
 * date / datetime-local inputs) in tz into a UTC ISO string.
 */
export function fromLocalDateTime(value: string | null | undefined, tz = DEFAULT_TZ): string | null {
  const m = value ? /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(value.trim()) : null;
  if (!m) return null;
  const midnight = zonedMidnight(Number(m[1]), Number(m[2]), Number(m[3]), tz);
  const minutes = Number(m[4] ?? 0) * 60 + Number(m[5] ?? 0);
  const date = new Date(midnight.getTime() + minutes * 60000);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}
