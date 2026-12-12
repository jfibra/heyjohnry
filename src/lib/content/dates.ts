const FORMAT = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "Asia/Manila" });

function toDate(value: string | undefined | null): Date | null {
  if (!value) return null;
  // Bare YYYY-MM-DD dates are Manila calendar days.
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00+08:00` : value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "Sep 2, 2026" (Manila time); empty string for missing/invalid dates. */
export function formatPostDate(value: string | undefined | null): string {
  const date = toDate(value);
  return date ? FORMAT.format(date) : "";
}

/** ISO timestamp for <time dateTime> and structured data. */
export function isoDate(value: string | undefined | null): string | undefined {
  return toDate(value)?.toISOString();
}

/** True when the post was edited on a later (Manila) day than it was published. */
export function wasUpdated(publishedAt: string | undefined | null, updatedAt: string | undefined | null): boolean {
  const published = formatPostDate(publishedAt);
  const updated = formatPostDate(updatedAt);
  if (!published || !updated || published === updated) return false;
  return (toDate(updatedAt)?.getTime() ?? 0) > (toDate(publishedAt)?.getTime() ?? 0);
}
