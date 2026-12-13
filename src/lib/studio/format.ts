/** Display formatting helpers (server + client safe). */
import { DEFAULT_TZ } from "./date-range";

export function toNumber(value: number | string | null | undefined): number {
  if (value === null || value === undefined || value === "") return 0;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const plain = new Intl.NumberFormat("en-US");

export function formatNumber(value: number | string | null | undefined, opts?: { compact?: boolean }): string {
  const n = toNumber(value);
  if (opts?.compact && Math.abs(n) >= 10000) return compact.format(n);
  return plain.format(Math.round(n * 100) / 100);
}

export function formatPercent(ratio: number | null | undefined, digits = 1): string {
  if (ratio === null || ratio === undefined || !Number.isFinite(ratio)) return "—";
  return `${(ratio * 100).toFixed(digits).replace(/\.0+$/, "")}%`;
}

export function safeRatio(part: number, whole: number): number | null {
  return whole > 0 ? part / whole : null;
}

/** Percentage change between two periods; null when there is no baseline. */
export function percentChange(current: number, previous: number): number | null {
  if (!previous) return null;
  return (current - previous) / previous;
}

export function formatDuration(totalSeconds: number | null | undefined): string {
  const s = Math.max(0, Math.round(toNumber(totalSeconds)));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  if (m < 60) return rem ? `${m}m ${rem}s` : `${m}m`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

export function formatCurrency(amount: number | string | null | undefined, currency = "USD", opts?: { compact?: boolean }): string {
  const n = toNumber(amount);
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      notation: opts?.compact && Math.abs(n) >= 100000 ? "compact" : "standard",
      maximumFractionDigits: Number.isInteger(n) ? 0 : 2,
    }).format(n);
  } catch {
    return `${currency} ${plain.format(n)}`;
  }
}

export function formatDate(value: string | Date | null | undefined, tz = DEFAULT_TZ): string {
  if (!value) return "—";
  const d = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00Z`) : new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", { timeZone: tz, month: "short", day: "numeric", year: "numeric" }).format(d);
}

export function formatDateTime(value: string | Date | null | undefined, tz = DEFAULT_TZ): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(d);
}

export function formatTime(value: string | Date | null | undefined, tz = DEFAULT_TZ): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit", second: "2-digit" }).format(d);
}

export function timeAgo(value: string | Date | null | undefined, now = Date.now()): string {
  if (!value) return "—";
  const diff = Math.round((now - new Date(value).getTime()) / 1000);
  if (!Number.isFinite(diff)) return "—";
  const abs = Math.abs(diff);
  const suffix = diff >= 0 ? "ago" : "from now";
  if (abs < 45) return diff >= 0 ? "just now" : "in a moment";
  if (abs < 3600) return `${Math.round(abs / 60)}m ${suffix}`;
  if (abs < 86400) return `${Math.round(abs / 3600)}h ${suffix}`;
  if (abs < 86400 * 30) return `${Math.round(abs / 86400)}d ${suffix}`;
  return formatDate(new Date(value));
}

let regionNames: Intl.DisplayNames | null = null;
export function countryName(code: string | null | undefined): string {
  if (!code || code === "??" || code.length !== 2) return "Unknown";
  try {
    regionNames ??= new Intl.DisplayNames(["en"], { type: "region" });
    return regionNames.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

export function countryFlag(code: string | null | undefined): string {
  if (!code || code.length !== 2 || code === "??") return "🌐";
  return String.fromCodePoint(...code.toUpperCase().split("").map((c) => 127397 + c.charCodeAt(0)));
}

export function humanize(value: string | null | undefined): string {
  if (!value) return "—";
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export const CHANNEL_LABELS: Record<string, string> = {
  direct: "Direct",
  organic_search: "Organic search",
  social: "Social",
  referral: "Referral",
  campaign: "Campaign",
  email: "Email",
  internal: "Internal",
};

export const EVENT_LABELS: Record<string, string> = {
  contact_submit: "Contact form lead",
  hire_me_click: "Hire Me / CTA click",
  book_call: "Book a call click",
  email_click: "Email link click",
  phone_click: "Phone link click",
  whatsapp_click: "WhatsApp click",
  form_start: "Contact form started",
  outbound_click: "Outbound link click",
  social_click: "Social profile click",
  project_click: "Project opened from list",
  file_download: "File download",
  tool_launch: "Tool launch",
  tool_action: "Tool action",
  video_play: "Intro video played",
  video_complete: "Intro video watched to the end",
  web_vital: "Web vital",
};

/** Events counted as conversions (keep in sync with analytics_ingest). */
export const CONVERSION_EVENTS = ["contact_submit", "email_click", "phone_click", "hire_me_click", "book_call"] as const;

export function eventLabel(name: string): string {
  return EVENT_LABELS[name] ?? humanize(name);
}

export function initials(name: string | null | undefined): string {
  if (!name) return "?";
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

export type ValueFormat = "number" | "compact" | "percent" | "duration" | "currency" | "ms" | "decimal";

/** Serializable formatter selection, so server components can configure client charts. */
export function formatValue(value: number | null | undefined, kind: ValueFormat = "number", currency = "USD"): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  switch (kind) {
    case "compact":
      return formatNumber(value, { compact: true });
    case "percent":
      return formatPercent(value);
    case "duration":
      return formatDuration(value);
    case "currency":
      return formatCurrency(value, currency, { compact: true });
    case "ms":
      return value >= 1000 ? `${(value / 1000).toFixed(2)}s` : `${Math.round(value)}ms`;
    case "decimal":
      return value.toFixed(3).replace(/0+$/, "").replace(/\.$/, "");
    default:
      return formatNumber(value);
  }
}
