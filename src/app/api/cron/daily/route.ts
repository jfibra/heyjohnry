import { NextResponse } from "next/server";
import { CLICK_RETENTION_DAYS } from "@/config/link-shortener";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { readSetting } from "@/lib/settings/server";
import { runLinkScan } from "@/lib/monitoring/checks";
import { reportError } from "@/lib/monitoring/errors";
import { DEFAULT_TZ, localDateString } from "@/lib/studio/date-range";
import { purgeOldAudits } from "@/lib/audit/store";
import { processPendingToolEmails } from "@/lib/gate/queue";
import { noStore, rejectUnauthorizedCron, step } from "../_lib/auth";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function validTimeZone(tz: string | undefined): string {
  if (!tz) return DEFAULT_TZ;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return tz;
  } catch {
    return DEFAULT_TZ;
  }
}

/** Local calendar date before `date` in tz, as YYYY-MM-DD. */
function previousLocalDay(date: Date, tz: string): string {
  const [y, m, d] = localDateString(date, tz).split("-").map(Number);
  const prev = new Date(Date.UTC(y!, m! - 1, d! - 1));
  return prev.toISOString().slice(0, 10);
}

async function rpc(name: string, args?: Record<string, unknown>) {
  const { data, error } = await getSupabaseAdmin().rpc(name, args);
  if (error) throw new Error(`${name}: ${error.message}`);
  return data as unknown;
}

/** Notify when the day just rolled up has the most page views on record. */
async function recordDayMilestone(day: string) {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("analytics_daily_summaries")
    .select("day, pageviews")
    .eq("dimension", "total")
    .eq("key", "")
    .order("pageviews", { ascending: false })
    .order("day", { ascending: true })
    .limit(2)
    .returns<{ day: string; pageviews: number }[]>();
  if (error) throw new Error(`analytics_daily_summaries: ${error.message}`);
  const [best, runnerUp] = data ?? [];
  if (!best || best.day !== day || !runnerUp || best.pageviews < 20 || best.pageviews <= runnerUp.pageviews) return { record: false };
  await rpc("notify_admins", {
    p_type: "analytics_milestone",
    p_title: `Record day: ${best.pageviews.toLocaleString("en-US")} page views`,
    p_body: `${day} beat the previous best of ${runnerUp.pageviews.toLocaleString("en-US")} page views.`,
    p_link: "/studio/analytics",
    p_severity: "success",
    p_entity_type: "analytics",
    p_entity_id: day,
    p_dedupe_key: `analytics_record:${day}`,
  });
  return { record: true, pageviews: best.pageviews };
}

/**
 * GET /api/cron/daily — nightly maintenance (02:00 Asia/Manila):
 *   1. roll up yesterday's analytics into daily summaries
 *   2. purge raw analytics older than the retention window
 *   3. deadline / follow-up / overdue-payment reminders
 *   4. record-day analytics milestone (when enabled)
 *   5. monitoring retention (checks 90 days, resolved errors 180 days)
 *   6. broken-link scan of the public site
 *   7. short link click details older than CLICK_RETENTION_DAYS
 *   8. website audit results older than 30 days (their share links expire)
 * Auth: Authorization: Bearer ${CRON_SECRET}. Steps run independently; a
 * failing step is logged to Error Logs and does not stop the others.
 */
