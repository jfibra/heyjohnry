import "server-only";
import nodemailer from "nodemailer";
import { siteConfig } from "@/data/siteConfig";

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

const headerSafe = (value: string) => value.replace(/[\r\n]+/g, " ").trim();

/**
 * Sends a Studio invitation through the site's SMTP account. The link points
 * at /studio/auth/confirm with a one-time token hash, so it works in any
 * browser and needs no change to the (shared) Supabase email templates.
 */
export async function sendStudioInviteEmail(input: { to: string; link: string; invitedBy: string; name?: string | null }) {
  const port = parseInt(process.env.SMTP_PORT || "465", 10);
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.hostinger.com",
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USERNAME || siteConfig.email, pass: process.env.SMTP_PASSWORD || "" },
  });
  const fromName = headerSafe(process.env.MAIL_FROM_NAME || "HeyJohnry Studio");
  const fromEmail = headerSafe(process.env.MAIL_FROM || siteConfig.email);
  const greeting = input.name ? `Hi ${input.name},` : "Hi,";
  const inviter = input.invitedBy;

  await transporter.sendMail({
    from: `"${fromName.replace(/"/g, "")}" <${fromEmail}>`,
    to: headerSafe(input.to),
    subject: "You're invited to HeyJohnry Studio",
    text: `${greeting}\n\n${inviter} invited you to HeyJohnry Studio, the private admin dashboard for ${siteConfig.name}.\n\nSet your password here (single use, expires soon):\n${input.link}\n\nIf the link has expired, use "Forgot password" on the Studio sign-in page.\nIf you weren't expecting this, you can ignore this email.`,
    html: `<!DOCTYPE html><html><body style="margin:0;padding:24px;background:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#18181b">
  <div style="max-width:520px;margin:0 auto;background:#fff;border:1px solid #e4e4e7;border-radius:12px;overflow:hidden">
    <div style="background:#0f0f12;color:#fff;padding:20px 24px;font-weight:600">HeyJohnry Studio</div>
    <div style="padding:24px;font-size:14px;line-height:1.6">
      <p style="margin:0 0 12px">${escapeHtml(greeting)}</p>
      <p style="margin:0 0 20px">${escapeHtml(inviter)} invited you to HeyJohnry Studio, the private admin dashboard for ${escapeHtml(siteConfig.name)}.</p>
      <p style="margin:0 0 24px"><a href="${escapeHtml(input.link)}" style="display:inline-block;background:#1e856c;color:#fff;text-decoration:none;padding:10px 18px;border-radius:12px;font-weight:600">Set your password</a></p>
      <p style="margin:0;color:#71717a;font-size:12px">The link works once and expires soon. If it has expired, use “Forgot password” on the Studio sign-in page. If you weren't expecting this, ignore this email.</p>
    </div>
  </div>
</body></html>`,
  });
}
