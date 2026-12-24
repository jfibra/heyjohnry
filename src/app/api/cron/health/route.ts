import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { CONTENT_TAGS } from "@/lib/content/tags";
import { indexNowPaths, notifyIndexNow } from "@/lib/indexnow-content";
import { runHealthChecks } from "@/lib/monitoring/checks";
import { reportError } from "@/lib/monitoring/errors";
import { processPendingToolEmails } from "@/lib/gate/queue";
import { noStore, rejectUnauthorizedCron } from "../_lib/auth";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Scheduled blog posts that went live in the last 15 minutes (this cron runs
 * every 10). A scheduled post's publish time is after its last save; a post
 * published straight away has published_at <= updated_at. The posts cache is
 * expired first so the new page exists before search engines are told.
 */
async function submitScheduledPosts(): Promise<number> {
  const now = Date.now();
  const { data, error } = await getSupabaseAdmin()
    .from("blog_posts")
    .select("slug, published_at, updated_at")
    .eq("status", "published")
    .gt("published_at", new Date(now - 15 * 60_000).toISOString())
    .lte("published_at", new Date(now).toISOString());
  if (error) throw error;
  const wentLive = ((data ?? []) as { slug: string; published_at: string; updated_at: string }[]).filter(
    (p) => Date.parse(p.published_at) > Date.parse(p.updated_at)
  );
  if (wentLive.length === 0) return 0;
  revalidateTag(CONTENT_TAGS.posts, { expire: 0 });
  notifyIndexNow(wentLive.flatMap((p) => indexNowPaths.post(p.slug)));
  return wentLive.length;
}

/**
 * GET /api/cron/health — uptime, database and auth-API checks, plus IndexNow
 * for scheduled posts that just went live.
 * Auth: Authorization: Bearer ${CRON_SECRET}. Uses the service-role client.
 */
export async function GET(request: Request) {
  const rejected = rejectUnauthorizedCron(request);
  if (rejected) return rejected;

  let scheduledPosts: number | null = null;
  try {
    scheduledPosts = await submitScheduledPosts();
  } catch (err) {
    await reportError(err, { route: "/api/cron/health", method: "GET", source: "cron", extra: { step: "indexnow_scheduled_posts" } });
  }

  let emailRetries: { processed: number; sent: number; failed: number } | null = null;
  try {
    emailRetries = await processPendingToolEmails(20);
  } catch (err) {
    if (!/relation .*tool_email_queue.* does not exist|Could not find the table/i.test(String((err as Error).message))) {
      await reportError(err, { route: "/api/cron/health", method: "GET", source: "cron", extra: { step: "tool_email_retries" } });
    }
  }

  try {
    const run = await runHealthChecks(getSupabaseAdmin(), { mode: "service", trigger: "cron", respectEnabled: true });
    return NextResponse.json(
      {
        ok: run.skipped !== null || run.recorded,
        skipped: run.skipped,
        recorded: run.recorded,
        alert: run.alert,
        checks: run.checks.map((c) => ({ type: c.check_type, status: c.status, http_status: c.http_status, response_ms: c.response_ms })),
        scheduled_posts_submitted: scheduledPosts,
        email_retries: emailRetries,
      },
      { headers: noStore }
    );
  } catch (err) {
    await reportError(err, { route: "/api/cron/health", method: "GET", source: "cron" });
    return NextResponse.json({ ok: false, error: "Health checks failed. The error has been logged." }, { status: 500, headers: noStore });
  }
}
