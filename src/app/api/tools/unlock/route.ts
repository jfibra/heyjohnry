import { NextRequest, NextResponse } from "next/server";
import { clientKey, rateLimit } from "@/lib/security/rate-limit";
import { GATE_DEFAULTS, getToolGateSpec, NEVER_GATED_SLUGS } from "@/lib/gate/config";
import { validateGateEmail } from "@/lib/gate/email-validation";
import { detectSecretsInText } from "@/lib/gate/secrets-detector";
import {
  buildGateSetCookieHeader,
  createGateCookieValue,
  readGateCookieFromHeaders,
} from "@/lib/gate/cookie";
import { buildToolResultEmail, type ToolResultEmailInput } from "@/lib/gate/email-templates";
import { buildCsvBuffer, buildToolReportPdf } from "@/lib/gate/report-pdf";
import { enqueueAndSendToolEmail, type EmailAttachment } from "@/lib/gate/queue";
import { saveShareableToolReport, saveToolLead } from "@/lib/gate/server";
import { siteConfig } from "@/data/siteConfig";

export const maxDuration = 30;

const NO_STORE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };
const fail = (status: number, error: string, code?: string) =>
  NextResponse.json({ ok: false, error, ...(code ? { code } : {}) }, { status, headers: NO_STORE });

interface UnlockAttachmentPayload {
  filename: string;
  contentType: string;
  /** Base64 or utf-8 text content */
  base64?: string;
  text?: string;
}

interface UnlockBody {
  tool?: unknown;
  email?: unknown;
  name?: unknown;
  consentResult?: unknown;
  consentMarketing?: unknown;
  useCookie?: unknown;
  sendEmail?: unknown;
  // Optional Group A URL metadata
  checkedUrl?: unknown;
  checkedDomain?: unknown;
  headline?: unknown;
  score?: unknown;
  grade?: unknown;
  categoryScores?: unknown;
  counts?: unknown;
  topFixes?: unknown;
  issues?: unknown;
  passedSummary?: unknown;
  webVitals?: unknown;
  shareUrl?: unknown;
  sharePayload?: unknown;
  includePdf?: unknown;
  csv?: unknown;
  // Optional Group B / C email payload
  summaryNote?: unknown;
  resultText?: unknown;
  attachments?: unknown;
  resultFingerprint?: unknown;
}

