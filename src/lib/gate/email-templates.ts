import { siteConfig } from "../../data/siteConfig.ts";
import { unsubscribePageUrl } from "./unsubscribe.ts";
import type { ToolGroup } from "./config.ts";

export interface ReportIssueItem {
  severity: "critical" | "warning" | "info" | "pass";
  title: string;
  found?: string;
  why?: string;
  fix?: string;
}

export interface CoreWebVitalRow {
  label: string;
  value: string;
  status?: "good" | "needs-improvement" | "poor";
}

export interface ToolResultEmailInput {
  toEmail: string;
  recipientName?: string | null;
  toolSlug: string;
  toolName: string;
  group: ToolGroup;
  /** Group A URL fields */
  domain?: string | null;
  checkedUrl?: string | null;
  headline?: string | null;
  score?: number | null;
  grade?: string | null;
  categoryScores?: { label: string; score: number }[];
  counts?: { critical: number; warning: number; passed: number };
  topFixes?: ReportIssueItem[];
  issues?: ReportIssueItem[];
  passedSummary?: string[];
  webVitals?: CoreWebVitalRow[];
  shareUrl?: string | null;
  /** Group B / C body text or notes */
  summaryNote?: string | null;
  resultText?: string | null;
  attachmentNames?: string[];
  siteUrl?: string;
  generatedAt?: Date;
}

export interface BuiltEmail {
  subject: string;
  html: string;
  text: string;
}

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function ctaUrl(siteUrl: string, domain?: string | null): string {
  const params = new URLSearchParams({
    utm_source: "report_email",
    utm_medium: "email",
    utm_campaign: "tools",
  });
  if (domain) params.set("domain", domain);
  return `${siteUrl.replace(/\/$/, "")}/contact?${params.toString()}`;
}

export function buildToolResultSubject(input: ToolResultEmailInput): string {
  if (input.group === "A" && input.domain) {
    if (typeof input.score === "number" && input.grade) {
      return `Your ${input.toolName} results for ${input.domain}: ${input.score}/100 (${input.grade})`;
    }
    return `Your ${input.toolName} results for ${input.domain}`;
  }
  return `Here's your ${input.toolName} result`;
}

/**
 * Responsive, table-based, inline-CSS, dark-mode-safe HTML email (max 640px)
 * plus matching plain-text version for Gmail, Outlook desktop/web, Apple Mail & mobile.
 */
