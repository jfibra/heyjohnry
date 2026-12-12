/**
 * Years of experience, computed from the year Johnry started (2019) so every
 * page shows the same, current figure. Content written as "5+ years" (in
 * Studio, MyDailyKit or the bundled defaults) is rewritten at render time.
 */
export const CAREER_START_YEAR = 2019;

export function yearsOfExperience(now: Date = new Date()): number {
  return Math.max(1, now.getFullYear() - CAREER_START_YEAR);
}

const YEARS_TEXT = /\b\d{1,2}\+(\s*)(years?|yrs?)\b/gi;

/** "5+ years" → "7+ years" (keeps the original spacing and capitalisation). */
export function withCurrentYears(text: string): string {
  return text.replace(YEARS_TEXT, (_match, space: string, unit: string) => `${yearsOfExperience()}+${space}${unit}`);
}

/**
 * Applies withCurrentYears to every string in a value, and sets numeric stats
 * labelled as years (e.g. { value: 5, suffix: "+", label: "Years Experience" }).
 */
export function normalizeYears<T>(value: T): T {
  if (typeof value === "string") return withCurrentYears(value) as T;
  if (Array.isArray(value)) return value.map((item) => normalizeYears(item)) as T;
  if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    const entries = Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, normalizeYears(v)] as const);
    const out = Object.fromEntries(entries) as Record<string, unknown>;
    if (typeof out.value === "number" && typeof out.label === "string" && /\byears?\b/i.test(out.label)) {
      out.value = yearsOfExperience();
    }
    return out as T;
  }
  return value;
}
