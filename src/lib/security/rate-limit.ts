import "server-only";
import { createHash } from "node:crypto";
import { getSupabaseAdmin, hasSupabaseAdmin } from "@/lib/supabase/admin";
import { createRateLimiter, type RateLimitResult, type RateLimitStore } from "./rate-limit-core";

export type { RateLimitResult };

/**
 * Rate limits for logins, forms and the free tools, counted in Postgres so
 * they hold across every server instance (see rate-limit-core.ts; migration
 * 20261221120000_rate_limits.sql). Falls back to this instance's memory for a
 * minute when the database can't be reached.
 */

const salt = () => process.env.RATE_LIMIT_SALT || process.env.SUPABASE_SECRET_KEY || "heyjohnry";
/** A slow database mustn't hold up a login or a form: after this, count in memory. */
const TIMEOUT_MS = 2000;

const postgres: RateLimitStore = {
  async hit(bucket, limit, windowSeconds) {
    const { data, error } = await getSupabaseAdmin()
      .rpc("rate_limit_hit", { p_bucket: bucket, p_limit: limit, p_window_seconds: windowSeconds })
      .abortSignal(AbortSignal.timeout(TIMEOUT_MS));
    if (error) throw error;
    const row = data as { ok?: unknown; remaining?: unknown; retry_after?: unknown } | null;
    if (!row || typeof row.ok !== "boolean") throw new Error("rate_limit_hit returned no result");
    return { ok: row.ok, remaining: Number(row.remaining) || 0, retryAfterSeconds: Number(row.retry_after) || 0 };
  },
  async reset(bucket) {
    const { error } = await getSupabaseAdmin().rpc("rate_limit_reset", { p_bucket: bucket }).abortSignal(AbortSignal.timeout(TIMEOUT_MS));
    if (error) throw error;
  },
  async lease(bucket, seconds) {
    const { data, error } = await getSupabaseAdmin()
      .rpc("rate_limit_lease", { p_bucket: bucket, p_seconds: seconds })
      .abortSignal(AbortSignal.timeout(TIMEOUT_MS));
    if (error) throw error;
    if (typeof data !== "boolean") throw new Error("rate_limit_lease returned no result");
    return data;
  },
};

let limiter: ReturnType<typeof createRateLimiter> | null = null;
const get = () => (limiter ??= createRateLimiter({ remote: hasSupabaseAdmin() ? postgres : null, salt: salt() }));

/** Counts one request against `limit` per `windowMs`. Windows are aligned to the clock (an hour limit resets on the hour). */
export function rateLimit(key: string, limit: number, windowMs: number): Promise<RateLimitResult> {
  return get().rateLimit(key, limit, windowMs);
}

/** Clears a key, e.g. after a successful sign-in. */
export function resetRateLimit(key: string): Promise<void> {
  return get().resetRateLimit(key);
}

/**
 * Holds `key` for up to `seconds` across all server instances, e.g. one crawl
 * of a site at a time. False when someone else holds it. Release when done.
 */
export function acquireLease(key: string, seconds: number): Promise<boolean> {
  return get().acquireLease(key, seconds);
}

export function releaseLease(key: string): Promise<void> {
  return get().releaseLease(key);
}

/** First client address from the proxy headers. Never stored or logged. */
export function clientAddress(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return headers.get("x-real-ip")?.trim() || "unknown";
}

/**
 * One-way, salted digest of the client address, used as a rate-limit key so
 * raw IP addresses never leave the request (the stored bucket is hashed again).
 */
export function clientKey(headers: Headers, scope: string): string {
  return `${scope}:${createHash("sha256").update(`${salt()}:${clientAddress(headers)}`).digest("hex").slice(0, 32)}`;
}
