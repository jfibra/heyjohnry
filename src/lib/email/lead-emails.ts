/**
 * Contact-form emails: the lead notification sent to Johnry and the
 * confirmation sent to the visitor. Table-based HTML with inline styles so
 * they render in Hostinger webmail, Gmail, Outlook and iOS Mail, plus a
 * plain-text part. Every user-supplied value is escaped.
 */
import { siteConfig } from "@/data/siteConfig";
import { bookingUrl } from "@/lib/booking";

export type LeadSource = "contact_page" | "quick_chat" | "homepage";

export interface LeadEmailData {
  name: string;
  email: string;
  phone?: string;
  company?: string;
  projectType?: string;
  budget?: string;
  timeline?: string;
  message: string;
  referenceUrl?: string;
  source?: LeadSource;
  /** Path the form was submitted from, e.g. "/contact". */
  page?: string;
  submittedAt?: Date;
  visitorId?: string;
  sessionId?: string;
  /** Link to the lead in HeyJohnry Studio. */
  studioUrl?: string;
}

export interface RenderedEmail {
  subject: string;
  preheader: string;
  html: string;
  text: string;
}

export const NOT_SPECIFIED = "Not specified";

const SOURCE_LABEL: Record<LeadSource, string> = {
  contact_page: "Contact Page",
  quick_chat: "Quick Chat",
  homepage: "Homepage Form",
};

// Brand tokens (site palette) + one neutral border for dark cards.
const C = {
  black: "#0d0d0d",
  card: "#141414",
  raised: "#191919",
  red: "#e40a2d",
  gray: "#878c8f",
  light: "#b4b8bb",
  white: "#ffffff",
  border: "#2e2e2e",
};
const FONT = "Helvetica, Arial, sans-serif";
const DISPLAY = "Oswald, 'Arial Narrow', Arial, sans-serif";

