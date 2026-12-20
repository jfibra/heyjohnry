import "server-only";
import nodemailer from "nodemailer";
import { siteConfig } from "@/data/siteConfig";
import { buildLeadNotification, buildVisitorConfirmation, type LeadEmailData } from "@/lib/email/lead-emails";

export type { LeadEmailData, LeadSource } from "@/lib/email/lead-emails";

export interface InquiryEmailPayload extends LeadEmailData {
  /** Recipient; defaults to the business inbox. */
  to?: string;
}

/** SMTP is considered configured once a password is provided. */
export function isMailConfigured(): boolean {
  return Boolean(process.env.SMTP_PASSWORD);
}

/** Strips CR/LF so user input can never inject extra mail headers. */
function headerSafe(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function transport() {
  const port = parseInt(process.env.SMTP_PORT || "465", 10);
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.hostinger.com",
    port,
    secure: port === 465, // true for 465, false for 587
    auth: { user: process.env.SMTP_USERNAME || siteConfig.email, pass: process.env.SMTP_PASSWORD || "" },
  });
}

function sender() {
  const fromName = process.env.MAIL_FROM_NAME || "Johnry Fibra | HeyJohnry";
  const fromEmail = process.env.MAIL_FROM || siteConfig.email;
  return { address: fromEmail, from: `"${headerSafe(fromName)}" <${fromEmail}>` };
}

/** New-lead notification to the business inbox; replies go to the visitor. */
export async function sendInquiryEmail(data: InquiryEmailPayload) {
  const email = buildLeadNotification(data);
  return transport().sendMail({
    from: sender().from,
    to: data.to || siteConfig.email,
    replyTo: headerSafe(data.email),
    subject: headerSafe(email.subject).slice(0, 200),
    text: email.text,
    html: email.html,
  });
}

/** "Thanks, I got your project details" email to the visitor. */
export async function sendVisitorConfirmation(data: LeadEmailData) {
  const email = buildVisitorConfirmation(data);
  const { from, address } = sender();
  return transport().sendMail({
    from,
    to: headerSafe(data.email),
    replyTo: address,
    subject: headerSafe(email.subject).slice(0, 200),
    text: email.text,
    html: email.html,
  });
}

export const sendContactNotification = sendInquiryEmail;

export interface AuditReportEmail {
  to: string;
  subject: string;
  text: string;
  html: string;
  pdf: Buffer;
  filename: string;
}

/** The website audit report, with its PDF attached, to the address the visitor typed. */
export async function sendAuditReportEmail(email: AuditReportEmail) {
  const { from, address } = sender();
  return transport().sendMail({
    from,
    to: headerSafe(email.to),
    replyTo: address,
    subject: headerSafe(email.subject).slice(0, 200),
    text: email.text,
    html: email.html,
    attachments: [{ filename: headerSafe(email.filename), content: email.pdf, contentType: "application/pdf" }],
  });
}
