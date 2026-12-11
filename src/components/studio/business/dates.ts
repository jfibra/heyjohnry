/** Calendar helpers in the business timezone (Asia/Manila). Client + server safe. */
import { DEFAULT_TZ, localDateString } from "@/lib/studio/date-range";

/** Today's local date (YYYY-MM-DD) in the business timezone. */
export function businessToday(now: Date = new Date()): string {
  return localDateString(now, DEFAULT_TZ);
}

/** Current timestamp in ms (kept out of component bodies). */
export function nowMs(): number {
  return Date.now();
}

/** Local YYYY-MM of a timestamp in the business timezone. */
export function monthKey(value: string | Date): string {
  return localDateString(new Date(value), DEFAULT_TZ).slice(0, 7);
}

/** YYYY-MM shifted by n months. */
export function shiftMonth(ym: string, n: number): string {
  const [y, m] = ym.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function monthLabel(ym: string, style: "short" | "long" = "short", withYear = false): string {
  const [y, m] = ym.split("-").map(Number) as [number, number];
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: style,
    ...(withYear ? { year: "numeric" } : {}),
  }).format(new Date(Date.UTC(y, m - 1, 15)));
}

/** Day number (UTC days since epoch) of a YYYY-MM-DD date. */
export function dayNumber(date: string): number {
  const [y, m, d] = date.slice(0, 10).split("-").map(Number) as [number, number, number];
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

/** Whole days from `today` until `date` (negative = past). */
export function daysUntil(date: string, today: string): number {
  return dayNumber(date) - dayNumber(today);
}

export function isPastDate(date: string | null | undefined, today: string): boolean {
  return !!date && date.slice(0, 10) < today;
}

/** Value for <input type="date"> from a date column. */
export function dateInput(value: string | null | undefined): string {
  return value ? value.slice(0, 10) : "";
}
