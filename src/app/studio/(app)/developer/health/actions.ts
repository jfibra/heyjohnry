"use server";

import { withAdmin } from "@/lib/studio/action";
import { runHealthChecks } from "@/lib/monitoring/checks";
import type { ActionResult } from "@/lib/studio/form-state";

const LABELS = { uptime: "Website", database: "Database", api: "Auth API", links: "Links" } as const;

/** Runs the uptime, database and auth-API checks now and records the results. */
export async function runHealthChecksNow(): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase }) => {
      const run = await runHealthChecks(supabase, { mode: "admin", trigger: "manual" });
      const summary = run.checks
        .map((c) => `${LABELS[c.check_type]} ${c.status}${c.response_ms !== null ? ` (${c.response_ms} ms)` : ""}`)
        .join(" · ");
      if (!run.recorded) return { ok: false, error: `Checks ran (${summary}) but could not be saved.` };
      return { ok: true, message: summary || "Checks complete", summary: `Ran health checks: ${summary}` };
    },
    { activity: { action: "monitoring.checks_run", entityType: "website_check" } }
  );
}
