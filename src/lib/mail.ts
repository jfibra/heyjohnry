import "server-only";
import nodemailer from "nodemailer";
import { siteConfig } from "@/data/siteConfig";

export interface InquiryEmailPayload {
  name: string;
  email: string;
  phone?: string;
  company?: string;
  projectType?: string;
  budget?: string;
  timeline?: string;
  message: string;
  referenceUrl?: string;
  /** Recipient; defaults to the business inbox. */
  to?: string;
  /** Link to the lead in HeyJohnry Studio. */
  studioUrl?: string;
}

/** SMTP is considered configured once a password is provided. */
export function isMailConfigured(): boolean {
  return Boolean(process.env.SMTP_PASSWORD);
}

function escapeHtml(value: string | undefined | null): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Strips CR/LF so user input can never inject extra mail headers. */
function headerSafe(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function field(label: string, value: string | undefined, html?: string) {
  if (!value) return "";
  return `
            <div class="field">
              <div class="label">${escapeHtml(label)}</div>
              <div class="value">${html ?? escapeHtml(value)}</div>
            </div>`;
}

export async function sendInquiryEmail(data: InquiryEmailPayload) {
  const host = process.env.SMTP_HOST || "smtp.hostinger.com";
  const port = parseInt(process.env.SMTP_PORT || "465", 10);
  const user = process.env.SMTP_USERNAME || siteConfig.email;
  const pass = process.env.SMTP_PASSWORD || "";
  const fromName = process.env.MAIL_FROM_NAME || "Johnry Fibra | HeyJohnry";
  const fromEmail = process.env.MAIL_FROM || siteConfig.email;
  const to = data.to || siteConfig.email;

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465, // true for 465, false for 587
    auth: { user, pass },
  });

  const safeEmail = escapeHtml(data.email);
  const htmlContent = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #0f172a; margin: 0; padding: 24px; }
          .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05); }
          .header { background: #0f172a; color: #ffffff; padding: 24px; text-align: left; }
          .header h1 { margin: 0; font-size: 20px; font-weight: 700; }
          .header p { margin: 4px 0 0; font-size: 13px; color: #94a3b8; }
          .body { padding: 24px; }
          .field { margin-bottom: 16px; }
          .label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; font-weight: 600; margin-bottom: 4px; }
          .value { font-size: 15px; color: #0f172a; font-weight: 500; }
          .message-box { background: #f1f5f9; padding: 16px; border-radius: 8px; border-left: 4px solid #e40a2d; font-size: 14px; line-height: 1.6; color: #334155; white-space: pre-wrap; margin-top: 8px; }
          .button { display: inline-block; background: #e40a2d; color: #ffffff !important; text-decoration: none; padding: 10px 18px; border-radius: 8px; font-size: 14px; font-weight: 600; }
          .footer { padding: 16px 24px; background: #f8fafc; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b; text-align: center; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>New inquiry received on HeyJohnry</h1>
            <p>Submitted through the website contact form</p>
          </div>
          <div class="body">
            ${field("Name", data.name)}
            ${field("Email address", data.email, `<a href="mailto:${safeEmail}" style="color: #e40a2d;">${safeEmail}</a>`)}
            ${field("Phone / WhatsApp", data.phone)}
            ${field("Company", data.company)}
            ${field("Project type", data.projectType)}
            ${field("Estimated budget", data.budget)}
            ${field("Timeline", data.timeline)}
            ${field("Reference", data.referenceUrl)}
            <div class="field">
              <div class="label">Project scope &amp; message</div>
              <div class="message-box">${escapeHtml(data.message)}</div>
            </div>
            ${data.studioUrl ? `<p style="margin-top:24px;"><a class="button" href="${escapeHtml(data.studioUrl)}">Open lead in Studio</a></p>` : ""}
          </div>
          <div class="footer">
            HeyJohnry website notification &bull; Reply directly to this email to reach ${escapeHtml(data.name)}
          </div>
        </div>
      </body>
    </html>
  `;

  const name = headerSafe(data.name).slice(0, 120);
  return await transporter.sendMail({
    from: `"${headerSafe(fromName)}" <${fromEmail}>`,
    to,
    replyTo: headerSafe(data.email),
    subject: `New project inquiry from ${name} (${headerSafe(data.projectType || "HeyJohnry")})`,
    text: [
      `New inquiry from ${data.name} (${data.email})`,
      `Phone: ${data.phone || "N/A"}`,
      `Company: ${data.company || "N/A"}`,
      `Project type: ${data.projectType || "N/A"}`,
      `Budget: ${data.budget || "N/A"}`,
      `Timeline: ${data.timeline || "N/A"}`,
      "",
      "Message:",
      data.message,
      data.studioUrl ? `\nOpen in Studio: ${data.studioUrl}` : "",
    ].join("\n"),
    html: htmlContent,
  });
}

export const sendContactNotification = sendInquiryEmail;
