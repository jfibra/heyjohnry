/**
 * Leads CRM labels and small pure helpers shared by server pages and client
 * components (no server-only imports here).
 */
import type { StudioIconName } from "@/components/studio/icons";
import type { Tone } from "@/components/studio/ui";
import type { FollowUp, LeadSource, LeadStatus } from "@/lib/studio/types";
import { formatCurrency, formatDateTime, humanize, toNumber } from "@/lib/studio/format";

export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  new: "New",
  contacted: "Contacted",
  qualified: "Qualified",
  proposal_sent: "Proposal sent",
  negotiation: "Negotiation",
  won: "Won",
  lost: "Lost",
  archived: "Archived",
};

/** Pipeline order shown on the board (archived leads are never on the board). */
export const BOARD_STATUSES = ["new", "contacted", "qualified", "proposal_sent", "negotiation", "won", "lost"] as const satisfies readonly LeadStatus[];

/** Column dot colours; always rendered next to the status label. */
export const LEAD_STATUS_ACCENTS: Record<LeadStatus, string> = {
  new: "#257de0",
  contacted: "#6a4ce2",
  qualified: "#00b894",
  proposal_sent: "#f47230",
  negotiation: "#f2a600",
  won: "#008a17",
  lost: "#ec4647",
  archived: "#a1a1aa",
};

/** Statuses whose follow-up dates still need attention. */
export const OPEN_LEAD_STATUSES = ["new", "contacted", "qualified", "proposal_sent", "negotiation"] as const satisfies readonly LeadStatus[];

export function isOpenStatus(status: LeadStatus): boolean {
  return (OPEN_LEAD_STATUSES as readonly string[]).includes(status);
}

export const LEAD_SOURCE_LABELS: Record<LeadSource, string> = {
  website_form: "Website form",
  manual: "Added manually",
  referral: "Referral",
  email: "Email",
  social: "Social media",
  audit_tool: "Website audit tool",
  other: "Other",
};

export const COMMON_CURRENCIES = ["USD", "PHP", "EUR", "GBP", "AUD", "CAD", "SGD", "JPY"] as const;

export const FOLLOW_UP_PRIORITIES = ["high", "normal", "low"] as const satisfies readonly FollowUp["priority"][];

export const FOLLOW_UP_PRIORITY_META: Record<FollowUp["priority"], { label: string; icon: StudioIconName; tone: Tone }> = {
  high: { label: "High", icon: "Flag", tone: "red" },
  normal: { label: "Normal", icon: "Minus", tone: "neutral" },
  low: { label: "Low", icon: "ArrowDown", tone: "blue" },
};

export function leadStatusLabel(status: string): string {
  return LEAD_STATUS_LABELS[status as LeadStatus] ?? humanize(status);
}

export function leadSourceLabel(source: string): string {
  if (source.startsWith("tool:")) {
    return `Tool: ${humanize(source.slice(5))}`;
  }
  return LEAD_SOURCE_LABELS[source as LeadSource] ?? humanize(source);
}

/** Returns the URL only when it is an absolute http(s) link; otherwise null. */
export function safeHttpUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

/** tel: link target with everything except digits and a leading + removed. */
export function telHref(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = phone.replace(/[^\d+]/g, "").replace(/(?!^)\+/g, "");
  return digits.replace(/\D/g, "").length >= 5 ? `tel:${digits}` : null;
}

/** "USD 4,000" from the amount, falling back to the visitor's budget range. */
export function budgetDisplay(lead: { budget_amount: number | string | null; currency: string; budget_range: string | null }): string | null {
  if (lead.budget_amount !== null && lead.budget_amount !== "") return formatCurrency(lead.budget_amount, lead.currency);
  return lead.budget_range || null;
}

/** Sums budget amounts per currency, e.g. "$12,000 · PHP 50,000". */
export function sumBudgets(rows: { budget_amount: number | string | null; currency: string }[]): string | null {
  const totals = new Map<string, number>();
  for (const row of rows) {
    if (row.budget_amount === null || row.budget_amount === "") continue;
    totals.set(row.currency, (totals.get(row.currency) ?? 0) + toNumber(row.budget_amount));
  }
  if (totals.size === 0) return null;
  return Array.from(totals.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([currency, total]) => formatCurrency(total, currency, { compact: true }))
    .join(" · ");
}

/* -------------------------------------------------------------------------- */
/* Activity timeline                                                          */
/* -------------------------------------------------------------------------- */
const ACTIVITY_META: Record<string, { icon: StudioIconName; label: string }> = {
  created: { icon: "Inbox", label: "Lead created" },
  status_changed: { icon: "ArrowRight", label: "Status changed" },
  priority_changed: { icon: "Star", label: "Priority changed" },
  follow_up_set: { icon: "AlarmClock", label: "Follow-up date" },
  budget_updated: { icon: "DollarSign", label: "Budget updated" },
  converted: { icon: "Users", label: "Converted to client" },
  notification_sent: { icon: "Mail", label: "Email notification sent" },
  notification_failed: { icon: "AlertTriangle", label: "Email notification failed" },
  note_added: { icon: "StickyNote", label: "Note added" },
  note_deleted: { icon: "Trash2", label: "Note deleted" },
  contacted: { icon: "Phone", label: "Contact logged" },
  details_updated: { icon: "Pencil", label: "Details edited" },
  follow_up_created: { icon: "CalendarClock", label: "Follow-up task created" },
  opportunity_created: { icon: "Target", label: "Opportunity created" },
};

const str = (value: unknown): string | null => (typeof value === "string" && value ? value : null);

export function activityMeta(type: string): { icon: StudioIconName; label: string } {
  return ACTIVITY_META[type] ?? { icon: "History", label: humanize(type) };
}

/** Plain-text description of an activity's detail payload (never HTML). */
export function describeActivity(type: string, detail: Record<string, unknown>): string | null {
  switch (type) {
    case "created":
      return detail.source ? `Source: ${leadSourceLabel(String(detail.source))}` : null;
    case "status_changed":
      return `${leadStatusLabel(String(detail.from ?? "—"))} → ${leadStatusLabel(String(detail.to ?? "—"))}`;
    case "priority_changed":
      return detail.priority ? "Marked as priority" : "Priority removed";
    case "follow_up_set": {
      const at = str(detail.follow_up_at);
      return at ? `Set for ${formatDateTime(at)}` : "Cleared";
    }
    case "budget_updated": {
      const parts: string[] = [];
      if (detail.budget_amount !== null && detail.budget_amount !== undefined) {
        parts.push(formatCurrency(detail.budget_amount as number | string, str(detail.currency) ?? "USD"));
      }
      if (str(detail.budget_range)) parts.push(String(detail.budget_range));
      return parts.length ? parts.join(" · ") : "Budget cleared";
    }
    case "note_added":
      return str(detail.preview);
    case "details_updated": {
      const fields = Array.isArray(detail.fields) ? detail.fields.map((f) => humanize(String(f))) : [];
      return fields.length ? fields.join(", ") : null;
    }
    case "follow_up_created":
    case "opportunity_created":
      return str(detail.title);
    case "contacted":
      return str(detail.channel) ? `Via ${detail.channel}` : null;
    default:
      return null;
  }
}
