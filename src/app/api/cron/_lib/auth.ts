import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { hasSupabaseAdmin } from "@/lib/supabase/admin";

/**
 * Scheduled jobs authenticate with `Authorization: Bearer ${CRON_SECRET}`
 * (Vercel Cron sends this header automatically when CRON_SECRET is set).
 * Both values are hashed first so the comparison is constant-time and does
 * not leak the secret's length. Returns a response to send when the request
 * must be rejected, or null when it may proceed.
 */
export function rejectUnauthorizedCron(request: Request): NextResponse | null {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ ok: false, error: "CRON_SECRET is not configured." }, { status: 503, headers: noStore });
  }
  const provided = request.headers.get("authorization") ?? "";
  const a = createHash("sha256").update(provided).digest();
  const b = createHash("sha256").update(`Bearer ${secret}`).digest();
  if (!timingSafeEqual(a, b)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401, headers: noStore });
  }
  if (!hasSupabaseAdmin()) {
    return NextResponse.json({ ok: false, error: "Supabase service credentials are not configured." }, { status: 503, headers: noStore });
  }
  return null;
}

export const noStore = { "Cache-Control": "no-store" };

/** Runs one job step, capturing its outcome without aborting the others. */
export async function step<T>(name: string, run: () => Promise<T>): Promise<{ name: string; ok: true; result: T; ms: number } | { name: string; ok: false; error: string; ms: number; cause: unknown }> {
  const started = Date.now();
  try {
    return { name, ok: true, result: await run(), ms: Date.now() - started };
  } catch (err) {
    return { name, ok: false, error: err instanceof Error ? err.message.slice(0, 300) : "failed", ms: Date.now() - started, cause: err };
  }
}
