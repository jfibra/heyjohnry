import { NextRequest, NextResponse } from "next/server";
import { clientKey, rateLimit } from "@/lib/security/rate-limit";
import { getAudit } from "@/lib/audit/store";
import { auditPdf } from "@/lib/audit/pdf";
import { auditCallUrl, contactFallback } from "@/lib/audit/cta";
import { BOOK_CALL_LABEL, bookingUrl } from "@/lib/booking";
import { auditEmail } from "@/lib/email/audit-email";
import { isMailConfigured, sendAuditReportEmail } from "@/lib/mail";
import { getSupabaseAdmin, hasSupabaseAdmin } from "@/lib/supabase/admin";
import { siteConfig } from "@/data/siteConfig";
import type { AuditReport } from "@/lib/audit/types";

export const maxDuration = 30;

const NO_STORE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };
const fail = (status: number, error: string) => NextResponse.json({ error }, { status, headers: NO_STORE });
const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[a-z]{2,}$/i;

/** Saves the request as a lead (Studio is notified by a database trigger). Never blocks the report. */
async function saveLead(report: AuditReport, email: string, name: string | null, consent: boolean, action: "pdf" | "email") {
  if (!hasSupabaseAdmin()) return;
  try {
    const admin = getSupabaseAdmin();
    // The same person asking for the same report twice in an hour is one lead.
    const since = new Date(Date.now() - 3_600_000).toISOString();
    const { data: existing } = await admin.from("leads").select("id").eq("audit_id", report.id).ilike("email", email).gte("created_at", since).limit(1).maybeSingle();
    if (existing) {
      if (consent) await admin.from("leads").update({ follow_up_consent: true }).eq("id", existing.id);
      return;
    }
    const { error } = await admin.from("leads").insert({
      full_name: (name || email.split("@")[0]).slice(0, 160),
      email,
      description: `${report.domain} scored ${report.scores.overall}/100 (${report.scores.grade}). ${action === "pdf" ? "Downloaded the PDF report." : "Asked for the report by email."}`,
      reference_url: report.finalUrl.slice(0, 2048),
      source: "audit_tool",
      status: "new",
      notification_status: "skipped",
      landing_page: "/tools/website-audit",
      utm_source: "audit_tool",
      utm_medium: "report",
      utm_campaign: "tools",
      audit_id: report.id,
      follow_up_consent: consent,
    });
    if (error) console.warn("Audit lead insert failed:", error.message);
  } catch (err) {
    console.warn("Audit lead insert failed:", err);
  }
}

/**
 * Emails the report or returns it as a PDF:
 * POST { id, email, name?, consent, action: "pdf" | "email" }.
 */
export async function POST(request: NextRequest) {
  const limit = await rateLimit(clientKey(request.headers, "audit-report"), 10, 3_600_000);
  if (!limit.ok) return fail(429, "Too many requests. Please wait a few minutes and try again.");

  let body: { id?: unknown; email?: unknown; name?: unknown; consent?: unknown; action?: unknown };
  try {
    body = await request.json();
  } catch {
    return fail(400, "Something was missing from the request.");
  }
  const action = body.action === "email" ? "email" : body.action === "pdf" ? "pdf" : null;
  if (!action) return fail(400, "Choose to download or email the report.");
  const email = typeof body.email === "string" ? body.email.trim() : "";
  if (email.length > 254 || !EMAIL.test(email)) return fail(400, "Enter a valid email address.");
  const name = typeof body.name === "string" && body.name.trim() ? body.name.trim().replace(/[\r\n<>]+/g, " ").slice(0, 120) : null;
  const consent = body.consent === true;
  const report = typeof body.id === "string" ? await getAudit(body.id) : null;
  if (!report) return fail(404, "This report has expired. Run the audit again to get a new one.");
  if (action === "email" && !isMailConfigured()) return fail(503, "Email isn't available right now. Download the PDF instead.");

  const shareUrl = `${siteConfig.url}/tools/website-audit/r/${report.id}`;
  const booking = bookingUrl();
  const callUrl = booking ? auditCallUrl(booking, report.domain) : `${siteConfig.url}${contactFallback()}`;
  const pdf = await auditPdf(report, { shareUrl, callUrl, callLabel: BOOK_CALL_LABEL });
  const message = auditEmail({ report, name, shareUrl, callUrl, callLabel: BOOK_CALL_LABEL, siteUrl: siteConfig.url });

  if (action === "email") {
    try {
      await sendAuditReportEmail({ to: email, subject: message.subject, text: message.text, html: message.html, pdf, filename: message.filename });
    } catch (err) {
      console.error("Audit report email failed:", err);
      return fail(502, "The email couldn't be sent. Download the PDF instead, or try again in a minute.");
    }
    await saveLead(report, email, name, consent, action);
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  }

  await saveLead(report, email, name, consent, action);
  return new Response(new Uint8Array(pdf), {
    headers: {
      ...NO_STORE,
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${message.filename}"`,
      "Content-Length": String(pdf.length),
    },
  });
}