export async function GET(request: Request) {
  const rejected = rejectUnauthorizedCron(request);
  if (rejected) return rejected;

  const supabase = getSupabaseAdmin();
  const [analytics, notifications, monitoring] = await Promise.all([
    readSetting("analytics", supabase),
    readSetting("notifications", supabase),
    readSetting("monitoring", supabase),
  ]);
  const tz = validTimeZone(analytics.timezone);
  const day = previousLocalDay(new Date(), tz);
  const retentionDays = Math.min(1095, Math.max(30, Math.round(Number(analytics.raw_retention_days) || 395)));
  const daysAhead = Math.min(30, Math.max(0, Math.round(Number(notifications.deadline_days_ahead) || 0)));

  const steps = [
    await step("analytics_rollup", () => rpc("analytics_rollup_day", { p_day: day, p_tz: tz }).then(() => ({ day, tz }))),
    await step("analytics_retention", () => rpc("analytics_apply_retention", { p_raw_days: retentionDays, p_tz: tz })),
    await step("reminders", async () => {
      const startedAt = new Date(Date.now() - 30_000).toISOString(); // margin for clock skew
      const result = await rpc("studio_generate_reminders", { p_days_ahead: daysAhead });
      if (notifications.follow_up_reminders === false) {
        // The reminder function always includes follow-ups; withdraw them when turned off.
        const { error } = await supabase.from("admin_notifications").delete().eq("type", "follow_up_due").gte("created_at", startedAt);
        if (error) throw new Error(`withdraw follow-up reminders: ${error.message}`);
      }
      return result;
    }),
    await step("analytics_milestones", async () => {
      if (!notifications.analytics_milestones) return { skipped: "turned off" };
      return recordDayMilestone(day);
    }),
    await step("monitoring_retention", () => rpc("monitoring_apply_retention")),
    await step("link_scan", async () => {
      if (!monitoring.target_url) return { skipped: "No monitoring target URL configured." };
      return runLinkScan(supabase, { targetUrl: monitoring.target_url, maxPages: 50, budgetMs: 35_000 });
    }),
    await step("short_link_click_retention", async () => {
      const cutoff = new Date(Date.now() - CLICK_RETENTION_DAYS * 86_400_000).toISOString();
      const { error, count } = await supabase.from("link_clicks").delete({ count: "exact" }).lt("clicked_at", cutoff);
      if (error) throw new Error(`delete old link clicks: ${error.message}`);
      return { deleted: count ?? 0, before: cutoff };
    }),
    await step("audit_retention", async () => {
      // Before the website audit migration runs the table doesn't exist yet.
      try {
        return { deleted: await purgeOldAudits() };
      } catch (error) {
        if (/relation .*audits.* does not exist|Could not find the table/i.test(String((error as Error).message))) return { skipped: "audits table not created yet" };
        throw error;
      }
    }),
    await step("tool_email_queue_retry", async () => {
      try {
        return await processPendingToolEmails(20);
      } catch (error) {
        if (/relation .*tool_email_queue.* does not exist|Could not find the table/i.test(String((error as Error).message))) return { skipped: "tool_email_queue not created yet" };
        throw error;
      }
    }),
    await step("tool_reports_retention", async () => {
      try {
        const { error, count } = await supabase
          .from("tool_result_reports")
          .delete({ count: "exact" })
          .lt("expires_at", new Date().toISOString());
        if (error) throw error;
        return { deleted: count ?? 0 };
      } catch (error) {
        if (/relation .*tool_result_reports.* does not exist|Could not find the table/i.test(String((error as Error).message))) return { skipped: "tool_result_reports not created yet" };
        throw error;
      }
    }),
    await step("tool_leads_12m_anonymization", async () => {
      try {
        const anonymized = await rpc("leads_anonymize_expired_tool_leads");
        return { anonymized };
      } catch (error) {
        if (/function .*leads_anonymize_expired_tool_leads.* does not exist/i.test(String((error as Error).message))) return { skipped: "retention function not created yet" };
        throw error;
      }
    }),
  ];

  const failed = steps.filter((s) => !s.ok);
  for (const s of failed) {
    if (!s.ok) await reportError(s.cause, { route: "/api/cron/daily", method: "GET", source: "cron", extra: { step: s.name } });
  }

  return NextResponse.json(
    {
      ok: failed.length === 0,
      steps: steps.map((s) => (s.ok ? { name: s.name, ok: true, ms: s.ms, result: s.result } : { name: s.name, ok: false, ms: s.ms, error: s.error })),
    },
    { status: failed.length ? 500 : 200, headers: noStore }
  );
}