export async function POST(request: NextRequest) {
  let body: UnlockBody;
  try {
    body = (await request.json()) as UnlockBody;
  } catch {
    return fail(400, "Invalid request body.");
  }

  const toolSlug = typeof body.tool === "string" ? body.tool.trim().toLowerCase() : "";
  if (!toolSlug || !/^[a-z0-9-]+$/.test(toolSlug)) {
    return fail(400, "Unknown tool.");
  }
  if (NEVER_GATED_SLUGS.has(toolSlug)) {
    return fail(400, "For your security, results from this tool are never sent or stored.", "never_gated");
  }

  const spec = getToolGateSpec(toolSlug);
  const existingCookie = readGateCookieFromHeaders(request.headers);
  const useCookie = body.useCookie === true && Boolean(existingCookie);

  let email = "";
  let name: string | null = null;
  let consentResult = false;
  let consentMarketing = false;

  if (useCookie && existingCookie) {
    email = existingCookie.email;
    name = existingCookie.name;
    consentResult = true;
  } else {
    // 1. IP rate limit: 5 unlocks per IP per hour
    const ipLimit = await rateLimit(
      clientKey(request.headers, "tool-unlock-ip"),
      GATE_DEFAULTS.rateLimits.unlocksPerIpPerHour,
      3_600_000
    );
    if (!ipLimit.ok) {
      return fail(429, "Too many unlock attempts. Please wait a bit before trying again.", "rate_limited");
    }

    // 2. Validate required consent checkbox
    if (body.consentResult !== true) {
      return fail(400, "Please tick the required consent box to receive your result.", "consent_required");
    }
    consentResult = true;
    consentMarketing = body.consentMarketing === true;

    // 3. Validate email (syntax + disposable blocklist + MX record)
    const rawEmail = typeof body.email === "string" ? body.email : "";
    const skipMx = process.env.GATE_SKIP_MX === "1";
    const validation = await validateGateEmail(rawEmail, { skipMx });
    if (!validation.ok) {
      return fail(400, validation.error || "Please enter a valid email address.", validation.code);
    }
    email = validation.normalized;
    name =
      typeof body.name === "string" && body.name.trim()
        ? body.name.trim().replace(/[\r\n<>]+/g, " ").slice(0, 120)
        : null;
  }

  // 4. Group C secret detection: never email inputs/outputs that look like secrets, keys, passwords, or JWTs
  const resultText = typeof body.resultText === "string" ? body.resultText : null;
  const summaryNote = typeof body.summaryNote === "string" ? body.summaryNote : null;
  if (spec.group === "C" && resultText) {
    const scan = detectSecretsInText(resultText, summaryNote);
    if (scan.hasSecret) {
      return fail(
        422,
        `We didn't email this result because it appears to contain sensitive credentials (${scan.reasons.slice(0, 2).join(", ")}). Copy it locally instead.`,
        "secret_detected"
      );
    }
  }

  // 5. Extract URL metadata (stored ONLY for URL tools)
  const checkedUrl = typeof body.checkedUrl === "string" ? body.checkedUrl.trim() : null;
  let checkedDomain = typeof body.checkedDomain === "string" ? body.checkedDomain.trim() : null;
  if (!checkedDomain && checkedUrl) {
    try {
      checkedDomain = new URL(checkedUrl).hostname;
    } catch {
      checkedDomain = null;
    }
  }
  const score = typeof body.score === "number" && Number.isFinite(body.score) ? body.score : null;
  const grade = typeof body.grade === "string" ? body.grade.trim() : null;

  // 6. Save/update lead in `leads`
  const { leadId } = await saveToolLead({
    email,
    name,
    toolSlug: spec.slug,
    toolName: spec.name,
    consentResult,
    consentMarketing,
    checkedUrl,
    checkedDomain,
    score,
    grade,
    isRepeatCookieUse: useCookie,
  });

  // 7. Email delivery (rate limited: 3/hour and 10/day per address)
  const shouldEmail = body.sendEmail !== false;
  let emailSent = false;
  let emailSuppressed: string | undefined;

  if (shouldEmail) {
    const emailHour = await rateLimit(
      `tool-email-h:${email}`,
      GATE_DEFAULTS.rateLimits.emailsPerAddressPerHour,
      3_600_000
    );
    const emailDay = await rateLimit(
      `tool-email-d:${email}`,
      GATE_DEFAULTS.rateLimits.emailsPerAddressPerDay,
      86_400_000
    );

    if (!emailHour.ok || !emailDay.ok) {
      emailSuppressed = "email_rate_limited";
    } else {
      let shareUrl = typeof body.shareUrl === "string" ? body.shareUrl : null;
      if (!shareUrl && spec.group === "A" && checkedUrl && checkedDomain && body.sharePayload && typeof body.sharePayload === "object") {
        const reportId = await saveShareableToolReport({
          toolSlug: spec.slug,
          toolName: spec.name,
          url: checkedUrl,
          domain: checkedDomain,
          headline: typeof body.headline === "string" ? body.headline : `${spec.name} report`,
          score,
          grade,
          payload: body.sharePayload as Record<string, unknown>,
        });
        if (reportId) {
          shareUrl = `${siteConfig.url}/tools/report/${reportId}`;
        }
      }

      const attachments: EmailAttachment[] = [];
      // Client-only media tools (image-compressor, image-resizer) NEVER accept or email user image attachments
      if (!spec.clientOnlyMedia && Array.isArray(body.attachments)) {
        for (const raw of body.attachments as UnlockAttachmentPayload[]) {
          if (!raw || typeof raw.filename !== "string" || typeof raw.contentType !== "string") continue;
          const content =
            typeof raw.base64 === "string"
              ? Buffer.from(raw.base64, "base64")
              : typeof raw.text === "string"
                ? Buffer.from(raw.text, "utf8")
                : null;
          if (content && content.length > 0 && content.length <= GATE_DEFAULTS.maxAttachmentBytes) {
            attachments.push({ filename: raw.filename, content, contentType: raw.contentType });
          }
        }
      }

      const emailInput: ToolResultEmailInput = {
        toEmail: email,
        recipientName: name,
        toolSlug: spec.slug,
        toolName: spec.name,
        group: spec.group,
        domain: checkedDomain,
        checkedUrl,
        headline: typeof body.headline === "string" ? body.headline : null,
        score,
        grade,
        categoryScores: Array.isArray(body.categoryScores) ? body.categoryScores : undefined,
        counts: body.counts && typeof body.counts === "object" ? (body.counts as ToolResultEmailInput["counts"]) : undefined,
        topFixes: Array.isArray(body.topFixes) ? body.topFixes : undefined,
        issues: Array.isArray(body.issues) ? body.issues : undefined,
        passedSummary: Array.isArray(body.passedSummary) ? body.passedSummary : undefined,
        webVitals: Array.isArray(body.webVitals) ? body.webVitals : undefined,
        shareUrl,
        summaryNote: spec.clientOnlyMedia
          ? summaryNote || "Your processed images are ready to download directly in your browser. As promised, your images were never uploaded to our servers or attached to this email."
          : summaryNote,
        resultText: spec.clientOnlyMedia ? null : resultText,
        attachmentNames: [],
      };

      // Generate branded PDF for Group A URL reports when requested
      if (spec.group === "A" && body.includePdf !== false) {
        try {
          const pdfBuf = await buildToolReportPdf(emailInput);
          const safeDom = (checkedDomain || spec.slug).replace(/[^a-z0-9.-]+/gi, "-");
          attachments.push({
            filename: `${spec.slug}-${safeDom}.pdf`,
            content: pdfBuf,
            contentType: "application/pdf",
          });
        } catch (err) {
          console.warn("Tool PDF generation skipped:", err);
        }
      }

      // Optional CSV attachment (broken links, sitemap URL list)
      if (body.csv && typeof body.csv === "object") {
        const csvObj = body.csv as { filename?: string; headers?: string[]; rows?: (string | number | null)[][] };
        if (Array.isArray(csvObj.headers) && Array.isArray(csvObj.rows)) {
          attachments.push({
            filename: csvObj.filename || `${spec.slug}.csv`,
            content: buildCsvBuffer(csvObj.headers, csvObj.rows),
            contentType: "text/csv; charset=utf-8",
          });
        }
      }

      emailInput.attachmentNames = attachments.map((a) => a.filename);
      const built = buildToolResultEmail(emailInput);
      const fingerprint =
        typeof body.resultFingerprint === "string" && body.resultFingerprint
          ? body.resultFingerprint
          : `${checkedUrl || ""}|${score ?? ""}|${(resultText || summaryNote || "").slice(0, 200)}`;

      const delivery = await enqueueAndSendToolEmail({
        leadId,
        toEmail: email,
        toolSlug: spec.slug,
        resultFingerprint: fingerprint,
        subject: built.subject,
        text: built.text,
        html: built.html,
        attachments,
      });

      emailSent = delivery.sent;
      emailSuppressed = delivery.suppressed;
    }
  }

  const headers = new Headers(NO_STORE);
  if (!useCookie) {
    const cookieVal = createGateCookieValue({ leadId, email, name });
    headers.set("Set-Cookie", buildGateSetCookieHeader(cookieVal));
  }

  return NextResponse.json(
    {
      ok: true,
      unlocked: true,
      emailSent,
      ...(emailSuppressed ? { emailSuppressed } : {}),
    },
    { status: 200, headers }
  );
}
