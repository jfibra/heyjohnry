import { claims } from "@/data/claims";

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Unverified figures, matched with or without **highlight** markers inside. */
const UNVERIFIED = claims
  .filter((c) => !c.verified)
  .map((c) => ({
    pattern: new RegExp(
      c.numeric
        .split(/\s+/)
        .map((word) => `(?:\\*\\*)?${escape(word)}(?:\\*\\*)?`)
        .join("\\s+"),
      "gi"
    ),
    qualitative: c.qualitative,
  }));

/** Swaps unverified figures (see src/data/claims.ts) for their qualitative wording. */
export function withVerifiedClaims(text: string): string {
  return UNVERIFIED.reduce((out, c) => out.replace(c.pattern, c.qualitative), text);
}

/** Applies withVerifiedClaims to every string in plain objects and arrays. */
export function normalizeClaims<T>(value: T): T {
  if (typeof value === "string") return withVerifiedClaims(value) as T;
  if (Array.isArray(value)) return value.map((item) => normalizeClaims(item)) as T;
  if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, normalizeClaims(v)])
    ) as T;
  }
  return value;
}
