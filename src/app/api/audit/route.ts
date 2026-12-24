import { NextRequest, NextResponse } from "next/server";
import { clientKey, rateLimit } from "@/lib/security/rate-limit";
import { addPageSpeed, runAudit, type Progress } from "@/lib/audit/run";
import { pagespeedKey } from "@/lib/audit/pagespeed";
import { CACHE_MS, DOMAIN_DAILY_LIMIT, RERUN_MS, domainRunsToday, latestAudit, saveAudit } from "@/lib/audit/store";
import { cacheKey, domainOf, normalizeAuditUrl } from "@/lib/audit/url";
import type { AuditMode } from "@/lib/audit/types";

// The page check takes up to ~25 s; Google PageSpeed can take another 30–60 s.
export const maxDuration = 120;

const HOUR = 3_600_000;
const NO_STORE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };
const fail = (status: number, error: string, headers: Record<string, string> = {}) =>
  NextResponse.json({ error }, { status, headers: { ...NO_STORE, ...headers } });

function ndjson(run: (send: (event: object) => void) => Promise<void>): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      let open = true;
      const send = (event: object) => {
        if (!open) return;
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        } catch {
          open = false; // the visitor left; keep going so the result is still saved
        }
      };
      try {
        await run(send);
      } catch (error) {
        console.error("Audit failed:", error);
        send({ type: "error", status: 500, error: "Something went wrong while checking that site. Please try again." });
      }
      send({ type: "done" });
      if (open) controller.close();
    },
  });
  return new Response(stream, {
    headers: { ...NO_STORE, "Content-Type": "application/x-ndjson; charset=utf-8", "X-Accel-Buffering": "no" },
  });
}

/**
 * Runs a website audit: POST { url, mode?: "full" | "meta", rerun?: boolean }.
 * Answers with newline-delimited JSON events: progress, result, pagespeed
 * (when Google PageSpeed finishes), error, done. Input errors and limits
 * answer with plain JSON and a 4xx status.
 */
export async function POST(request: NextRequest) {
  const burst = await rateLimit(clientKey(request.headers, "audit-requests"), 60, HOUR);
  if (!burst.ok) return fail(429, "Too many requests. Please wait a few minutes and try again.", { "Retry-After": String(burst.retryAfterSeconds) });

  let body: { url?: unknown; mode?: unknown; rerun?: unknown };
  try {
    body = await request.json();
  } catch {
    return fail(400, "Enter a website address, like example.com.");
  }
  const parsed = normalizeAuditUrl(body.url);
  if (!parsed.ok) return fail(400, parsed.error);
  const url = parsed.url;
  const mode: AuditMode = body.mode === "meta" ? "meta" : "full";
  const rerun = body.rerun === true;
  const key = cacheKey(url);
  const now = Date.now();

  const withPageSpeed = mode === "full" && !!pagespeedKey();
  const cached = await latestAudit(key, mode, new Date(now - CACHE_MS));
  const cacheComplete = !withPageSpeed || cached?.pagespeed === "done";
  if (cached && cacheComplete) {
    const age = now - new Date(cached.createdAt).getTime();
    if (!rerun || age < RERUN_MS) {
      const report = { ...cached, cached: true };
      const rerunAt = rerun ? new Date(new Date(cached.createdAt).getTime() + RERUN_MS).toISOString() : undefined;
      return ndjson(async (send) => send({ type: "result", report, rerunAt }));
    }
  }

  const limit =
    mode === "meta"
      ? await rateLimit(clientKey(request.headers, "audit-meta"), 20, HOUR)
      : await rateLimit(clientKey(request.headers, "audit"), 5, HOUR);
  if (!limit.ok) {
    const minutes = Math.max(1, Math.ceil(limit.retryAfterSeconds / 60));
    return fail(429, `You've reached the limit of ${mode === "meta" ? 20 : 5} checks an hour. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`, {
      "Retry-After": String(limit.retryAfterSeconds),
    });
  }
  const domain = domainOf(url);
  if ((await domainRunsToday(domain)) >= DOMAIN_DAILY_LIMIT) {
    return fail(429, `${domain} has been checked ${DOMAIN_DAILY_LIMIT} times today, which is the daily limit per site. Try again tomorrow.`);
  }

  return ndjson(async (send) => {
    const outcome = await runAudit(url, {
      mode,
      pagespeed: withPageSpeed,
      onProgress: (step: Progress) => send({ type: "progress", step }),
    });
    if (!outcome.ok) {
      send({ type: "error", status: outcome.status, error: outcome.error });
      return;
    }
    let report = outcome.report;
    if (mode === "full" && !withPageSpeed) report = { ...report, pagespeed: "unavailable", pagespeedNote: "Google PageSpeed isn't set up on this server yet." };
    const saved = await saveAudit(report, key);
    send({ type: "result", report, shareable: saved });
    if (report.pagespeed !== "pending") return;
    send({ type: "progress", step: "pagespeed" });
    report = await addPageSpeed(report, outcome.facts, outcome.corpus);
    if (saved) await saveAudit(report, key);
    send({ type: "pagespeed", report });
  });
}