// Case studies linked from the visitor confirmation.
const CASE_STUDIES = [
  { title: "OC Hospital Beds", blurb: "Medical equipment and hospital bed rental platform", slug: "oc-hospital-beds" },
  { title: "Chiloquin Lawn Care", blurb: "Local service business site for fire abatement and lawn care", slug: "chiloquin-lawn-care" },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
export function escapeHtml(value: string | undefined | null): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
const esc = escapeHtml;

/** Escaped text with line breaks kept. */
const multiline = (value: string) => esc(value).replace(/\r\n?|\n/g, "<br>");

const orNotSpecified = (value: string | undefined) => value?.trim() || NOT_SPECIFIED;

/** First name for greetings ("Alex Morgan" → "Alex"). */
export function firstName(name: string): string {
  const first = name.trim().split(/\s+/)[0] ?? "";
  return first.length > 1 ? first : name.trim() || "there";
}

/** "$2,000 - $5,000" → "$2k–5k", "$10,000+" → "$10k+". */
export function shortBudget(budget: string): string {
  return budget
    .replace(/\$\s?(\d{1,3}),000/g, (_, n: string) => `$${n}k`)
    .replace(/\s*-\s*\$/g, "–");
}

/** "1 - 2 Months" → "1–2 months". */
export function shortTimeline(timeline: string): string {
  return timeline.replace(/\s*-\s*/g, "–").replace(/\bMonths?\b/g, (m) => m.toLowerCase());
}

/** Budgets of $5,000 and up are flagged as high-value leads. */
export function isHighValueBudget(budget: string | undefined): boolean {
  if (!budget || /^\s*under\b/i.test(budget)) return false;
  const match = /\$\s?([\d,.]+)\s*(k)?/i.exec(budget);
  if (!match) return false;
  const amount = parseFloat(match[1]!.replace(/,/g, "")) * (match[2] ? 1000 : 1);
  return amount >= 5000;
}

/**
 * International phone details. Philippine local numbers (09xx…) become
 * +63…; numbers typed with a country code keep it. Without a known country
 * code there is no WhatsApp link, since wa.me needs one.
 */
export function phoneLinks(raw: string | undefined): { display: string; tel: string; whatsapp?: string } | null {
  const display = raw?.trim();
  if (!display) return null;
  let digits = display.replace(/[^\d+]/g, "");
  if (digits.startsWith("00")) digits = `+${digits.slice(2)}`;
  let intl: string | null = null;
  if (digits.startsWith("+")) intl = `+${digits.slice(1).replace(/\D/g, "")}`;
  else if (/^0\d{10}$/.test(digits)) intl = `+63${digits.slice(1)}`;
  else if (/^63\d{10}$/.test(digits)) intl = `+${digits}`;
  else if (/^1\d{10}$/.test(digits)) intl = `+${digits}`;
  const bare = (intl ?? digits).replace(/\D/g, "");
  if (bare.length < 7) return { display, tel: digits || display };
  return intl
    ? { display, tel: intl, whatsapp: `https://wa.me/${bare}` }
    : { display, tel: bare };
}

export function manilaTime(date: Date): string {
  return `${new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Manila",
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date)} (Manila)`;
}

function safeHttpUrl(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function pageUrl(page: string | undefined): string | null {
  if (!page || !page.startsWith("/") || page.startsWith("//")) return null;
  return `${siteConfig.url}${page}`;
}

// ---------------------------------------------------------------------------
// Building blocks
// ---------------------------------------------------------------------------
function preheaderBlock(text: string): string {
  // Hidden preview text, padded so clients don't pull body copy into it.
  return `<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:${C.black};opacity:0;">${esc(
    text
  )}${"&#847;&zwnj;&nbsp;".repeat(60)}</div>`;
}

function shell(title: string, preheader: string, inner: string): string {
  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="dark light">
<meta name="supported-color-schemes" content="dark light">
<title>${esc(title)}</title>
<style>
  body { margin: 0; padding: 0; -webkit-text-size-adjust: 100%; }
  a { color: ${C.red}; }
  @media (max-width: 620px) {
    .container { width: 100% !important; }
    .px { padding-left: 20px !important; padding-right: 20px !important; }
    .col { display: block !important; width: 100% !important; box-sizing: border-box; }
    .col-gap { display: block !important; width: 100% !important; height: 10px !important; }
    .stack-right { text-align: left !important; padding-top: 12px !important; }
    .btn-cell { display: block !important; width: 100% !important; padding: 0 0 10px 0 !important; }
    .btn-cell a { display: block !important; text-align: center !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background-color:${C.black};">
${preheaderBlock(preheader)}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.black}" style="background-color:${C.black};">
  <tr>
    <td align="center" style="padding:24px 12px;">
      <table role="presentation" class="container" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;">
${inner}
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
}

function header(tag?: string): string {
  const logo = `<img src="${siteConfig.url}/email/heyjohnry-logo.png" width="160" height="35" alt="HeyJohnry" style="display:block;width:160px;height:auto;border:0;outline:none;text-decoration:none;">`;
  const tagCell = tag
    ? `<td class="col stack-right" align="right" valign="middle" style="font-family:${DISPLAY};font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${C.white};">
            <span style="display:inline-block;border:1px solid ${C.red};border-radius:999px;padding:5px 12px;color:${C.white};">${esc(tag)}</span>
          </td>`
    : "";
  return `        <tr>
          <td bgcolor="${C.card}" class="px" style="background-color:${C.card};border-top:4px solid ${C.red};border-radius:14px 14px 0 0;padding:22px 28px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td class="col" valign="middle">${logo}</td>
                ${tagCell}
              </tr>
            </table>
          </td>
        </tr>`;
}

function section(inner: string, opts: { padTop?: number; padBottom?: number } = {}): string {
  return `        <tr>
          <td bgcolor="${C.card}" class="px" style="background-color:${C.card};padding:${opts.padTop ?? 0}px 28px ${opts.padBottom ?? 24}px 28px;">
${inner}
          </td>
        </tr>`;
}

function footerBar(inner: string): string {
  return `        <tr>
          <td bgcolor="${C.raised}" class="px" style="background-color:${C.raised};border-top:1px solid ${C.border};border-radius:0 0 14px 14px;padding:18px 28px;font-family:${FONT};font-size:12px;line-height:18px;color:${C.gray};">
${inner}
          </td>
        </tr>`;
}

function eyebrow(text: string): string {
  return `<div style="font-family:${DISPLAY};font-size:12px;letter-spacing:3px;text-transform:uppercase;color:${C.red};font-weight:bold;">${esc(text)}</div>`;
}

function chips(items: { label: string; value: string }[]): string {
  const cells = items
    .map(
      (item) => `<td class="col" width="33%" valign="top" bgcolor="${C.raised}" style="background-color:${C.raised};border:1px solid ${C.border};border-radius:10px;padding:12px 14px;">
                  <div style="font-family:${FONT};font-size:10px;letter-spacing:1.5px;text-transform:uppercase;color:${C.gray};">${esc(item.label)}</div>
                  <div style="font-family:${FONT};font-size:15px;line-height:20px;font-weight:bold;color:${
                    item.value === NOT_SPECIFIED ? C.light : C.white
                  };padding-top:4px;">${esc(item.value)}</div>
                </td>`
    )
    .join(`\n                <td class="col-gap" width="10" style="width:10px;font-size:0;line-height:0;">&nbsp;</td>\n                `);
  return `            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                ${cells}
              </tr>
            </table>`;
}

function messageBlock(message: string): string {
  return `            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td bgcolor="${C.raised}" style="background-color:${C.raised};border-left:4px solid ${C.red};border-radius:0 10px 10px 0;padding:16px 18px;font-family:${FONT};font-size:15px;line-height:23px;color:${C.white};word-break:break-word;">${multiline(
                  message
                )}</td>
              </tr>
            </table>`;
}

function detailsTable(rows: { label: string; html: string }[]): string {
  return `            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">
${rows
  .map(
    (row) => `              <tr>
                <td width="130" valign="top" style="width:130px;padding:9px 12px 9px 0;border-bottom:1px solid ${C.border};font-family:${FONT};font-size:11px;letter-spacing:1px;text-transform:uppercase;color:${C.gray};">${esc(
                  row.label
                )}</td>
                <td valign="top" style="padding:9px 0;border-bottom:1px solid ${C.border};font-family:${FONT};font-size:14px;line-height:20px;color:${C.white};word-break:break-word;">${row.html}</td>
              </tr>`
  )
  .join("\n")}
            </table>`;
}

function link(href: string, label: string): string {
  return `<a href="${esc(href)}" style="color:${C.white};text-decoration:underline;">${esc(label)}</a>`;
}

function buttons(items: { label: string; href: string; primary?: boolean }[]): string {
  const cells = items
    .map(
      (b) => `<td class="btn-cell" style="padding:0 10px 0 0;">
                  <a href="${esc(b.href)}" style="display:inline-block;font-family:${DISPLAY};font-size:13px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase;text-decoration:none;border-radius:999px;padding:12px 20px;${
                    b.primary
                      ? `background-color:${C.red};color:${C.white};border:1px solid ${C.red};`
                      : `background-color:${C.raised};color:${C.white};border:1px solid ${C.border};`
                  }">${esc(b.label)}</a>
                </td>`
    )
    .join("\n                ");
  return `            <table role="presentation" cellpadding="0" cellspacing="0" border="0">
              <tr>
                ${cells}
              </tr>
            </table>`;
}

// ---------------------------------------------------------------------------
// Lead notification (to Johnry)
// ---------------------------------------------------------------------------
/** A form value that was actually filled in ("Not specified" counts as empty). */
function given(value: string | undefined | null): string | undefined {
  const v = value?.trim();
  return v && v !== NOT_SPECIFIED ? v : undefined;
}

/**
 * Notification subject built only from the parts that have values:
 *   New lead: {name} — {projectType} ({budget})
 *   New lead: {name} — {projectType}
 *   New lead: {name} ({budget})
 *   New lead: {name}
 * Quick Message leads: "New quick message: {name}".
 */
export function leadSubject(data: Pick<LeadEmailData, "name" | "projectType" | "budget" | "source">): string {
  const name = data.name.trim();
  if (data.source === "quick_chat") return `New quick message: ${name}`;
  const type = given(data.projectType);
  const budget = given(data.budget);
  return `New lead: ${name}${type ? ` — ${type}` : ""}${budget ? ` (${budget})` : ""}`;
}

export function buildLeadNotification(data: LeadEmailData): RenderedEmail {
  const projectType = orNotSpecified(data.projectType);
  const budget = orNotSpecified(data.budget);
  const timeline = orNotSpecified(data.timeline);
  const highValue = isHighValueBudget(data.budget);
  const sourceLabel = SOURCE_LABEL[data.source ?? "contact_page"];
  const submittedAt = data.submittedAt ?? new Date();
  const phone = phoneLinks(data.phone);
  const reference = safeHttpUrl(data.referenceUrl);
  const fromPage = pageUrl(data.page);
  const replyHref = `mailto:${data.email}?subject=${encodeURIComponent("Re: your project inquiry")}`;

  const summary = [
    data.projectType?.trim(),
    data.budget?.trim() ? shortBudget(data.budget.trim()) : undefined,
    data.timeline?.trim() ? shortTimeline(data.timeline.trim()) : undefined,
  ].filter(Boolean);
  const preheader = `${summary.length ? summary.join(" · ") : "New inquiry"} — from ${data.name}`;
  const subject = leadSubject(data);

  const detailRows = [
    { label: "Name", html: esc(data.name) },
    { label: "Email", html: link(`mailto:${data.email}`, data.email) },
    ...(phone ? [{ label: "Phone", html: link(`tel:${phone.tel}`, phone.tel.startsWith("+") ? phone.tel : phone.display) }] : []),
    ...(data.company?.trim() ? [{ label: "Company", html: esc(data.company) }] : []),
    ...(reference ? [{ label: "Reference", html: link(reference, reference) }] : []),
  ];

  const actionButtons = [
    { label: "Reply by Email", href: replyHref, primary: true },
    ...(phone?.whatsapp ? [{ label: "WhatsApp", href: phone.whatsapp }] : []),
    ...(data.studioUrl ? [{ label: "Open lead in Studio", href: data.studioUrl }] : []),
  ];

  const meta = [
    `Submitted ${esc(manilaTime(submittedAt))}`,
    fromPage ? `From ${link(fromPage, fromPage)}` : null,
    data.visitorId || data.sessionId
      ? `<span style="color:${C.gray};font-size:11px;">visitor ${esc(data.visitorId ?? "—")} · session ${esc(data.sessionId ?? "—")}</span>`
      : null,
  ].filter(Boolean);

  const inner = [
    header(sourceLabel),
    section(
      `            ${eyebrow("New lead")}
            <h1 style="margin:8px 0 4px 0;font-family:${DISPLAY};font-size:28px;line-height:34px;text-transform:uppercase;color:${C.white};font-weight:bold;">${esc(
              data.name
            )}</h1>
            <div style="font-family:${FONT};font-size:14px;line-height:20px;color:${C.light};">${
              data.company?.trim() ? `${esc(data.company)} · ` : ""
            }${link(`mailto:${data.email}`, data.email)}</div>${
              highValue
                ? `
            <div style="padding-top:14px;"><span style="display:inline-block;background-color:${C.red};color:${C.white};font-family:${DISPLAY};font-size:12px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;border-radius:6px;padding:6px 12px;">&#9733; High-value lead</span></div>`
                : ""
            }`,
      { padTop: 26, padBottom: 20 }
    ),
    section(
      chips([
        { label: "Project type", value: projectType },
        { label: "Budget", value: budget },
        { label: "Timeline", value: timeline },
      ]),
      { padBottom: 22 }
    ),
    section(`            ${eyebrow("Message")}
            <div style="height:10px;line-height:10px;font-size:0;">&nbsp;</div>
${messageBlock(data.message)}`),
    section(`            ${eyebrow("Contact details")}
            <div style="height:6px;line-height:6px;font-size:0;">&nbsp;</div>
${detailsTable(detailRows)}`),
    section(buttons(actionButtons), { padBottom: 28 }),
    footerBar(meta.join("<br>")),
  ].join("\n");

  const text = [
    `NEW LEAD${highValue ? " — HIGH-VALUE" : ""} (${sourceLabel})`,
    "",
    `Name:         ${data.name}`,
    `Email:        ${data.email}`,
    ...(phone ? [`Phone:        ${phone.tel}`] : []),
    ...(data.company?.trim() ? [`Company:      ${data.company.trim()}`] : []),
    ...(reference ? [`Reference:    ${reference}`] : []),
    "",
    `Project type: ${projectType}`,
    `Budget:       ${budget}`,
    `Timeline:     ${timeline}`,
    "",
    "Message:",
    data.message,
    "",
    `Reply: ${replyHref}`,
    ...(phone?.whatsapp ? [`WhatsApp: ${phone.whatsapp}`] : []),
    ...(data.studioUrl ? [`Studio: ${data.studioUrl}`] : []),
    "",
    `Submitted ${manilaTime(submittedAt)}`,
    ...(fromPage ? [`From ${fromPage}`] : []),
    ...(data.visitorId || data.sessionId ? [`visitor ${data.visitorId ?? "-"} · session ${data.sessionId ?? "-"}`] : []),
  ].join("\n");

  return { subject, preheader, html: shell(subject, preheader, inner), text };
}

// ---------------------------------------------------------------------------
// Visitor confirmation
// ---------------------------------------------------------------------------
export function buildVisitorConfirmation(data: LeadEmailData): RenderedEmail {
  const name = firstName(data.name);
  const subject = `Thanks ${name}, I got your project details`;
  const preheader = "I'll reply within 2–4 hours on business days. Here's a copy of what you sent.";
  const booking = bookingUrl();
  const projects = CASE_STUDIES.map((c) => ({ ...c, url: `${siteConfig.url}/projects/${c.slug}` }));
  const p = (html: string) =>
    `<p style="margin:0 0 14px 0;font-family:${FONT};font-size:15px;line-height:24px;color:${C.light};">${html}</p>`;

  const steps = [
    "I read your message and reply within <strong style=\"color:#ffffff;\">2–4 hours on business days</strong> (Philippine time) with questions or next steps.",
    "If it looks like a fit, we book a short discovery call to talk through goals, scope and timing.",
  ];

  const inner = [
    header(),
    section(
      `            ${eyebrow("Message received")}
            <h1 style="margin:8px 0 16px 0;font-family:${DISPLAY};font-size:28px;line-height:34px;text-transform:uppercase;color:${C.white};font-weight:bold;">Thanks, ${esc(
              name
            )}!</h1>
            ${p("I got your project details and I'm on it. Here's a copy of what you sent, so you have it for reference.")}`,
      { padTop: 26, padBottom: 10 }
    ),
    section(
      chips([
        { label: "Project type", value: orNotSpecified(data.projectType === "Quick Chat Inquiry" ? undefined : data.projectType) },
        { label: "Budget", value: orNotSpecified(data.budget) },
        { label: "Timeline", value: orNotSpecified(data.timeline) },
      ]),
      { padBottom: 16 }
    ),
    section(messageBlock(data.message)),
    section(
      `            ${eyebrow("What happens next")}
            <div style="height:10px;line-height:10px;font-size:0;">&nbsp;</div>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
${steps
  .map(
    (step, i) => `              <tr>
                <td width="34" valign="top" style="width:34px;padding:0 0 12px 0;">
                  <div style="width:24px;height:24px;line-height:24px;border-radius:12px;background-color:${C.red};color:${C.white};text-align:center;font-family:${DISPLAY};font-size:13px;font-weight:bold;">${i + 1}</div>
                </td>
                <td valign="top" style="padding:2px 0 12px 0;font-family:${FONT};font-size:15px;line-height:22px;color:${C.light};">${step}</td>
              </tr>`
  )
  .join("\n")}
            </table>
            ${
              booking
                ? `<div style="padding-top:6px;">${buttons([{ label: "Book a 15-min call", href: booking, primary: true }])}</div>`
                : p("Prefer to talk sooner? Just reply to this email with a couple of times that suit you.")
            }`
    ),
    section(
      `            ${eyebrow("While you wait")}
            <div style="height:10px;line-height:10px;font-size:0;">&nbsp;</div>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
${projects
  .map(
    (c, i) => `${i ? `                <td class="col-gap" width="10" style="width:10px;font-size:0;line-height:0;">&nbsp;</td>\n` : ""}                <td class="col" width="50%" valign="top" bgcolor="${C.raised}" style="background-color:${C.raised};border:1px solid ${C.border};border-radius:10px;padding:14px 16px;">
                  <div style="font-family:${FONT};font-size:10px;letter-spacing:1.5px;text-transform:uppercase;color:${C.red};">Case study</div>
                  <a href="${esc(c.url)}" style="display:block;padding-top:4px;font-family:${DISPLAY};font-size:17px;line-height:22px;font-weight:bold;text-transform:uppercase;color:${C.white};text-decoration:none;">${esc(
                    c.title
                  )} &rarr;</a>
                  <div style="padding-top:4px;font-family:${FONT};font-size:13px;line-height:19px;color:${C.gray};">${esc(c.blurb)}</div>
                </td>`
  )
  .join("\n")}
              </tr>
            </table>`,
      { padBottom: 28 }
    ),
    section(
      `            <div style="font-family:${FONT};font-size:15px;line-height:22px;color:${C.light};">Talk soon,<br><strong style="color:${C.white};">${esc(
        siteConfig.author
      )}</strong><br>Full-stack web developer · ${esc(siteConfig.location)}<br>${link(siteConfig.url, "heyjohnry.com")} · ${link(
        `mailto:${siteConfig.email}`,
        siteConfig.email
      )}</div>`,
      { padBottom: 26 }
    ),
    footerBar(
      `You're receiving this because you sent a message through ${link(siteConfig.url, "heyjohnry.com")}. If that wasn't you, you can ignore this email.`
    ),
  ].join("\n");

  const text = [
    `Hi ${name},`,
    "",
    "Thanks for reaching out. I got your project details and I'm on it.",
    "",
    "WHAT YOU SENT",
    `Project type: ${orNotSpecified(data.projectType === "Quick Chat Inquiry" ? undefined : data.projectType)}`,
    `Budget:       ${orNotSpecified(data.budget)}`,
    `Timeline:     ${orNotSpecified(data.timeline)}`,
    "",
    data.message,
    "",
    "WHAT HAPPENS NEXT",
    "1. I reply within 2–4 hours on business days (Philippine time) with questions or next steps.",
    "2. If it looks like a fit, we book a short discovery call to talk through goals, scope and timing.",
    booking ? `Book a 15-min call: ${booking}` : "Prefer to talk sooner? Reply with a couple of times that suit you.",
    "",
    "WHILE YOU WAIT",
    ...projects.map((c) => `- ${c.title}: ${c.url}`),
    "",
    "Talk soon,",
    siteConfig.author,
    `Full-stack web developer · ${siteConfig.location}`,
    `${siteConfig.url} · ${siteConfig.email}`,
  ].join("\n");

  return { subject, preheader, html: shell(subject, preheader, inner), text };
}
