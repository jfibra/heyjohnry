/**
 * Due-date grouping in the business timezone (Asia/Manila). Pure helpers;
 * call them on the server and pass the resulting labels to client components.
 */
import { DEFAULT_TZ, localDateString, zonedMidnight } from "@/lib/studio/date-range";

export type DueBucket = "overdue" | "today" | "week" | "later";

export interface DayBoundaries {
  now: number;
  todayStart: number;
  tomorrowStart: number;
  /** Midnight after the next 7 days (today + 8). */
  weekEnd: number;
  /** Local YYYY-MM-DD of tomorrow, for default due dates. */
  tomorrowDate: string;
}

export function dayBoundaries(now: Date = new Date(), tz = DEFAULT_TZ): DayBoundaries {
  const [y, m, d] = localDateString(now, tz).split("-").map(Number) as [number, number, number];
  const tomorrow = zonedMidnight(y, m, d + 1, tz);
  return {
    now: now.getTime(),
    todayStart: zonedMidnight(y, m, d, tz).getTime(),
    tomorrowStart: tomorrow.getTime(),
    weekEnd: zonedMidnight(y, m, d + 8, tz).getTime(),
    tomorrowDate: localDateString(tomorrow, tz),
  };
}

export function dueBucket(dueAt: string, b: DayBoundaries): DueBucket {
  const t = new Date(dueAt).getTime();
  if (t < b.now) return "overdue";
  if (t < b.tomorrowStart) return "today";
  if (t < b.weekEnd) return "week";
  return "later";
}

const shortDateTime = new Intl.DateTimeFormat("en-US", { timeZone: DEFAULT_TZ, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const timeOnly = new Intl.DateTimeFormat("en-US", { timeZone: DEFAULT_TZ, hour: "numeric", minute: "2-digit" });

/** "Today · 3:00 PM", "Overdue · Dec 8, 9:00 AM", "Dec 15, 2:30 PM". */
export function dueLabel(dueAt: string, b: DayBoundaries): { label: string; bucket: DueBucket } {
  const date = new Date(dueAt);
  const bucket = dueBucket(dueAt, b);
  if (bucket === "overdue") {
    return { bucket, label: date.getTime() >= b.todayStart ? `Overdue · today ${timeOnly.format(date)}` : `Overdue · ${shortDateTime.format(date)}` };
  }
  if (bucket === "today") return { bucket, label: `Today · ${timeOnly.format(date)}` };
  return { bucket, label: shortDateTime.format(date) };
}
