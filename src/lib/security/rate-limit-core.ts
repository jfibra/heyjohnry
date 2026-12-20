/**
 * Fixed-window rate limits shared by every server instance: counters live in
 * Postgres (public.rate_limits, through the rate_limit_hit function), so a
 * limit holds no matter which Vercel instance answers. When the database
 * can't be reached, counting falls back to this instance's memory for a
 * minute, so a database outage never locks people out of the site.
 *
 * Keys are stored as "scope:digest": the part after the first colon (an
 * address digest, an email, a domain) is hashed with a salt, so the table
 * never holds an email address, an IP address or a site someone checked.
 *
 * Plain TypeScript with relative imports and no server-only marker, so it can
 * be unit tested; src/lib/security/rate-limit.ts wires it to Supabase.
 */
import { createHash } from "node:crypto";

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export interface RateLimitStore {
  /** Counts one hit in the bucket's current window and says whether it's within the limit. */
  hit(bucket: string, limit: number, windowSeconds: number): Promise<RateLimitResult>;
  /** Forgets a bucket (after a successful sign-in, for example), or releases a lease. */
  reset(bucket: string): Promise<void>;
  /** Takes the bucket for `seconds` if nobody holds it: one crawl of a site at a time. */
  lease(bucket: string, seconds: number): Promise<boolean>;
}

/** Fixed windows in process memory: the fallback, and the store in unit tests. */
export class MemoryStore implements RateLimitStore {
  private buckets = new Map<string, { count: number; resetAt: number }>();
  private lastSweep = 0;
  private now: () => number;
  constructor(now: () => number = () => Date.now()) {
    this.now = now;
  }

  async hit(bucket: string, limit: number, windowSeconds: number): Promise<RateLimitResult> {
    const now = this.now();
    if (now - this.lastSweep > 60_000) {
      this.lastSweep = now;
      for (const [key, b] of this.buckets) if (b.resetAt <= now) this.buckets.delete(key);
    }
    const windowMs = windowSeconds * 1000;
    let b = this.buckets.get(bucket);
    if (!b || b.resetAt <= now) {
      // Same windows as the database: aligned to the clock, not to the first hit.
      b = { count: 0, resetAt: Math.floor(now / windowMs) * windowMs + windowMs };
      this.buckets.set(bucket, b);
    }
    b.count += 1;
    const ok = b.count <= limit;
    return { ok, remaining: Math.max(0, limit - b.count), retryAfterSeconds: ok ? 0 : Math.max(1, Math.ceil((b.resetAt - now) / 1000)) };
  }

  async reset(bucket: string): Promise<void> {
    this.buckets.delete(bucket);
  }

  async lease(bucket: string, seconds: number): Promise<boolean> {
    const now = this.now();
    const held = this.buckets.get(bucket);
    if (held && held.resetAt > now) return false;
    this.buckets.set(bucket, { count: 1, resetAt: now + seconds * 1000 });
    return true;
  }
}

/** "login-email:a@b.com" → "login-email:<32 hex>". The scope stays readable; the rest is a salted digest. */
export function bucketName(key: string, salt: string): string {
  const colon = key.indexOf(":");
  const scope = (colon > 0 ? key.slice(0, colon) : "key").replace(/[^a-z0-9_-]/gi, "").slice(0, 60) || "key";
  const rest = colon > 0 ? key.slice(colon + 1) : key;
  return `${scope}:${createHash("sha256").update(`${salt}:${rest}`).digest("hex").slice(0, 32)}`;
}

export interface LimiterOptions {
  /** The shared store (Postgres); null when the server has no database credentials. */
  remote: RateLimitStore | null;
  salt: string;
  memory?: RateLimitStore;
  now?: () => number;
  /** How long to use memory after the database fails. */
  cooldownMs?: number;
  log?: (message: string, error: unknown) => void;
}

export function createRateLimiter(options: LimiterOptions) {
  const memory = options.memory ?? new MemoryStore(options.now);
  const now = options.now ?? (() => Date.now());
  const cooldownMs = options.cooldownMs ?? 60_000;
  const log = options.log ?? ((message: string, error: unknown) => console.error(message, error));
  let remoteDownUntil = 0;

  const remoteUp = () => options.remote !== null && now() >= remoteDownUntil;
  const remoteFailed = (error: unknown) => {
    // Log once per cooldown, not once per request.
    if (now() >= remoteDownUntil) log("Rate limit store unavailable; counting in memory for now:", error);
    remoteDownUntil = now() + cooldownMs;
  };

  return {
    async rateLimit(key: string, limit: number, windowMs: number): Promise<RateLimitResult> {
      const bucket = bucketName(key, options.salt);
      const windowSeconds = Math.max(1, Math.ceil(windowMs / 1000));
      if (remoteUp()) {
        try {
          return await options.remote!.hit(bucket, limit, windowSeconds);
        } catch (error) {
          remoteFailed(error);
        }
      }
      return memory.hit(bucket, limit, windowSeconds);
    },
    /** True when this caller now holds `key` (until release or `seconds` pass). */
    async acquireLease(key: string, seconds: number): Promise<boolean> {
      const bucket = bucketName(key, options.salt);
      if (remoteUp()) {
        try {
          return await options.remote!.lease(bucket, Math.max(1, Math.ceil(seconds)));
        } catch (error) {
          remoteFailed(error);
        }
      }
      return memory.lease(bucket, Math.max(1, Math.ceil(seconds)));
    },
    async releaseLease(key: string): Promise<void> {
      return this.resetRateLimit(key);
    },
    async resetRateLimit(key: string): Promise<void> {
      const bucket = bucketName(key, options.salt);
      await memory.reset(bucket);
      if (remoteUp()) {
        try {
          await options.remote!.reset(bucket);
        } catch (error) {
          remoteFailed(error);
        }
      }
    },
  };
}
