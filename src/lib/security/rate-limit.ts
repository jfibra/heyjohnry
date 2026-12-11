import "server-only";
import { createHash } from "node:crypto";

/**
 * Small fixed-window rate limiter kept in process memory. It is a first line
 * of defence against bursts from a single client; on multi-instance hosting
 * each instance keeps its own counters, which is acceptable for the low
 * volumes involved (login attempts, contact form, analytics beacons).
 */

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();
let lastSweep = Date.now();

function sweep(now: number) {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function rateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  sweep(now);
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: limit - 1, retryAfterSeconds: 0 };
  }
  bucket.count += 1;
  const ok = bucket.count <= limit;
  return {
    ok,
    remaining: Math.max(0, limit - bucket.count),
    retryAfterSeconds: ok ? 0 : Math.ceil((bucket.resetAt - now) / 1000),
  };
}

/** Clears a key, e.g. after a successful sign-in. */
export function resetRateLimit(key: string) {
  buckets.delete(key);
}

/** First client address from the proxy headers. Never stored or logged. */
export function clientAddress(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return headers.get("x-real-ip")?.trim() || "unknown";
}

/**
 * One-way, salted digest of the client address, used only as an in-memory
 * rate-limit key so raw IP addresses never leave the request.
 */
export function clientKey(headers: Headers, scope: string): string {
  const salt = process.env.RATE_LIMIT_SALT || process.env.SUPABASE_SECRET_KEY || "heyjohnry";
  return `${scope}:${createHash("sha256").update(`${salt}:${clientAddress(headers)}`).digest("hex").slice(0, 32)}`;
}
