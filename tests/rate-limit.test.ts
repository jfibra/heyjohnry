/**
 * Rate limits counted in a shared store (Postgres in production): the
 * limiter uses the store, falls back to memory when it fails, never stores a
 * raw email, IP address or domain, and leases let one crawl run per site.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { bucketName, createRateLimiter, MemoryStore, type RateLimitStore } from "../src/lib/security/rate-limit-core.ts";

const HOUR = 3_600_000;

/** A store shared by two "instances", standing in for the database. */
function sharedStore(clock: () => number) {
  const inner = new MemoryStore(clock);
  const buckets: string[] = [];
  let down = false;
  const store: RateLimitStore = {
    async hit(bucket, limit, windowSeconds) {
      if (down) throw new Error("connection refused");
      buckets.push(bucket);
      return inner.hit(bucket, limit, windowSeconds);
    },
    async reset(bucket) {
      if (down) throw new Error("connection refused");
      return inner.reset(bucket);
    },
    async lease(bucket, seconds) {
      if (down) throw new Error("connection refused");
      buckets.push(bucket);
      return inner.lease(bucket, seconds);
    },
  };
  return { store, buckets, setDown: (value: boolean) => (down = value) };
}

test("a limit holds across instances that share the store", async () => {
  let clock = Date.UTC(2026, 11, 21, 10, 0, 0);
  const shared = sharedStore(() => clock);
  const a = createRateLimiter({ remote: shared.store, salt: "s", now: () => clock });
  const b = createRateLimiter({ remote: shared.store, salt: "s", now: () => clock });
  const results = [];
  for (let i = 0; i < 6; i++) results.push((await (i % 2 ? a : b).rateLimit("tools-sitemap:abc", 5, HOUR)).ok);
  assert.deepEqual(results, [true, true, true, true, true, false], "the sixth request is refused whichever instance gets it");
  const refused = await a.rateLimit("tools-sitemap:abc", 5, HOUR);
  assert.equal(refused.remaining, 0);
  assert.equal(refused.retryAfterSeconds, 3600, "windows are aligned to the hour");
  clock += HOUR;
  assert.equal((await b.rateLimit("tools-sitemap:abc", 5, HOUR)).ok, true, "a new window starts on the hour");
});

test("stored buckets are salted digests: no email, IP address or domain", async () => {
  const clock = () => Date.UTC(2026, 11, 21);
  const shared = sharedStore(clock);
  const limiter = createRateLimiter({ remote: shared.store, salt: "secret", now: clock });
  await limiter.rateLimit("login-email:someone@example.com", 5, HOUR);
  await limiter.rateLimit("tools-sitemap-site:example.com", 10, 24 * HOUR);
  await limiter.acquireLease("crawl-site:example.com", 300);
  for (const bucket of shared.buckets) {
    assert.match(bucket, /^[a-z0-9_-]+:[0-9a-f]{32}$/);
    assert.ok(!bucket.includes("example"), bucket);
  }
  assert.equal(shared.buckets[0].split(":")[0], "login-email", "the scope stays readable");
  assert.notEqual(bucketName("x:1", "a"), bucketName("x:1", "b"), "the salt changes the digest");
  assert.equal(bucketName("x:1", "a"), bucketName("x:1", "a"));
});

test("when the store fails, counting falls back to memory, logs once and retries after the cooldown", async () => {
  let clock = Date.UTC(2026, 11, 21, 10, 0, 0);
  const shared = sharedStore(() => clock);
  const logs: string[] = [];
  const limiter = createRateLimiter({ remote: shared.store, salt: "s", now: () => clock, cooldownMs: 60_000, log: (m) => logs.push(m) });
  shared.setDown(true);
  const results = [];
  for (let i = 0; i < 3; i++) results.push((await limiter.rateLimit("contact:abc", 2, HOUR)).ok);
  assert.deepEqual(results, [true, true, false], "memory still enforces the limit");
  assert.equal(logs.length, 1);
  shared.setDown(false);
  clock += 30_000;
  const before = shared.buckets.length;
  await limiter.rateLimit("contact:abc", 2, HOUR);
  assert.equal(shared.buckets.length, before, "still in the cooldown: memory only");
  clock += 31_000;
  assert.equal((await limiter.rateLimit("contact:abc", 2, HOUR)).ok, true, "the store is used again (its own count)");
  assert.equal(shared.buckets.length, before + 1);
});

test("without database credentials the limiter counts in memory", async () => {
  const limiter = createRateLimiter({ remote: null, salt: "s" });
  assert.equal((await limiter.rateLimit("login:x", 1, HOUR)).ok, true);
  assert.equal((await limiter.rateLimit("login:x", 1, HOUR)).ok, false);
  await limiter.resetRateLimit("login:x");
  assert.equal((await limiter.rateLimit("login:x", 1, HOUR)).ok, true, "reset clears the count");
});

test("leases: one holder at a time, released or expired", async () => {
  let clock = Date.UTC(2026, 11, 21, 10, 0, 0);
  const shared = sharedStore(() => clock);
  const a = createRateLimiter({ remote: shared.store, salt: "s", now: () => clock });
  const b = createRateLimiter({ remote: shared.store, salt: "s", now: () => clock });
  assert.equal(await a.acquireLease("crawl-site:example.com", 300), true);
  assert.equal(await b.acquireLease("crawl-site:example.com", 300), false, "another instance can't crawl the same site");
  assert.equal(await b.acquireLease("crawl-site:other.example", 300), true, "other sites are free");
  await a.releaseLease("crawl-site:example.com");
  assert.equal(await b.acquireLease("crawl-site:example.com", 300), true, "free after release");
  clock += 301_000;
  assert.equal(await a.acquireLease("crawl-site:example.com", 300), true, "an unreleased lease expires");
});

test("the migration keeps the rate limit table and functions to the service role", () => {
  const sql = readFileSync(new URL("../supabase/migrations/20261221120000_rate_limits.sql", import.meta.url), "utf8");
  assert.match(sql, /alter table public\.rate_limits enable row level security;/);
  assert.match(sql, /revoke all on table public\.rate_limits from public, anon, authenticated;/);
  for (const fn of ["rate_limit_hit\\(text, integer, integer\\)", "rate_limit_reset\\(text\\)", "rate_limit_lease\\(text, integer\\)"]) {
    assert.match(sql, new RegExp(`revoke all on function public\\.${fn} from public, anon, authenticated;`));
    assert.match(sql, new RegExp(`grant execute on function public\\.${fn} to service_role;`));
  }
  assert.equal((sql.match(/set search_path = ''/g) ?? []).length, 3);
});
