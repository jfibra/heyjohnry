import { NextResponse, after, type NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { getSupabaseAdmin, hasSupabaseAdmin } from "@/lib/supabase/admin";
import { clientKey, rateLimit } from "@/lib/security/rate-limit";
import { isMailConfigured, sendContactNotification, sendVisitorConfirmation } from "@/lib/mail";
import { readSetting } from "@/lib/settings/server";
import { reportError } from "@/lib/monitoring/errors";
import { siteConfig } from "@/data/siteConfig";

/**
 * Website contact form → Leads CRM.
 *
 * Order of operations guarantees an inquiry is never lost:
 *   1. validate + spam checks
 *   2. save the lead (service role, server-side only)
 *   3. record the conversion on the visitor's anonymous session
 *   4. respond, then send the email notification in the background and
 *      record whether it was delivered, plus a confirmation to the visitor
 *      (never for honeypot/timing traps or link-stuffed messages)
 * If the database is unavailable the email is sent synchronously instead, and
 * only if both fail does the visitor see an error (with a direct contact).
 */

const MAX_BODY_BYTES = 20 * 1024;
const DUPLICATE_WINDOW_MS = 10 * 60 * 1000;
/** Per-address limit, on top of the per-IP one. */
const EMAIL_LIMIT = 3;
const EMAIL_WINDOW_MS = 60 * 60 * 1000;

const optionalText = (max: number) =>
  z
    .string()
    .max(max * 2)
    .optional()
    .nullable()
    .transform((value) => {
      const trimmed = value?.trim();
      return trimmed ? trimmed.slice(0, max) : null;
    });

const contactSchema = z.object({
  name: z.string().trim().min(1, "Please provide your name.").max(160, "Name is too long."),
  email: z.string().trim().toLowerCase().pipe(z.email("Please provide a valid email address.").max(254)),
  phone: optionalText(40),
  company: optionalText(160),
  projectType: optionalText(80),
  budget: optionalText(80),
  timeline: optionalText(80),
  message: z.string().trim().min(1, "Please describe your project or inquiry.").max(5000, "Message is too long (5,000 characters max)."),
  referenceUrl: optionalText(500),
  /** Honeypot: real visitors never see or fill this field. */
  website: z.string().max(500).optional().nullable(),
  /** Milliseconds the form was open before submission (bot timing check). */
  elapsedMs: z.number().int().min(0).optional().nullable(),
  visitorId: z.uuid().optional().nullable(),
  sessionId: z.uuid().optional().nullable(),
  page: optionalText(200),
  /** Which form sent it: the /contact page, the Quick Message widget or the homepage form. */
  source: z.enum(["contact_page", "quick_chat", "homepage"]).optional().nullable(),
});

const SUCCESS_MESSAGE = "Thank you! Your project inquiry has been received. Johnry will be in touch shortly.";
const success = () => NextResponse.json({ success: true, message: SUCCESS_MESSAGE });

function fingerprint(email: string, message: string): string {
  return createHash("sha256")
    .update(`${email}|${message.toLowerCase().replace(/\s+/g, " ").trim()}`)
    .digest("hex")
    .slice(0, 40);
}

/** Link-stuffed messages are treated as spam: saved, but not auto-answered. */
function looksLikeSpam(message: string): boolean {
  return (message.match(/https?:\/\/|www\./gi) ?? []).length > 3;
}

function cleanUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString().slice(0, 500) : null;
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  const limit = await rateLimit(clientKey(request.headers, "contact"), 5, 10 * 60 * 1000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many submissions. Please wait a few minutes or email me directly." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }

  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Your message is too long." }, { status: 413 });
  }

  let input: unknown;
  try {
    input = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return NextResponse.json({ error: first?.message || "Please check the form and try again." }, { status: 400 });
  }
  const data = parsed.data;

  // Spam traps: pretend success so bots learn nothing.
  if (data.website || (typeof data.elapsedMs === "number" && data.elapsedMs < 2500)) {
    return success();
  }

  const emailHash = createHash("sha256").update(data.email).digest("hex").slice(0, 32);
  const perEmail = await rateLimit(`contact-email:${emailHash}`, EMAIL_LIMIT, EMAIL_WINDOW_MS);
  if (!perEmail.ok) {
    return NextResponse.json(
      { error: `You've already sent a few messages. Please wait a bit, or email ${siteConfig.email} directly.` },
      { status: 429, headers: { "Retry-After": String(perEmail.retryAfterSeconds) } }
    );
  }

  const fp = fingerprint(data.email, data.message);
  const referenceUrl = cleanUrl(data.referenceUrl);
  const notificationSettings = await readSetting("notifications");
  const emailWanted = notificationSettings.email_on_new_lead && isMailConfigured();
  const confirmVisitor = isMailConfigured() && !looksLikeSpam(data.message);
  const emailPayload = {
    name: data.name,
    email: data.email,
    phone: data.phone ?? undefined,
    company: data.company ?? undefined,
    projectType: data.projectType ?? undefined,
    budget: data.budget ?? undefined,
    timeline: data.timeline ?? undefined,
    message: data.message,
    referenceUrl: referenceUrl ?? undefined,
    source: data.source ?? (data.projectType === "Quick Chat Inquiry" ? "quick_chat" : "contact_page"),
    page: data.page?.split(/[?#]/)[0] ?? undefined,
    visitorId: data.visitorId ?? undefined,
    sessionId: data.sessionId ?? undefined,
    submittedAt: new Date(),
    to: notificationSettings.lead_email_recipient || siteConfig.email,
  } as const;
  const sendConfirmation = async () => {
    try {
      await sendVisitorConfirmation(emailPayload);
    } catch (err) {
      await reportError(err, { route: "/api/contact", method: "POST", source: "api", extra: { stage: "visitor-confirmation" } });
    }
  };

  let leadId: string | null = null;

  if (hasSupabaseAdmin()) {
    const supabase = getSupabaseAdmin();
    try {
      // Duplicate submissions (double clicks, retries) within 10 minutes.
      const since = new Date(Date.now() - DUPLICATE_WINDOW_MS).toISOString();
      const { data: existing } = await supabase
        .from("leads")
        .select("id")
        .eq("submission_fingerprint", fp)
        .gte("created_at", since)
        .limit(1)
        .maybeSingle();
      if (existing) return success();

      // Attribution comes from our own session record, never from the client.
      let attribution: Record<string, string | null> = {};
      if (data.sessionId) {
        const { data: session } = await supabase
          .from("analytics_sessions")
          .select("visitor_id, landing_path, referrer_domain, utm_source, utm_medium, utm_campaign")
          .eq("id", data.sessionId)
          .maybeSingle();
        if (session && (!data.visitorId || session.visitor_id === data.visitorId)) {
          attribution = {
            visitor_id: session.visitor_id,
            session_id: data.sessionId,
            landing_page: session.landing_path,
            referrer: session.referrer_domain,
            utm_source: session.utm_source,
            utm_medium: session.utm_medium,
            utm_campaign: session.utm_campaign,
          };
        }
      }

      const { data: lead, error } = await supabase
        .from("leads")
        .insert({
          full_name: data.name,
          email: data.email,
          phone: data.phone,
          company: data.company,
          project_type: data.projectType,
          description: data.message,
          budget_range: data.budget,
          timeline: data.timeline,
          reference_url: referenceUrl,
          source: "website_form",
          status: "new",
          notification_status: emailWanted ? "pending" : "skipped",
          submission_fingerprint: fp,
          ...attribution,
        })
        .select("id")
        .single();
      if (error) throw new Error(`lead insert failed: ${error.message}`);
      leadId = lead.id as string;

      if (attribution.session_id) {
        const { error: eventError } = await supabase.rpc("analytics_record_server_event", {
          p_session_id: attribution.session_id,
          p_name: "contact_submit",
          p_label: data.projectType ?? "inquiry",
          p_path: data.page?.split(/[?#]/)[0] ?? "/contact",
          p_props: {},
        });
        if (eventError) console.warn("[contact] conversion not recorded:", eventError.message);
      }
    } catch (err) {
      await reportError(err, { route: "/api/contact", method: "POST", source: "api" });
      leadId = null;
    }
  }

  if (leadId) {
    if (confirmVisitor) after(sendConfirmation);
    if (emailWanted) {
      const id = leadId;
      after(async () => {
        let status: "sent" | "failed" = "failed";
        try {
          await sendContactNotification({
            ...emailPayload,
            studioUrl: `${siteConfig.url}/studio/business/leads/${id}`,
          });
          status = "sent";
        } catch (err) {
          await reportError(err, { route: "/api/contact", method: "POST", source: "api", extra: { stage: "lead-email" } });
        }
        const { error } = await getSupabaseAdmin().from("leads").update({ notification_status: status }).eq("id", id);
        if (error) console.warn("[contact] notification status not saved:", error.message);
      });
    }
    return success();
  }

  // Database unavailable: email is now the only copy, so send it before replying.
  if (isMailConfigured()) {
    try {
      await sendContactNotification(emailPayload);
      if (confirmVisitor) after(sendConfirmation);
      return success();
    } catch (err) {
      await reportError(err, { route: "/api/contact", method: "POST", source: "api", extra: { stage: "fallback-email" } });
    }
  }

  return NextResponse.json(
    {
      error: `Sorry, your message could not be delivered right now. Please email ${siteConfig.email} directly.`,
    },
    { status: 503 }
  );
}
