import "server-only";
import { getSupabaseAdmin, hasSupabaseAdmin } from "@/lib/supabase/admin";
import type { AuditMode, AuditReport } from "./types";

/** Results are reused for 24 hours; "Re-run" is allowed once an hour; share links last 30 days. */
export const CACHE_MS = 24 * 3_600_000;
export const RERUN_MS = 3_600_000;
export const KEEP_MS = 30 * 86_400_000;
/** Fresh audits per domain per day, across all visitors. */
export const DOMAIN_DAILY_LIMIT = 30;

interface Row {
  id: string;
  url: string;
  final_url: string;
  domain: string;
  mode: AuditMode;
  scores: AuditReport["scores"];
  grade: string;
  report: AuditReport;
  created_at: string;
}

/** A stored report whose PageSpeed run never finished (the visitor left, or it timed out) shows as "not available". */
export function settle(report: AuditReport, now = Date.now()): AuditReport {
  if (report.pagespeed !== "pending" || now - new Date(report.createdAt).getTime() < 3 * 60_000) return report;
  return { ...report, pagespeed: "unavailable", pagespeedNote: "Google PageSpeed didn't finish for this run." };
}

// Local development only (no database): audits live in this process.
// On globalThis because Next.js bundles API routes and pages separately.
const memory: Map<string, Row> = ((globalThis as { __heyjohnryAudits?: Map<string, Row> }).__heyjohnryAudits ??= new Map());
const memoryAllowed = () => process.env.VERCEL_ENV !== "production";

function toRow(report: AuditReport, key: string): Row {
  const { cached, ...clean } = report;
  void cached;
  return {
    id: report.id,
    url: key,
    final_url: report.finalUrl,
    domain: report.domain,
    mode: report.mode,
    scores: report.scores,
    grade: report.scores.grade,
    report: clean,
    created_at: report.createdAt,
  };
}

export async function saveAudit(report: AuditReport, key: string): Promise<boolean> {
  const row = toRow(report, key);
  if (hasSupabaseAdmin()) {
    try {
      const { error } = await getSupabaseAdmin().from("audits").upsert({ ...row, updated_at: new Date().toISOString() });
      if (!error) return true;
      console.warn("Audit save failed:", error.message);
    } catch (err) {
      console.warn("Audit save failed:", err);
    }
  }
  if (!memoryAllowed()) return false;
  memory.set(row.id, row);
  return true;
}

/** The newest audit of this address and mode since `since`, if any. */
export async function latestAudit(key: string, mode: AuditMode, since: Date): Promise<AuditReport | null> {
  if (hasSupabaseAdmin()) {
    try {
      const { data, error } = await getSupabaseAdmin()
        .from("audits")
        .select("report, created_at")
        .eq("url", key)
        .eq("mode", mode)
        .gte("created_at", since.toISOString())
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!error) {
        if (data) return settle(data.report as AuditReport);
        if (!memoryAllowed()) return null;
      } else console.warn("Audit lookup failed:", error.message);
    } catch (err) {
      console.warn("Audit lookup failed:", err);
    }
  }
  if (!memoryAllowed()) return null;
  const rows = [...memory.values()].filter((r) => r.url === key && r.mode === mode && new Date(r.created_at) >= since);
  rows.sort((a, b) => b.created_at.localeCompare(a.created_at));
  return rows[0] ? settle(rows[0].report) : null;
}

/** A stored audit for the share link; null once it is 30 days old. */
export async function getAudit(id: string): Promise<AuditReport | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const since = new Date(Date.now() - KEEP_MS).toISOString();
  if (hasSupabaseAdmin()) {
    try {
      const { data, error } = await getSupabaseAdmin().from("audits").select("report, created_at").eq("id", id).gte("created_at", since).maybeSingle();
      if (!error && data) return settle(data.report as AuditReport);
      if (error) console.warn("Audit lookup failed:", error.message);
    } catch (err) {
      console.warn("Audit lookup failed:", err);
    }
  }
  if (!memoryAllowed()) return null;
  const row = memory.get(id);
  return row && row.created_at >= since ? settle(row.report) : null;
}

/** Fresh audits of this domain in the last 24 hours. */
export async function domainRunsToday(domain: string): Promise<number> {
  const since = new Date(Date.now() - 86_400_000).toISOString();
  if (hasSupabaseAdmin()) {
    try {
      const { count, error } = await getSupabaseAdmin()
        .from("audits")
        .select("id", { count: "exact", head: true })
        .eq("domain", domain)
        .gte("created_at", since);
      if (!error) return count ?? 0;
      console.warn("Audit count failed:", error.message);
    } catch (err) {
      console.warn("Audit count failed:", err);
    }
  }
  return [...memory.values()].filter((r) => r.domain === domain && r.created_at >= since).length;
}

/** Deletes audits older than 30 days (daily cron). */
export async function purgeOldAudits(): Promise<number> {
  const before = new Date(Date.now() - KEEP_MS).toISOString();
  let removed = 0;
  for (const [id, row] of memory) if (row.created_at < before && memory.delete(id)) removed++;
  if (!hasSupabaseAdmin()) return removed;
  const { count, error } = await getSupabaseAdmin().from("audits").delete({ count: "exact" }).lt("created_at", before);
  if (error) throw new Error(`Audit purge failed: ${error.message}`);
  return removed + (count ?? 0);
}
