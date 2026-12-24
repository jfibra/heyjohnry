import "server-only";
import nodemailer from "nodemailer";
import { siteConfig } from "@/data/siteConfig";

export type MailProviderName = "smtp" | "resend" | "postmark";

export interface MailAttachment {
  filename: string;
  content: Buffer;
  contentType: string;
}

export interface MailMessage {
  to: string;
  replyTo?: string;
  subject: string;
  text: string;
  html: string;
  headers?: Record<string, string>;
  attachments?: MailAttachment[];
}

export interface MailProvider {
  readonly name: MailProviderName;
  isConfigured(): boolean;
  send(message: MailMessage): Promise<{ messageId?: string }>;
}

function headerSafe(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function getSender() {
  const fromName = process.env.MAIL_FROM_NAME || "Johnry Fibra | HeyJohnry";
  const fromEmail = process.env.MAIL_FROM || siteConfig.email;
  return { address: fromEmail, from: `"${headerSafe(fromName)}" <${fromEmail}>` };
}

/** Daily send limit (configurable via MAIL_DAILY_LIMIT; defaults to 800, ~80% of Hostinger Business Starter's 1,000/day SMTP cap). */
export function getDailyMailLimit(): number {
  const raw = parseInt(process.env.MAIL_DAILY_LIMIT || "800", 10);
  return Number.isFinite(raw) && raw > 0 ? raw : 800;
}

export function getActiveMailProviderName(): MailProviderName {
  const raw = (process.env.MAIL_PROVIDER || "smtp").trim().toLowerCase();
  if (raw === "resend" || raw === "postmark") return raw;
  return "smtp";
}

const smtpProvider: MailProvider = {
  name: "smtp",
  isConfigured: () => Boolean(process.env.SMTP_PASSWORD),
  async send(message) {
    const port = parseInt(process.env.SMTP_PORT || "465", 10);
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.hostinger.com",
      port,
      secure: port === 465,
      auth: {
        user: process.env.SMTP_USERNAME || siteConfig.email,
        pass: process.env.SMTP_PASSWORD || "",
      },
    });
    const { from, address } = getSender();
    const info = await transport.sendMail({
      from,
      to: headerSafe(message.to),
      replyTo: headerSafe(message.replyTo || address),
      subject: headerSafe(message.subject).slice(0, 200),
      text: message.text,
      html: message.html,
      headers: message.headers,
      attachments: (message.attachments || []).map((a) => ({
        filename: headerSafe(a.filename),
        content: a.content,
        contentType: a.contentType,
      })),
    });
    return { messageId: info.messageId };
  },
};

const resendProvider: MailProvider = {
  name: "resend",
  isConfigured: () => Boolean(process.env.RESEND_API_KEY),
  async send(message) {
    const { from, address } = getSender();
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [headerSafe(message.to)],
        reply_to: headerSafe(message.replyTo || address),
        subject: headerSafe(message.subject).slice(0, 200),
        text: message.text,
        html: message.html,
        headers: message.headers,
        attachments: (message.attachments || []).map((a) => ({
          filename: headerSafe(a.filename),
          content: a.content.toString("base64"),
        })),
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const data = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) throw new Error(data.message || `Resend HTTP ${res.status}`);
    return { messageId: data.id };
  },
};

const postmarkProvider: MailProvider = {
  name: "postmark",
  isConfigured: () => Boolean(process.env.POSTMARK_SERVER_TOKEN),
  async send(message) {
    const { from, address } = getSender();
    const res = await fetch("https://api.postmarkapp.com/email", {
      method: "POST",
      headers: {
        "X-Postmark-Server-Token": process.env.POSTMARK_SERVER_TOKEN || "",
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        From: from,
        To: headerSafe(message.to),
        ReplyTo: headerSafe(message.replyTo || address),
        Subject: headerSafe(message.subject).slice(0, 200),
        TextBody: message.text,
        HtmlBody: message.html,
        Headers: message.headers
          ? Object.entries(message.headers).map(([Name, Value]) => ({ Name, Value }))
          : undefined,
        Attachments: (message.attachments || []).map((a) => ({
          Name: headerSafe(a.filename),
          Content: a.content.toString("base64"),
          ContentType: a.contentType,
        })),
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const data = (await res.json().catch(() => ({}))) as { MessageID?: string; Message?: string };
    if (!res.ok) throw new Error(data.Message || `Postmark HTTP ${res.status}`);
    return { messageId: data.MessageID };
  },
};

export function getMailProvider(): MailProvider {
  const name = getActiveMailProviderName();
  if (name === "resend") return resendProvider;
  if (name === "postmark") return postmarkProvider;
  return smtpProvider;
}
