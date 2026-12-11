/** Page-prop helpers shared by Studio routes. */
export type SearchParams = Record<string, string | string[] | undefined>;

export interface StudioPageProps<P extends Record<string, string> = Record<string, string>> {
  params: Promise<P>;
  searchParams: Promise<SearchParams>;
}

/** First value of a query parameter. */
export function param(sp: SearchParams, key: string): string | undefined {
  const value = sp[key];
  return Array.isArray(value) ? value[0] : value;
}

/** Query parameter restricted to an allow-list. */
export function oneOf<T extends string>(sp: SearchParams, key: string, allowed: readonly T[], fallback?: T): T | undefined {
  const value = param(sp, key);
  return value && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

/** Escapes user input for PostgREST `ilike` / `or()` filters. */
export function likePattern(input: string): string {
  const cleaned = input.replace(/[\\%_]/g, (c) => `\\${c}`).replace(/[,()"]/g, " ").trim().slice(0, 100);
  return `%${cleaned}%`;
}
