import "server-only";
import { createHash } from "node:crypto";
import { getMailProvider, getDailyMailLimit, type MailAttachment } from "@/lib/email/provider";
import { getSupabaseAdmin, hasSupabaseAdmin } from "@/lib/supabase/admin";
import { GATE_DEFAULTS } from "./config";
import { listUnsubscribeHeaders } from "./unsubscribe";

export type EmailAttachment = MailAttachment;

export interface QueuedToolEmailInput {
  leadId?: string | null;
  toEmail: string;
  toolSlug: string;
  /** Stable fingerprint of the result so identical resends are suppressed for 10 min. */
  resultFingerprint: string;
  subject: string;
  text: string;
  html: string;
  attachments?: EmailAttachment[];
}

export interface EmailDeliveryResult {
  sent: boolean;
  suppressed?: "duplicate_10m" | "mail_unconfigured" | "attachment_too_large";
  queued?: boolean;
  error?: string;
}

/** Backoff schedule in minutes after failures: 1m, 5m, 15m, 60m. */
export const RETRY_BACKOFF_MINUTES = [1, 5, 15, 60] as const;

function nextRetryIso(failedAttempts: number): string | null {
  const idx = failedAttempts - 1;
  if (idx < 0 || idx >= RETRY_BACKOFF_MINUTES.length) return null;
  return new Date(Date.now() + RETRY_BACKOFF_MINUTES[idx]! * 60_000).toISOString();
}