export function buildToolResultEmail(input: ToolResultEmailInput): BuiltEmail {
  const siteUrl = (input.siteUrl || siteConfig.url).replace(/\/$/, "");
  const dateStr = (input.generatedAt || new Date()).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const subject = buildToolResultSubject(input);
  const bookUrl = ctaUrl(siteUrl, input.domain);
  const unsubUrl = unsubscribePageUrl(input.toEmail, siteUrl);
  const greeting = input.recipientName ? `Hi ${input.recipientName},` : "Hi there,";

  const criticalAndWarnings = (input.issues || []).filter(
    (i) => i.severity === "critical" || i.severity === "warning"
  );
  const top3 = (input.topFixes && input.topFixes.length > 0 ? input.topFixes : criticalAndWarnings).slice(0, 3);

  // Avoid repeating "98/100 (A)" if headline already starts with the score/grade
  const cleanedHeadline = (() => {
    const raw = (input.headline || "").trim();
    if (!raw) return null;
    if (typeof input.score === "number") {
      const stripped = raw
        .replace(new RegExp(`^${input.score}\\s*/\\s*100(?:\\s*\\([^)]+\\))?\\s*(?:[—–\\-·:]\\s*)?`, "i"), "")
        .trim();
      return stripped || null;
    }
    return raw;
  })();

  // ---------------- HTML sections ----------------
  const scoreBlock =
    typeof input.score === "number" || cleanedHeadline
      ? `
      <tr>
        <td style="padding: 20px 28px 12px 28px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#141414; border:1px solid #2a2a2a; border-left:4px solid #e40a2d; border-radius:10px;">
            <tr>
              <td style="padding:18px 20px;">
                ${input.domain ? `<div style="font-size:12px; letter-spacing:1px; text-transform:uppercase; color:#e40a2d; font-weight:700; margin-bottom:6px;">${esc(input.domain)} · ${esc(dateStr)}</div>` : `<div style="font-size:12px; letter-spacing:1px; text-transform:uppercase; color:#e40a2d; font-weight:700; margin-bottom:6px;">${esc(dateStr)}</div>`}
                ${
                  typeof input.score === "number"
                    ? `<div style="font-size:32px; line-height:1.1; font-weight:800; color:#ffffff; margin-bottom:6px;">${input.score}/100${input.grade ? ` <span style="color:#e40a2d;">(${esc(input.grade)})</span>` : ""}</div>`
                    : ""
                }
                ${cleanedHeadline ? `<div style="font-size:16px; line-height:1.45; font-weight:700; color:#ffffff;">${esc(cleanedHeadline)}</div>` : ""}
                ${
                  input.counts
                    ? `<div style="font-size:13px; color:#b4b8bb; margin-top:10px;">Critical: <strong style="color:#ff5c77;">${input.counts.critical}</strong> &nbsp;·&nbsp; Warnings: <strong style="color:#fbbf24;">${input.counts.warning}</strong> &nbsp;·&nbsp; Passed: <strong style="color:#34d399;">${input.counts.passed}</strong></div>`
                    : ""
                }
              </td>
            </tr>
          </table>
        </td>
      </tr>`
      : "";

  const categoryBlock =
    input.categoryScores && input.categoryScores.length > 0
      ? `
      <tr>
        <td style="padding: 8px 28px 12px 28px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate; border-spacing:6px 0; margin:0 -6px;">
            <tr>
              ${input.categoryScores
                .slice(0, 5)
                .map(
                  (c) => `
                <td align="center" style="background-color:#191919; border:1px solid #2a2a2a; border-radius:8px; padding:10px 6px;">
                  <div style="font-size:18px; font-weight:800; color:#ffffff;">${c.score}</div>
                  <div style="font-size:11px; color:#9ca3af; text-transform:uppercase; margin-top:2px;">${esc(c.label)}</div>
                </td>`
                )
                .join("")}
            </tr>
          </table>
        </td>
      </tr>`
      : "";

  const top3Block =
    top3.length > 0
      ? `
      <tr>
        <td style="padding: 16px 28px 8px 28px;">
          <div style="font-size:14px; font-weight:800; letter-spacing:1px; text-transform:uppercase; color:#e40a2d; margin-bottom:10px;">Top ${top3.length} Fixes</div>
          ${top3
            .map(
              (item, idx) => `
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#141414; border:1px solid #262626; border-radius:8px; margin-bottom:10px;">
              <tr>
                <td style="padding:14px 16px;">
                  <div style="font-size:14px; font-weight:700; color:#ffffff; margin-bottom:4px;">${idx + 1}. ${esc(item.title)}</div>
                  ${item.fix ? `<div style="font-size:13px; line-height:1.55; color:#d1d5db;">${esc(item.fix)}</div>` : ""}
                </td>
              </tr>
            </table>`
            )
            .join("")}
        </td>
      </tr>`
      : "";

  const issuesBlock =
    criticalAndWarnings.length > 0
      ? `
      <tr>
        <td style="padding: 12px 28px 8px 28px;">
          <div style="font-size:14px; font-weight:800; letter-spacing:1px; text-transform:uppercase; color:#ffffff; margin-bottom:10px;">All Critical Issues &amp; Warnings (${criticalAndWarnings.length})</div>
          ${criticalAndWarnings
            .slice(0, 25)
            .map((item) => {
              const badgeColor = item.severity === "critical" ? "#e40a2d" : "#d97706";
              const badgeLabel = item.severity === "critical" ? "CRITICAL" : "WARNING";
              return `
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#141414; border:1px solid #262626; border-radius:8px; margin-bottom:10px;">
                <tr>
                  <td style="padding:14px 16px;">
                    <span style="display:inline-block; background-color:${badgeColor}; color:#ffffff; font-size:10px; font-weight:700; letter-spacing:0.8px; padding:2px 7px; border-radius:4px; margin-bottom:6px;">${badgeLabel}</span>
                    <div style="font-size:14px; font-weight:700; color:#ffffff; margin-bottom:6px;">${esc(item.title)}</div>
                    ${item.found ? `<div style="font-size:13px; color:#b4b8bb; margin-bottom:4px;"><strong style="color:#ffffff;">Found:</strong> ${esc(item.found)}</div>` : ""}
                    ${item.why ? `<div style="font-size:13px; color:#b4b8bb; margin-bottom:4px;"><strong style="color:#ffffff;">Why it matters:</strong> ${esc(item.why)}</div>` : ""}
                    ${item.fix ? `<div style="font-size:13px; color:#d1d5db;"><strong style="color:#ffffff;">How to fix:</strong> ${esc(item.fix)}</div>` : ""}
                  </td>
                </tr>
              </table>`;
            })
            .join("")}
        </td>
      </tr>`
      : "";

  const vitalsBlock =
    input.webVitals && input.webVitals.length > 0
      ? `
      <tr>
        <td style="padding: 12px 28px 8px 28px;">
          <div style="font-size:14px; font-weight:800; letter-spacing:1px; text-transform:uppercase; color:#ffffff; margin-bottom:10px;">Core Web Vitals</div>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#141414; border:1px solid #262626; border-radius:8px;">
            ${input.webVitals
              .map(
                (v) => `
              <tr>
                <td style="padding:10px 16px; border-bottom:1px solid #222222; font-size:13px; color:#b4b8bb;">${esc(v.label)}</td>
                <td align="right" style="padding:10px 16px; border-bottom:1px solid #222222; font-size:13px; font-weight:700; color:#ffffff;">${esc(v.value)}</td>
              </tr>`
              )
              .join("")}
          </table>
        </td>
      </tr>`
      : "";

  const passedBlock =
    input.passedSummary && input.passedSummary.length > 0
      ? `
      <tr>
        <td style="padding: 12px 28px 8px 28px;">
          <div style="font-size:14px; font-weight:800; letter-spacing:1px; text-transform:uppercase; color:#34d399; margin-bottom:8px;">Passed Checks (${input.passedSummary.length})</div>
          <div style="font-size:13px; line-height:1.65; color:#b4b8bb;">${input.passedSummary.slice(0, 15).map((p) => `&#10003; ${esc(p)}`).join("<br/>")}</div>
        </td>
      </tr>`
      : "";

  const bodyResultBlock =
    input.summaryNote || input.resultText || (input.attachmentNames && input.attachmentNames.length > 0)
      ? `
      <tr>
        <td style="padding: 14px 28px 8px 28px;">
          ${input.summaryNote ? `<p style="margin:0 0 12px 0; font-size:14px; line-height:1.6; color:#d1d5db;">${esc(input.summaryNote)}</p>` : ""}
          ${
            input.resultText
              ? `<pre style="margin:0 0 12px 0; padding:14px 16px; background-color:#141414; border:1px solid #2a2a2a; border-radius:8px; font-family:Menlo, Consolas, monospace; font-size:12px; line-height:1.55; color:#f3f4f6; white-space:pre-wrap; word-break:break-word;">${esc(input.resultText.slice(0, 12000))}</pre>`
              : ""
          }
          ${
            input.attachmentNames && input.attachmentNames.length > 0
              ? `<div style="font-size:13px; color:#b4b8bb;">Attached files: <strong style="color:#ffffff;">${input.attachmentNames.map(esc).join(", ")}</strong></div>`
              : ""
          }
        </td>
      </tr>`
      : "";

  const shareBlock = input.shareUrl
    ? `
      <tr>
        <td align="center" style="padding: 16px 28px 8px 28px;">
          <a href="${esc(input.shareUrl)}" style="display:inline-block; background-color:#e40a2d; color:#ffffff; font-size:14px; font-weight:700; text-decoration:none; padding:13px 26px; border-radius:999px;">View the interactive report &rarr;</a>
          <div style="font-size:11px; color:#878c8f; margin-top:8px;">Private share link (noindex) · expires in 30 days</div>
        </td>
      </tr>`
    : "";

  const isAuditTool = input.group === "A";
  const ctaHeading = isAuditTool
    ? "Want these fixed? Book a free 30-min call"
    : "Need a website or app built? Book a free 30-min call";
  const ctaBody = isAuditTool
    ? "I help businesses fix SEO, performance and web engineering bottlenecks directly — no agency hand-offs."
    : "I build fast Next.js websites, SaaS MVPs, and custom business tools directly — no agency hand-offs.";

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="dark light" />
  <meta name="supported-color-schemes" content="dark light" />
  <title>${esc(subject)}</title>
</head>
<body style="margin:0; padding:0; background-color:#0a0a0a; color:#e5e7eb; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#0a0a0a; padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:640px; background-color:#0d0d0d; border:1px solid #222222; border-radius:14px; overflow:hidden;">
          <!-- Header -->
          <tr>
            <td style="padding:22px 28px; background-color:#141414; border-bottom:1px solid #242424;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td>
                    <a href="${esc(siteUrl)}" style="text-decoration:none; font-size:20px; font-weight:900; letter-spacing:1px; color:#ffffff;">HEY<span style="color:#e40a2d;">JOHNRY</span></a>
                  </td>
                  <td align="right" style="font-size:12px; color:#878c8f;">
                    ${esc(input.toolName)}
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Greeting -->
          <tr>
            <td style="padding:22px 28px 4px 28px; font-size:15px; line-height:1.6; color:#e5e7eb;">
              ${esc(greeting)}
            </td>
          </tr>

          ${scoreBlock}
          ${categoryBlock}
          ${top3Block}
          ${issuesBlock}
          ${vitalsBlock}
          ${passedBlock}
          ${bodyResultBlock}
          ${shareBlock}

          <!-- CTA -->
          <tr>
            <td style="padding: 20px 28px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#141414; border:1px solid #2a2a2a; border-radius:10px;">
                <tr>
                  <td style="padding:18px 20px;">
                    <div style="font-size:16px; font-weight:800; color:#ffffff; margin-bottom:6px;">${esc(ctaHeading)}</div>
                    <div style="font-size:13px; line-height:1.55; color:#b4b8bb; margin-bottom:14px;">${esc(ctaBody)}</div>
                    <a href="${esc(bookUrl)}" style="display:inline-block; background-color:#ffffff; color:#0d0d0d; font-size:13px; font-weight:700; text-decoration:none; padding:10px 20px; border-radius:999px;">Book a free 30-min call &rarr;</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:18px 28px 24px 28px; border-top:1px solid #222222; font-size:12px; line-height:1.6; color:#878c8f;">
              <div style="color:#d1d5db; font-weight:600;">${esc(siteConfig.author)} · ${esc(siteConfig.name)}</div>
              <div>${esc(siteConfig.location)} · <a href="mailto:${esc(siteConfig.email)}" style="color:#e40a2d; text-decoration:none;">${esc(siteConfig.email)}</a> · ${esc(siteConfig.phone)}</div>
              <div style="margin-top:8px;">You received this email because you requested your ${esc(input.toolName)} result on heyjohnry.com.</div>
              <div style="margin-top:6px;">
                <a href="${esc(unsubUrl)}" style="color:#b4b8bb; text-decoration:underline;">Unsubscribe from non-result emails</a>
                &nbsp;·&nbsp;
                <a href="${esc(siteUrl)}/privacy" style="color:#b4b8bb; text-decoration:underline;">Privacy Policy</a>
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  // ---------------- Plain-text version ----------------
  const textLines: string[] = [
    `${greeting}`,
    "",
    subject,
    `Date: ${dateStr}`,
  ];
  if (input.checkedUrl) textLines.push(`Checked URL: ${input.checkedUrl}`);
  if (typeof input.score === "number") {
    textLines.push(`Score: ${input.score}/100${input.grade ? ` (${input.grade})` : ""}`);
  }
  if (input.headline) textLines.push(`Summary: ${input.headline}`);
  if (input.counts) {
    textLines.push(
      `Checks — Critical: ${input.counts.critical}, Warnings: ${input.counts.warning}, Passed: ${input.counts.passed}`
    );
  }
  if (top3.length > 0) {
    textLines.push("", `TOP ${top3.length} FIXES:`);
    top3.forEach((item, idx) => {
      textLines.push(`${idx + 1}. ${item.title}${item.fix ? ` — ${item.fix}` : ""}`);
    });
  }
  if (criticalAndWarnings.length > 0) {
    textLines.push("", `CRITICAL ISSUES & WARNINGS (${criticalAndWarnings.length}):`);
    criticalAndWarnings.slice(0, 25).forEach((item) => {
      textLines.push(`- [${item.severity.toUpperCase()}] ${item.title}`);
      if (item.found) textLines.push(`  Found: ${item.found}`);
      if (item.why) textLines.push(`  Why: ${item.why}`);
      if (item.fix) textLines.push(`  Fix: ${item.fix}`);
    });
  }
  if (input.webVitals && input.webVitals.length > 0) {
    textLines.push("", "CORE WEB VITALS:");
    input.webVitals.forEach((v) => textLines.push(`- ${v.label}: ${v.value}`));
  }
  if (input.passedSummary && input.passedSummary.length > 0) {
    textLines.push("", `PASSED CHECKS (${input.passedSummary.length}):`);
    input.passedSummary.slice(0, 15).forEach((p) => textLines.push(`- ${p}`));
  }
  if (input.summaryNote) textLines.push("", input.summaryNote);
  if (input.resultText) textLines.push("", input.resultText.slice(0, 12000));
  if (input.attachmentNames && input.attachmentNames.length > 0) {
    textLines.push("", `Attached: ${input.attachmentNames.join(", ")}`);
  }
  if (input.shareUrl) {
    textLines.push("", `View the interactive report (30-day link): ${input.shareUrl}`);
  }
  textLines.push(
    "",
    `${ctaHeading}: ${bookUrl}`,
    "",
    `--`,
    `${siteConfig.author} | ${siteConfig.name} (${siteConfig.location})`,
    `${siteConfig.email} | ${siteConfig.phone}`,
    `You received this email because you requested your ${input.toolName} result on heyjohnry.com.`,
    `Unsubscribe: ${unsubUrl}`
  );

  return { subject, html, text: textLines.join("\n") };
}
