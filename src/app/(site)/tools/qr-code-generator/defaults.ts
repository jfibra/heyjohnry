/** What the tool shows on first load (the server renders the same code, so the preview is there before any JavaScript). */
import { CONTACT } from "@/config/social";
import { EMPTY_FIELDS, buildPayload, type ContentFields, type ContentType } from "@/lib/qr/content";
import type { LinkMode } from "./ContentPanel";

const PHONE = CONTACT.phoneHref.replace(/^tel:/, "");

export const INITIAL_TYPE: ContentType = "url";
export const INITIAL_MODE: LinkMode = "tracked";

export const INITIAL_FIELDS: ContentFields = {
  ...EMPTY_FIELDS,
  url: "https://heyjohnry.com",
  text: "Hello from HeyJohnry Developer Studio!",
  contactName: "Johnry Fibra",
  contactOrg: "HeyJohnry",
  contactPhone: PHONE,
  contactEmail: CONTACT.email,
  contactUrl: "https://heyjohnry.com",
  emailTo: CONTACT.email,
  emailSubject: "Project Inquiry",
  emailBody: "Hey Johnry, I'd like to discuss a new web project.",
  phone: PHONE,
};

const initial = buildPayload(INITIAL_TYPE, INITIAL_FIELDS);
/** The text in the first preview: the default link, until a tracked link is made. */
export const INITIAL_TEXT = initial.ok ? initial.text : "https://heyjohnry.com/";