function headerSafe(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

export function makeEmailDedupeKey(toEmail: string, toolSlug: string, fingerprint: string): string {
  return createHash("sha256")
    .update(`${toEmail.trim().toLowerCase()}|${toolSlug}|${fingerprint}`)
    .digest("hex");
}

/** Filters attachments so total size stays under GATE_DEFAULTS.maxAttachmentBytes (2 MB). */
export function capAttachments(attachments: EmailAttachment[] = []): EmailAttachment[] {
  const out: EmailAttachment[] = [];
  let total = 0;
  for (const att of attachments) {
    if (!att.content || att.content.length === 0) continue;
    if (total + att.content.length > GATE_DEFAULTS.maxAttachmentBytes) continue;
    total += att.content.length;
    out.push(att);
  }
  return out;
}

export async function getDailyEmailSendStats(): Promise<{
  sentToday: number;
  limit: number;
  percent: number;
  provider: string;
}> {
  const limit = getDailyMailLimit();
  const provider = getMailProvider().name;
  if (!hasSupabaseAdmin()) return { sentToday: 0, limit, percent: 0, provider };

  const startOfUtcDay = new Date();
  startOfUtcDay.setUTCHours(0, 0, 0, 0);
  try {
    const { count } = await getSupabaseAdmin()
      .from("tool_email_queue")
      .select("id", { count: "exact", head: true })
      .eq("status", "sent")
      .gte("sent_at", startOfUtcDay.toISOString());
    const sentToday = count ?? 0;
    const percent = Math.min(100, Math.round((sentToday / limit) * 100));
    return { sentToday, limit, percent, provider };
  } catch {
    return { sentToday: 0, limit, percent: 0, provider };
  }
}

async function maybeAlertDailyLimit(): Promise<void> {
  if (!hasSupabaseAdmin()) return;
  const stats = await getDailyEmailSendStats();
  if (stats.sentToday < Math.ceil(stats.limit * 0.8)) return;
  const day = new Date().toISOString().slice(0, 10);
  try {
    await getSupabaseAdmin().rpc("notify_admins", {
      p_type: "mail_limit_warning",
      p_title: `Email sends reached ${stats.percent}% of daily limit`,
      p_body: `${stats.sentToday} of ${stats.limit} tool emails sent today via ${stats.provider.toUpperCase()}. Consider raising MAIL_DAILY_LIMIT or switching MAIL_PROVIDER to Resend/Postmark.`,
      p_link: "/studio/developer/integrations",
      p_severity: stats.percent >= 95 ? "critical" : "warning",
      p_entity_type: "mail",
      p_entity_id: day,
      p_dedupe_key: `mail_limit_80:${day}`,
    });
  } catch {
    // Non-fatal
  }
}

const memoryDedup = new Map<string, number>();

async function isRecentlySent(dedupeKey: string): Promise<boolean> {
  const now = Date.now();
  const memTs = memoryDedup.get(dedupeKey);
  if (memTs && now - memTs < GATE_DEFAULTS.dedupeWindowMs) return true;

  if (!hasSupabaseAdmin()) return false;
  try {
    const since = new Date(now - GATE_DEFAULTS.dedupeWindowMs).toISOString();
    const { data } = await getSupabaseAdmin()
      .from("tool_email_queue")
      .select("id")
      .eq("dedupe_key", dedupeKey)
      .in("status", ["sent", "pending"])
      .gte("created_at", since)
      .limit(1)
      .maybeSingle();
    return Boolean(data);
  } catch {
    return false;
  }
}

/**
 * Deduplicates (10 min), logs to `tool_email_queue`, sends IMMEDIATELY on unlock
 * via the configured MailProvider, and schedules retries (1, 5, 15, 60 min) on failure.
 */
export async function enqueueAndSendToolEmail(
  input: QueuedToolEmailInput
): Promise<EmailDeliveryResult> {
  const dedupeKey = makeEmailDedupeKey(input.toEmail, input.toolSlug, input.resultFingerprint);
  if (await isRecentlySent(dedupeKey)) {
    return { sent: false, suppressed: "duplicate_10m" };
  }

  const provider = getMailProvider();
  const attachments = capAttachments(input.attachments);
  const serializedAttachments = attachments.map((a) => ({
    filename: a.filename,
    contentType: a.contentType,
    base64: a.content.toString("base64"),
  }));

  let queueRowId: string | null = null;
  if (hasSupabaseAdmin()) {
    try {
      const { data } = await getSupabaseAdmin()
        .from("tool_email_queue")
        .insert({
          lead_id: input.leadId || null,
          to_email: input.toEmail.trim().toLowerCase(),
          tool_slug: input.toolSlug,
          dedupe_key: dedupeKey,
          subject: headerSafe(input.subject).slice(0, 200),
          text_body: input.text,
          html_body: input.html,
          attachments: serializedAttachments,
          status: provider.isConfigured() ? "pending" : "suppressed",
          attempts: 0,
        })
        .select("id")
        .maybeSingle();
      queueRowId = data?.id ?? null;
    } catch (err) {
      console.warn("tool_email_queue insert failed:", err);
    }
  }

  if (!provider.isConfigured()) {
    return { sent: false, suppressed: "mail_unconfigured" };
  }

  try {
    await provider.send({
      to: input.toEmail,
      subject: input.subject,
      text: input.text,
      html: input.html,
      headers: listUnsubscribeHeaders(input.toEmail),
      attachments,
    });
    memoryDedup.set(dedupeKey, Date.now());

    if (queueRowId && hasSupabaseAdmin()) {
      await getSupabaseAdmin()
        .from("tool_email_queue")
        .update({
          status: "sent",
          attempts: 1,
          sent_at: new Date().toISOString(),
          attachments: attachments.map((a) => ({ filename: a.filename, contentType: a.contentType })),
          next_retry_at: null,
        })
        .eq("id", queueRowId);
    }
    await maybeAlertDailyLimit();
    return { sent: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("Tool result email failed (queued for 1m retry):", message);
    if (queueRowId && hasSupabaseAdmin()) {
      await getSupabaseAdmin()
        .from("tool_email_queue")
        .update({
          status: "pending",
          attempts: 1,
          last_error: message.slice(0, 500),
          next_retry_at: nextRetryIso(1),
        })
        .eq("id", queueRowId);
    }
    return { sent: false, queued: true, error: message };
  }
}

/** Retries pending queued tool emails with backoff (1, 5, 15, 60 min). Run from health cron + daily safety sweep. */
export async function processPendingToolEmails(limit = 20): Promise<{ processed: number; sent: number; failed: number }> {
  const provider = getMailProvider();
  if (!hasSupabaseAdmin() || !provider.isConfigured()) return { processed: 0, sent: 0, failed: 0 };
  const admin = getSupabaseAdmin();
  const nowIso = new Date().toISOString();
  const { data: rows, error } = await admin
    .from("tool_email_queue")
    .select("id, to_email, subject, text_body, html_body, attachments, attempts")
    .eq("status", "pending")
    .lte("next_retry_at", nowIso)
    .order("created_at", { ascending: true })
    .limit(limit);

  if (error || !rows || rows.length === 0) return { processed: 0, sent: 0, failed: 0 };

  let sent = 0;
  let failed = 0;
  for (const row of rows) {
    const rawAtts = Array.isArray(row.attachments) ? row.attachments : [];
    const attachments: EmailAttachment[] = rawAtts
      .filter((a): a is { filename: string; contentType: string; base64: string } => Boolean(a && a.base64))
      .map((a) => ({
        filename: a.filename,
        contentType: a.contentType,
        content: Buffer.from(a.base64, "base64"),
      }));
    const attempts = (row.attempts || 0) + 1;
    try {
      await provider.send({
        to: row.to_email,
        subject: row.subject,
        text: row.text_body,
        html: row.html_body,
        headers: listUnsubscribeHeaders(row.to_email),
        attachments,
      });
      await admin
        .from("tool_email_queue")
        .update({
          status: "sent",
          attempts,
          sent_at: new Date().toISOString(),
          attachments: attachments.map((a) => ({ filename: a.filename, contentType: a.contentType })),
          next_retry_at: null,
        })
        .eq("id", row.id);
      sent++;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const nextRetry = nextRetryIso(attempts);
      await admin
        .from("tool_email_queue")
        .update({
          status: nextRetry ? "pending" : "failed",
          attempts,
          last_error: msg.slice(0, 500),
          next_retry_at: nextRetry,
        })
        .eq("id", row.id);
      if (!nextRetry) failed++;
    }
  }
  if (sent > 0) await maybeAlertDailyLimit();
  return { processed: rows.length, sent, failed };
}
