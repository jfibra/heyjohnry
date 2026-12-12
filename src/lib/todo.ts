/**
 * Placeholders that still need real content from Johnry are written as
 * "TODO-JOHNRY: …". They must never reach the public site: components check
 * values with isTodo() and hide the element (or show neutral copy) instead.
 */
export const TODO_MARKER = "TODO-JOHNRY";

export function isTodo(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === "string") return !value.trim() || value.includes(TODO_MARKER);
  if (typeof value === "number") return !Number.isFinite(value);
  return false;
}

/** The value when it is real content, otherwise undefined. */
export function filled(value: string | null | undefined): string | undefined {
  return isTodo(value) ? undefined : (value as string).trim();
}
