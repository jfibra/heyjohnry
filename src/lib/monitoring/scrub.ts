/**
 * Removes secrets and personal data from error text before it is stored.
 * Shared by server error logging and the client error collector.
 */
const PATTERNS: [RegExp, string][] = [
  [/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g, "[jwt]"],
  [/\bsb_(secret|publishable)_[A-Za-z0-9_-]+/g, "[supabase-key]"],
  [/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi, "$1 [token]"],
  [/\b(api[_-]?key|token|secret|password|passwd|pwd|authorization|cookie|session)(["'\s:=]+)[^\s"',;&]+/gi, "$1$2[redacted]"],
  [/postgres(ql)?:\/\/[^\s"']+/gi, "[database-url]"],
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[email]"],
  [/\+?\d[\d\s().-]{7,}\d/g, "[number]"],
  [/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, "[ip]"],
  [/\b[0-9a-f]{32,}\b/gi, "[hex]"],
];

export function scrubText(input: unknown, max = 2000): string {
  let text = typeof input === "string" ? input : input instanceof Error ? input.message : String(input ?? "");
  for (const [re, replacement] of PATTERNS) text = text.replace(re, replacement);
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

/** Strip query strings and fragments (they may carry tokens or PII). */
export function scrubRoute(route: unknown): string | null {
  if (typeof route !== "string" || !route) return null;
  try {
    const url = new URL(route, "https://x.invalid");
    return url.pathname.slice(0, 512);
  } catch {
    return route.split(/[?#]/)[0]!.slice(0, 512);
  }
}

/** Normalise a message so the same error groups under one fingerprint. */
export function normaliseForFingerprint(message: string): string {
  return message
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, ":id")
    .replace(/\d+/g, "#")
    .slice(0, 300);
}
