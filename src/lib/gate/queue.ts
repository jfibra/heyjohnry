import "server-only";
import { createHash } from "node:crypto";
import nodemailer from "nodemailer";
import { siteConfig } from "@/data/siteConfig";
import { isMailConfigured } from "@/lib/mail";
import { getSupabaseAdmin, hasSupabaseAdmin } from "@/lib/supabase/admin";
import { GATE_DEFAULTS } from "./config";
import { listUnsubscribeHeaders } from "./unsubscribe";

export interface EmailAttachment {
  filename: string;
  content: Buffer;
  contentType: string;
}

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

function headerSafe(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function createTransport() {
  const port = parseInt(process.env.SMTP_PORT || "465", 10);
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.hostinger.com",
    port,
    secure: port === 465,
    auth: {
      user: process.env.SMTP_USERNAME || siteConfig.email,
      pass: process.env.SMTP_PASSWORD || "",
    },
  });
}

function sender() {
  const fromName = process.env.MAIL_FROM_NAME || "Johnry Fibra | HeyJohnry";
  const fromEmail = process.env.MAIL_FROM || siteConfig.email;
  return { address: fromEmail, from: `"${headerSafe(fromName)}" <${fromEmail}>` };
}

export function makeEmailDedupeKey(toEmail: string, toolSlug: string, fingerprint: string): string {
  return createHash("sha256")
    .update(`${toEmail.trim().toLowerCase()}|${toolSlug}|${fingerprint}`)
    .digest("hex");
}

/** Filters attachments to guarantee total size stays under GATE_DEFAULTS.maxAttachmentBytes (2 MB). */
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

// In-memory 10-minute dedup fallback when Supabase admin is unavailable (tests / local dev)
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

async function sendViaSmtp(input: {
  toEmail: string;
  subject: string;
  text: string;
  html: string;
  attachments: EmailAttachment[];
}) {
  const { from, address } = sender();
  return createTransport().sendMail({
    from,
    to: headerSafe(input.toEmail),
    replyTo: address,
    subject: headerSafe(input.subject).slice(0, 200),
    text: input.text,
    html: input.html,
    headers: listUnsubscribeHeaders(input.toEmail),
    attachments: input.attachments.map((a) => ({
      filename: headerSafe(a.filename),
      content: a.content,
      contentType: a.contentType,
    })),
  });
}

/**
 * Deduplicates (10 min), logs to `tool_email_queue`, attempts immediate SMTP delivery,
 * and schedules retries on transient failure (processed by `/api/cron/daily`).
 */
export async function enqueueAndSendToolEmail(
  input: QueuedToolEmailInput
): Promise<EmailDeliveryResult> {
  const dedupeKey = makeEmailDedupeKey(input.toEmail, input.toolSlug, input.resultFingerprint);
  if (await isRecentlySent(dedupeKey)) {
    return { sent: false, suppressed: "duplicate_10m" };
  }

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
          status: isMailConfigured() ? "pending" : "suppressed",
          attempts: 0,
        })
        .select("id")
        .maybeSingle();
      queueRowId = data?.id ?? null;
    } catch (err) {
      console.warn("tool_email_queue insert failed:", err);
    }
  }

  if (!isMailConfigured()) {
    return { sent: false, suppressed: "mail_unconfigured" };
  }

  try {
    await sendViaSmtp({
      toEmail: input.toEmail,
      subject: input.subject,
      text: input.text,
      html: input.html,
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
    return { sent: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("Tool result email failed (queued for retry):", message);
    if (queueRowId && hasSupabaseAdmin()) {
      const nextRetry = new Date(Date.now() + 5 * 60_000).toISOString();
      await getSupabaseAdmin()
        .from("tool_email_queue")
        .update({
          status: "pending",
          attempts: 1,
          last_error: message.slice(0, 500),
          next_retry_at: nextRetry,
        })
        .eq("id", queueRowId);
    }
    return { sent: false, queued: true, error: message };
  }
}

/** Retries pending queued tool emails (up to 3 attempts with backoff). Called from cron. */
export async function processPendingToolEmails(limit = 20): Promise<{ processed: number; sent: number; failed: number }> {
  if (!hasSupabaseAdmin() || !isMailConfigured()) return { processed: 0, sent: 0, failed: 0 };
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
      await sendViaSmtp({
        toEmail: row.to_email,
        subject: row.subject,
        text: row.text_body,
        html: row.html_body,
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
      const exhausted = attempts >= 3;
      await admin
        .from("tool_email_queue")
        .update({
          status: exhausted ? "failed" : "pending",
          attempts,
          last_error: msg.slice(0, 500),
          next_retry_at: exhausted ? null : new Date(Date.now() + attempts * 15 * 60_000).toISOString(),
        })
        .eq("id", row.id);
      if (exhausted) failed++;
    }
  }
  return { processed: rows.length, sent, failed };
}
