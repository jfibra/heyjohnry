/**
 * Contact details for heyjohnry.com: the one place to change them. Every
 * page, the JSON-LD, llms.txt and the /whatsapp redirect read from here.
 *
 * The phone (calls and SMS) and WhatsApp are different numbers.
 *
 * Plain TypeScript with no path aliases: scripts/studio/generate-content-seed.mjs
 * loads siteConfig (and so this file) with plain Node.
 */

export const EMAIL = "build@heyjohnry.com";

/** Calls and SMS. */
export const PHONE = {
  display: "+63 934 869 1050",
  /** E.164, for tel: links. */
  e164: "+639348691050",
  /** schema.org `telephone`. */
  schema: "+63-934-869-1050",
} as const;

export const PHONE_HREF = `tel:${PHONE.e164}`;

/** WhatsApp chats (0919 310 3370 in the Philippines). */
export const WHATSAPP = {
  display: "+63 919 310 3370 (WhatsApp)",
  /** The number alone, where a label already says WhatsApp. */
  number: "+63 919 310 3370",
  /** International number without "+" or spaces, as wa.me wants it. */
  waId: "639193103370",
  /** This site's redirect to wa.me (also /wa); it counts the click. */
  path: "/whatsapp",
  /** Message the chat opens with unless the link sets ?text=. */
  defaultText: "Hi Johnry, I found you on heyjohnry.com",
} as const;

/** Longest custom message /whatsapp?text= passes on, in characters. */
export const WHATSAPP_TEXT_MAX = 500;

/** Kept for the many components that read contact details as one object. */
export const CONTACT = {
  email: EMAIL,
  phoneDisplay: PHONE.display,
  phoneHref: PHONE_HREF,
  phoneSchema: PHONE.schema,
  whatsappDisplay: WHATSAPP.display,
  whatsappNumber: WHATSAPP.number,
} as const;

/** A message from ?text=: line breaks kept, other control characters removed, trimmed, cut to 500 characters. */
export function cleanWhatsAppText(text: string | null | undefined): string {
  if (!text) return "";
  const cleaned = text
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, "")
    .trim();
  const chars = Array.from(cleaned);
  return chars.length > WHATSAPP_TEXT_MAX ? chars.slice(0, WHATSAPP_TEXT_MAX).join("").trimEnd() : cleaned;
}

/** wa.me link that opens a chat with the given message, or the default one. */
export function whatsappUrl(text?: string | null): string {
  const message = cleanWhatsAppText(text) || WHATSAPP.defaultText;
  return `https://wa.me/${WHATSAPP.waId}?text=${encodeURIComponent(message)}`;
}

/** The site's WhatsApp link for a page: /whatsapp?from=/contact. */
export function whatsappHref(from?: string | null): string {
  const page = sourcePage(from);
  // "/" needs no escaping in a query string; keeping it makes the links readable.
  return page === "direct" ? WHATSAPP.path : `${WHATSAPP.path}?from=${encodeURIComponent(page).replace(/%2F/g, "/")}`;
}

/**
 * The page a WhatsApp click came from: a site path such as "/contact"
 * (query and fragment dropped, at most 100 characters, the GA4 limit for an
 * event value), or "direct" when there is none or it isn't a site path.
 */
export function sourcePage(from: string | null | undefined): string {
  const raw = (from ?? "").trim().split(/[?#]/)[0];
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.length > 100) return "direct";
  return /^\/[A-Za-z0-9/_.~%-]*$/.test(raw) ? raw : "direct";
}
