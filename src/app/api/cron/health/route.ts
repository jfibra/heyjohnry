import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { runHealthChecks } from "@/lib/monitoring/checks";
import { reportError } from "@/lib/monitoring/errors";
import { noStore, rejectUnauthorizedCron } from "../_lib/auth";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * GET /api/cron/health — uptime, database and auth-API checks.
 * Auth: Authorization: Bearer ${CRON_SECRET}. Uses the service-role client.
 */
export async function GET(request: Request) {
  const rejected = rejectUnauthorizedCron(request);
  if (rejected) return rejected;

  try {
    const run = await runHealthChecks(getSupabaseAdmin(), { mode: "service", trigger: "cron", respectEnabled: true });
    return NextResponse.json(
      {
        ok: run.skipped !== null || run.recorded,
        skipped: run.skipped,
        recorded: run.recorded,
        alert: run.alert,
        checks: run.checks.map((c) => ({ type: c.check_type, status: c.status, http_status: c.http_status, response_ms: c.response_ms })),
      },
      { headers: noStore }
    );
  } catch (err) {
    await reportError(err, { route: "/api/cron/health", method: "GET", source: "cron" });
    return NextResponse.json({ ok: false, error: "Health checks failed. The error has been logged." }, { status: 500, headers: noStore });
  }
}
