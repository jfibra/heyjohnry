/**
 * What goes inside a QR code: the 15 content types, their formats (Wi-Fi,
 * vCard, MeCard, calendar event…), download file names and the bulk CSV
 * reader. Pure, so it's unit-tested in Node.
 */

export const CONTENT_TYPES = [
  { id: "url", label: "URL" },
  { id: "text", label: "Text" },
  { id: "wifi", label: "Wi-Fi" },
  { id: "vcard", label: "vCard" },
  { id: "mecard", label: "MeCard" },
  { id: "email", label: "Email" },
  { id: "phone", label: "Phone" },
  { id: "sms", label: "SMS" },
  { id: "whatsapp", label: "WhatsApp" },
  { id: "location", label: "Location" },
  { id: "event", label: "Event" },
  { id: "app", label: "App" },
  { id: "social", label: "Social" },
  { id: "file", label: "PDF / file" },
  { id: "payment", label: "Payment" },
] as const;
export type ContentType = (typeof CONTENT_TYPES)[number]["id"];

export const WIFI_SECURITY = [
  { id: "WPA", label: "WPA/WPA2 (most networks)" },
  { id: "SAE", label: "WPA3 only" },
  { id: "WEP", label: "WEP (old routers)" },
  { id: "nopass", label: "No password" },
] as const;
export type WifiSecurity = (typeof WIFI_SECURITY)[number]["id"];

export const SOCIAL_PLATFORMS = [
  { id: "instagram", label: "Instagram", base: "https://www.instagram.com/" },
  { id: "facebook", label: "Facebook", base: "https://www.facebook.com/" },
  { id: "tiktok", label: "TikTok", base: "https://www.tiktok.com/@" },
  { id: "youtube", label: "YouTube", base: "https://www.youtube.com/@" },
  { id: "linkedin", label: "LinkedIn", base: "https://www.linkedin.com/in/" },
  { id: "x", label: "X (Twitter)", base: "https://x.com/" },
] as const;
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number]["id"];

/** Every field of every content type. Switching types keeps what was typed. */
export interface ContentFields {
  url: string;
  text: string;
  wifiSsid: string;
  wifiPassword: string;
  wifiSecurity: WifiSecurity;
  wifiHidden: boolean;
  contactName: string;
  contactOrg: string;
  contactTitle: string;
  contactPhone: string;
  contactEmail: string;
  contactUrl: string;
  contactAddress: string;
  contactPhoto: string;
  emailTo: string;
  emailSubject: string;
  emailBody: string;
  phone: string;
  smsNumber: string;
  smsMessage: string;
  waNumber: string;
  waMessage: string;
  locationMode: "place" | "coords";
  locationQuery: string;
  locationLat: string;
  locationLng: string;
  eventTitle: string;
  eventStart: string;
  eventEnd: string;
  eventLocation: string;
  eventNotes: string;
  appUrl: string;
  socialPlatform: SocialPlatform;
  socialHandle: string;
  fileUrl: string;
  payProvider: "paypal" | "link";
  payUser: string;
  payAmount: string;
  payCurrency: string;
  payUrl: string;
}

export const EMPTY_FIELDS: ContentFields = {
  url: "",
  text: "",
  wifiSsid: "",
  wifiPassword: "",
  wifiSecurity: "WPA",
  wifiHidden: false,
  contactName: "",
  contactOrg: "",
  contactTitle: "",
  contactPhone: "",
  contactEmail: "",
  contactUrl: "",
  contactAddress: "",
  contactPhoto: "",
  emailTo: "",
  emailSubject: "",
  emailBody: "",
  phone: "",
  smsNumber: "",
  smsMessage: "",
  waNumber: "",
  waMessage: "",
  locationMode: "place",
  locationQuery: "",
  locationLat: "",
  locationLng: "",
  eventTitle: "",
  eventStart: "",
  eventEnd: "",
  eventLocation: "",
  eventNotes: "",
  appUrl: "",
  socialPlatform: "instagram",
  socialHandle: "",
  fileUrl: "",
  payProvider: "paypal",
  payUser: "",
  payAmount: "",
  payCurrency: "USD",
  payUrl: "",
};

export type Payload = { ok: true; text: string; /** An http(s) link, so it can be tracked. */ link: boolean } | { ok: false; error: string };

const fail = (error: string): Payload => ({ ok: false, error });
const linkPayload = (text: string): Payload => ({ ok: true, text, link: true });
const plain = (text: string): Payload => ({ ok: true, text, link: false });

