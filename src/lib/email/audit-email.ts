/**
 * The "here's your website audit" email. Plain TypeScript with no path
 * aliases, so it can be unit tested.
 */
import type { AuditReport } from "../audit/types.ts";
import { topFixes } from "../audit/score.ts";

export interface AuditEmailInput {
  report: AuditReport;
  name: string | null;
  shareUrl: string;
  callUrl: string;
  callLabel: string;
  siteUrl: string;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

export function auditEmail(input: AuditEmailInput): { subject: string; text: string; html: string; filename: string } {
  const { report } = input;
  const s = report.scores;
  const hello = input.name ? `Hi ${input.name.split(/\s+/)[0]},` : "Hi,";
  const top = topFixes(report.checks);
  const subject = `Your website audit: ${report.domain} scored ${s.overall}/100 (${s.grade})`;
  const filename = `website-audit-${report.domain.replace(/[^a-z0-9.-]/gi, "-")}.pdf`;
  const cats = s.categories.map((c) => `${c.label}: ${c.score ?? "–"}`).join(" · ");

  const text = [
    hello,
    "",
    `Here's the audit of ${report.finalUrl}. The full report is attached as a PDF.`,
    "",
    `Score: ${s.overall}/100, grade ${s.grade}. ${s.summary}`,
    cats,
    "",
    ...(top.length ? ["Top fixes:", ...top.map((c, i) => `${i + 1}. ${c.title}: ${c.fix[0] ?? c.found}`), ""] : []),
    `Online report (30 days): ${input.shareUrl}`,
    "",
    `Want these fixed? ${input.callLabel}: ${input.callUrl}`,
    "",
    "Johnry Fibra",
    input.siteUrl,
    "",
    "You got this email because you asked for this report on heyjohnry.com.",
  ].join("\n");

  const row = (label: string, value: string) =>
    `<tr><td style="padding:6px 0;color:#bbbbbb;font-size:14px;">${esc(label)}</td><td align="right" style="padding:6px 0;color:#ffffff;font-size:14px;font-weight:bold;">${esc(value)}</td></tr>`;
  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#0b0b0b;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#0b0b0b;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:100%;font-family:Arial,Helvetica,sans-serif;color:#ffffff;">
<tr><td style="padding:0 0 18px 0;"><img src="${esc(input.siteUrl)}/email/heyjohnry-logo.png" width="160" height="35" alt="HeyJohnry" style="display:block;width:160px;height:auto;border:0;"></td></tr>
<tr><td style="background:#161616;border-radius:12px;padding:28px;">
<p style="margin:0 0 12px 0;font-size:15px;line-height:1.5;">${esc(hello)}</p>
<p style="margin:0 0 20px 0;font-size:15px;line-height:1.5;">Here's the audit of <a href="${esc(report.finalUrl)}" style="color:#e40a2d;">${esc(report.domain)}</a>. The full report is attached as a PDF.</p>
<p style="margin:0;font-size:48px;font-weight:bold;color:#e40a2d;line-height:1;">${s.overall}<span style="font-size:18px;color:#bbbbbb;"> /100 · grade ${s.grade}</span></p>
<p style="margin:8px 0 18px 0;font-size:14px;line-height:1.5;color:#dddddd;">${esc(s.summary)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${s.categories.map((c) => row(c.label, c.score === null ? "–" : `${c.score}/100`)).join("")}</table>
${
  top.length
    ? `<p style="margin:22px 0 8px 0;font-size:15px;font-weight:bold;">Top fixes</p><ol style="margin:0;padding-left:20px;font-size:14px;line-height:1.5;color:#dddddd;">${top
        .map((c) => `<li style="margin-bottom:6px;"><strong style="color:#ffffff;">${esc(c.title)}</strong>: ${esc(c.fix[0] ?? c.found)}</li>`)
        .join("")}</ol>`
    : ""
}
<p style="margin:24px 0 0 0;"><a href="${esc(input.shareUrl)}" style="display:inline-block;background:#e40a2d;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 18px;border-radius:999px;font-size:14px;">Open the full report</a></p>
<p style="margin:12px 0 0 0;font-size:14px;line-height:1.5;color:#dddddd;">Want these fixed? <a href="${esc(input.callUrl)}" style="color:#e40a2d;">${esc(input.callLabel)}</a>.</p>
</td></tr>
<tr><td style="padding:16px 4px;font-size:12px;line-height:1.5;color:#888888;">Johnry Fibra · <a href="${esc(input.siteUrl)}" style="color:#888888;">heyjohnry.com</a><br>You got this email because you asked for this report on heyjohnry.com.</td></tr>
</table></td></tr></table></body></html>`;
  return { subject, text, html, filename };
}