/** "example.com/x" → "https://example.com/x"; only http(s) addresses with a real host name. */
export function normalizeUrl(input: string): { ok: true; url: string } | { ok: false; error: string } {
  const raw = input.trim();
  if (!raw) return { ok: false, error: "Enter a link." };
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return { ok: false, error: "That doesn't look like a web address. Try something like example.com/page." };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return { ok: false, error: "Use a web address that starts with https:// or http://." };
  if (!url.hostname.includes(".") || url.hostname.endsWith(".")) return { ok: false, error: "Enter a full web address, like example.com/page." };
  return { ok: true, url: url.href };
}

const fromUrl = (input: string): Payload => {
  const r = normalizeUrl(input);
  return r.ok ? linkPayload(r.url) : fail(r.error);
};

/** Wi-Fi and MeCard: backslash before \ ; , : and ". */
const escapeMe = (s: string) => s.replace(/([\\;,:"])/g, "\\$1");
/** vCard and iCalendar text values. */
const escapeCard = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const digitsPlus = (s: string) => s.trim().replace(/[^\d+]/g, "").replace(/(?!^)\+/g, "");

function splitName(full: string): { first: string; last: string } {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return { first: parts[0] ?? "", last: "" };
  return { first: parts.slice(0, -1).join(" "), last: parts[parts.length - 1] };
}

/** "2026-12-31T19:00" (a datetime-local value) → "20261231T190000", in the phone's own time zone. */
export function icsLocalTime(value: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value.trim());
  if (!m) return null;
  return `${m[1]}${m[2]}${m[3]}T${m[4]}${m[5]}${m[6] ?? "00"}`;
}

export function buildPayload(type: ContentType, f: ContentFields): Payload {
  switch (type) {
    case "url":
      return fromUrl(f.url);
    case "text":
      return f.text.trim() ? plain(f.text) : fail("Enter the text to show.");
    case "wifi": {
      if (!f.wifiSsid.trim()) return fail("Enter the network name (SSID).");
      if (f.wifiSecurity !== "nopass" && !f.wifiPassword) return fail("Enter the Wi-Fi password, or choose No password.");
      const pass = f.wifiSecurity === "nopass" ? "" : `P:${escapeMe(f.wifiPassword)};`;
      return plain(`WIFI:T:${f.wifiSecurity};S:${escapeMe(f.wifiSsid)};${pass}${f.wifiHidden ? "H:true;" : ""};`);
    }
    case "vcard": {
      if (!f.contactName.trim()) return fail("Enter a name for the contact.");
      const { first, last } = splitName(f.contactName);
      const lines = ["BEGIN:VCARD", "VERSION:3.0", `N:${escapeCard(last)};${escapeCard(first)};;;`, `FN:${escapeCard(f.contactName.trim())}`];
      if (f.contactOrg.trim()) lines.push(`ORG:${escapeCard(f.contactOrg.trim())}`);
      if (f.contactTitle.trim()) lines.push(`TITLE:${escapeCard(f.contactTitle.trim())}`);
      if (f.contactPhone.trim()) lines.push(`TEL;TYPE=CELL:${digitsPlus(f.contactPhone)}`);
      if (f.contactEmail.trim()) lines.push(`EMAIL:${escapeCard(f.contactEmail.trim())}`);
      if (f.contactUrl.trim()) {
        const u = normalizeUrl(f.contactUrl);
        if (!u.ok) return fail(`Website: ${u.error}`);
        lines.push(`URL:${u.url}`);
      }
      if (f.contactAddress.trim()) lines.push(`ADR;TYPE=WORK:;;${escapeCard(f.contactAddress.trim())};;;;`);
      if (f.contactPhoto.trim()) {
        const u = normalizeUrl(f.contactPhoto);
        if (!u.ok) return fail(`Photo: ${u.error}`);
        lines.push(`PHOTO;VALUE=URI:${u.url}`);
      }
      lines.push("END:VCARD");
      return plain(lines.join("\n"));
    }
    case "mecard": {
      if (!f.contactName.trim()) return fail("Enter a name for the contact.");
      const { first, last } = splitName(f.contactName);
      // The comma between last and first name is MeCard's own separator.
      let s = `MECARD:N:${last ? `${escapeMe(last)},${escapeMe(first)}` : escapeMe(first)};`;
      if (f.contactPhone.trim()) s += `TEL:${digitsPlus(f.contactPhone)};`;
      if (f.contactEmail.trim()) s += `EMAIL:${escapeMe(f.contactEmail.trim())};`;
      if (f.contactUrl.trim()) {
        const u = normalizeUrl(f.contactUrl);
        if (!u.ok) return fail(`Website: ${u.error}`);
        s += `URL:${escapeMe(u.url)};`;
      }
      if (f.contactAddress.trim()) s += `ADR:${escapeMe(f.contactAddress.trim())};`;
      if (f.contactOrg.trim()) s += `NOTE:${escapeMe([f.contactTitle.trim(), f.contactOrg.trim()].filter(Boolean).join(", "))};`;
      return plain(`${s};`);
    }
    case "email": {
      const to = f.emailTo.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return fail("Enter the email address it should go to.");
      const params = [
        f.emailSubject.trim() && `subject=${encodeURIComponent(f.emailSubject.trim())}`,
        f.emailBody.trim() && `body=${encodeURIComponent(f.emailBody.trim())}`,
      ].filter(Boolean);
      return plain(`mailto:${to}${params.length ? `?${params.join("&")}` : ""}`);
    }
    case "phone": {
      const num = digitsPlus(f.phone);
      return num.replace("+", "").length >= 3 ? plain(`tel:${num}`) : fail("Enter a phone number.");
    }
    case "sms": {
      const num = digitsPlus(f.smsNumber);
      if (num.replace("+", "").length < 3) return fail("Enter the number the text goes to.");
      return plain(`SMSTO:${num}:${f.smsMessage}`);
    }
    case "whatsapp": {
      const num = f.waNumber.replace(/\D/g, "");
      if (num.length < 7) return fail("Enter the WhatsApp number with its country code, e.g. 63 917 123 4567.");
      return linkPayload(`https://wa.me/${num}${f.waMessage.trim() ? `?text=${encodeURIComponent(f.waMessage.trim())}` : ""}`);
    }
    case "location": {
      let query: string;
      if (f.locationMode === "coords") {
        const lat = Number(f.locationLat);
        const lng = Number(f.locationLng);
        if (!f.locationLat.trim() || !Number.isFinite(lat) || lat < -90 || lat > 90) return fail("Enter a latitude between -90 and 90.");
        if (!f.locationLng.trim() || !Number.isFinite(lng) || lng < -180 || lng > 180) return fail("Enter a longitude between -180 and 180.");
        query = `${lat},${lng}`;
      } else {
        query = f.locationQuery.trim();
        if (!query) return fail("Enter an address or place name.");
      }
      return linkPayload(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`);
    }
    case "event": {
      if (!f.eventTitle.trim()) return fail("Enter the event's name.");
      const start = icsLocalTime(f.eventStart);
      if (!start) return fail("Choose when the event starts.");
      let end = f.eventEnd.trim() ? icsLocalTime(f.eventEnd) : null;
      if (f.eventEnd.trim() && !end) return fail("Choose when the event ends.");
      if (!end) {
        const d = new Date(`${f.eventStart}:00Z`);
        d.setUTCHours(d.getUTCHours() + 1);
        end = icsLocalTime(d.toISOString().slice(0, 16));
      }
      if (end && end <= start) return fail("The event has to end after it starts.");
      const lines = ["BEGIN:VEVENT", `SUMMARY:${escapeCard(f.eventTitle.trim())}`, `DTSTART:${start}`, `DTEND:${end}`];
      if (f.eventLocation.trim()) lines.push(`LOCATION:${escapeCard(f.eventLocation.trim())}`);
      if (f.eventNotes.trim()) lines.push(`DESCRIPTION:${escapeCard(f.eventNotes.trim())}`);
      lines.push("END:VEVENT");
      return plain(lines.join("\n"));
    }
    case "app":
      return fromUrl(f.appUrl);
    case "file":
      return fromUrl(f.fileUrl);
    case "social": {
      const handle = f.socialHandle.trim();
      if (!handle) return fail("Enter the profile's username or link.");
      // A pasted profile link is used as it is; anything else is a username.
      if (/^https?:/i.test(handle) || handle.includes("/")) return fromUrl(handle);
      const user = handle.replace(/^@/, "");
      if (!/^[\w.-]{1,100}$/.test(user)) return fail("Usernames use letters, numbers, dots, dashes and underscores.");
      const platform = SOCIAL_PLATFORMS.find((p) => p.id === f.socialPlatform) ?? SOCIAL_PLATFORMS[0];
      return linkPayload(`${platform.base}${user}`);
    }
    case "payment": {
      if (f.payProvider === "link") return fromUrl(f.payUrl);
      const user = f.payUser.trim().replace(/^@/, "").replace(/^(https?:\/\/)?(www\.)?paypal\.me\//i, "");
      if (!/^[A-Za-z0-9]{1,40}$/.test(user)) return fail("Enter your PayPal.me name (letters and numbers only).");
      const amount = f.payAmount.trim();
      if (amount && !/^\d{1,7}(\.\d{1,2})?$/.test(amount)) return fail("Enter the amount as a number, like 250 or 99.50.");
      const currency = f.payCurrency.trim().toUpperCase();
      if (amount && !/^[A-Z]{3}$/.test(currency)) return fail("Enter a 3-letter currency code, like USD or PHP.");
      return linkPayload(`https://paypal.me/${user}${amount ? `/${amount}${currency}` : ""}`);
    }
  }
}

/** True for a heyjohnry.com short link, which already counts scans. */
export const isShortLink = (text: string) => /^https:\/\/(www\.)?heyjohnry\.com\/s\/[a-z0-9_-]+(\?|$)/i.test(text);

/** Adds src=qr to a short link, so its scans are counted apart from clicks. */
export function tagShortLink(shortUrl: string): string {
  const url = new URL(shortUrl);
  url.searchParams.set("src", "qr");
  return url.href;
}

/** Lower-case words joined by dashes, accents removed. */
export function slugify(s: string, max = 40): string {
  return s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, max)
    .replace(/-+$/g, "");
}

function urlName(href: string): string {
  try {
    const u = new URL(href);
    const host = u.hostname.replace(/^www\./, "");
    let pathname = u.pathname;
    try {
      pathname = decodeURIComponent(pathname);
    } catch {
      // keep it encoded
    }
    const path = slugify(pathname, 30);
    return slugify(`${host} ${path}`, 50);
  } catch {
    return "";
  }
}

/** Download names from the content, e.g. qr-heyjohnry-com, qr-wifi-studio-guest. */
export function fileBaseName(type: ContentType, f: ContentFields, payload: Payload): string {
  const name = (() => {
    switch (type) {
      case "url":
      case "app":
      case "file":
      case "social":
      case "payment":
      case "whatsapp":
        return payload.ok ? urlName(payload.text) : "";
      case "wifi":
        return `wifi-${slugify(f.wifiSsid, 30)}`;
      case "vcard":
      case "mecard":
        return `contact-${slugify(f.contactName, 30)}`;
      case "event":
        return `event-${slugify(f.eventTitle, 30)}`;
      case "location":
        return `location-${slugify(f.locationMode === "coords" ? "" : f.locationQuery, 30)}`;
      default:
        return type;
    }
  })();
  const clean = slugify(name, 60) || type;
  return `qr-${clean}`;
}

// ---------------------------------------------------------------- bulk CSV

export const BULK_MAX_ROWS = 500;

export interface BulkRow {
  line: number;
  name: string;
  url: string;
  /** File name without extension, unique within the batch. */
  file: string;
}

export interface BulkParse {
  rows: BulkRow[];
  errors: { line: number; message: string }[];
  /** Valid rows past the limit that were left out. */
  skipped: number;
}

/** RFC 4180 CSV: quoted fields, doubled quotes, commas and line breaks inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const s = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quoted) {
      if (ch === '"' && s[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"' && field === "") quoted = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && s[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += ch;
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/** Reads "name,url" rows (a header row and a url-only column are fine too). */
export function parseBulkCsv(text: string, max = BULK_MAX_ROWS): BulkParse {
  const table = parseCsv(text);
  const errors: BulkParse["errors"] = [];
  const rows: BulkRow[] = [];
  let skipped = 0;
  let nameCol = 0;
  let urlCol = 1;
  let start = 0;
  const header = (table[0] ?? []).map((c) => c.trim().toLowerCase());
  if (header.some((c) => c === "url" || c === "link")) {
    urlCol = header.findIndex((c) => c === "url" || c === "link");
    nameCol = header.findIndex((c) => c === "name" || c === "label" || c === "title");
    start = 1;
  } else if (table.every((r) => r.filter((c) => c.trim()).length <= 1)) {
    urlCol = 0;
    nameCol = -1;
  }
  const used = new Set<string>();
  for (let i = start; i < table.length; i++) {
    const cells = table[i];
    const line = i + 1;
    if (cells.every((c) => !c.trim())) continue;
    const rawUrl = (cells[urlCol] ?? "").trim();
    const u = normalizeUrl(rawUrl);
    if (!u.ok) {
      errors.push({ line, message: rawUrl ? u.error : "No link in this row." });
      continue;
    }
    if (rows.length >= max) {
      skipped++;
      continue;
    }
    const name = (nameCol >= 0 ? (cells[nameCol] ?? "").trim() : "") || urlName(u.url) || `code-${rows.length + 1}`;
    let file = `qr-${slugify(name, 50) || `code-${rows.length + 1}`}`;
    for (let k = 2; used.has(file); k++) file = `qr-${slugify(name, 46) || "code"}-${k}`;
    used.add(file);
    rows.push({ line, name, url: u.url, file });
  }
  return { rows, errors, skipped };
}
