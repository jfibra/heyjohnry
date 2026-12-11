/** Labels, colours and option lists shared by the business screens (client + server safe). */
import {
  CLIENT_STATUSES,
  OPPORTUNITY_STAGES,
  PAYMENT_RECORD_STATUSES,
  PAYMENT_STATUSES,
  PROJECT_STATUSES,
  PROPOSAL_STATUSES,
  type ClientStatus,
  type OpportunityStage,
  type PaymentRecordStatus,
  type ProjectPaymentStatus,
  type ProjectStatus,
  type ProposalStatus,
} from "@/lib/studio/types";

/** Common billing currencies offered in selects (any ISO code already stored is kept). */
export const CURRENCIES = ["USD", "PHP", "EUR", "GBP", "AUD", "CAD", "SGD", "NZD", "JPY", "HKD", "AED", "INR"] as const;

export const CLIENT_STATUS_LABELS: Record<ClientStatus, string> = {
  prospect: "Prospect",
  active: "Active",
  inactive: "Inactive",
  archived: "Archived",
};

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  planning: "Planning",
  in_progress: "In progress",
  on_hold: "On hold",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const PAYMENT_STATUS_LABELS: Record<ProjectPaymentStatus, string> = {
  unpaid: "Unpaid",
  partially_paid: "Partially paid",
  paid: "Paid",
  overdue: "Overdue",
  not_applicable: "Not applicable",
};

/**
 * StatusBadge tone keys for project payment status: the shared badge maps
 * "partial" (not "partially_paid") to orange and has no "not_applicable".
 */
export const PAYMENT_STATUS_TONE: Record<ProjectPaymentStatus, string> = {
  unpaid: "unpaid",
  partially_paid: "partial",
  paid: "paid",
  overdue: "overdue",
  not_applicable: "skipped",
};

export const PAYMENT_RECORD_LABELS: Record<PaymentRecordStatus, string> = {
  pending: "Pending",
  paid: "Paid",
  overdue: "Overdue",
  cancelled: "Cancelled",
};

export const STAGE_LABELS: Record<OpportunityStage, string> = {
  new: "New",
  discovery: "Discovery",
  proposal: "Proposal",
  negotiation: "Negotiation",
  won: "Won",
  lost: "Lost",
};

/** Probability suggested when a deal re-enters an open stage (won/lost are set by the DB trigger). */
export const STAGE_DEFAULT_PROBABILITY: Record<OpportunityStage, number> = {
  new: 10,
  discovery: 25,
  proposal: 50,
  negotiation: 75,
  won: 100,
  lost: 0,
};

export const PROPOSAL_STATUS_LABELS: Record<ProposalStatus, string> = {
  draft: "Draft",
  sent: "Sent",
  viewed: "Viewed",
  accepted: "Accepted",
  declined: "Declined",
  expired: "Expired",
};

export const OPEN_PROJECT_STATUSES: readonly ProjectStatus[] = ["planning", "in_progress", "on_hold"];
export const OPEN_STAGES: readonly OpportunityStage[] = ["new", "discovery", "proposal", "negotiation"];
export const AWAITING_PROPOSAL_STATUSES: readonly ProposalStatus[] = ["draft", "sent", "viewed"];

/** Status hues for column dots and timeline bars (always shown next to a text label). */
export const STATUS_ACCENT: Record<string, string> = {
  planning: "#257de0",
  in_progress: "#6a4ce2",
  on_hold: "#f2a600",
  completed: "#0aac23",
  cancelled: "#a1a1aa",
  new: "#257de0",
  discovery: "#6a4ce2",
  proposal: "#f47230",
  negotiation: "#f2a600",
  won: "#0aac23",
  lost: "#dc3c3d",
};

export const FOLLOW_UP_PRIORITIES = ["low", "normal", "high"] as const;

export {
  CLIENT_STATUSES,
  OPPORTUNITY_STAGES,
  PAYMENT_RECORD_STATUSES,
  PAYMENT_STATUSES,
  PROJECT_STATUSES,
  PROPOSAL_STATUSES,
};

/** Select options for a list of keys with labels. */
export function optionsFrom<K extends string>(keys: readonly K[], labels: Record<K, string>) {
  return keys.map((value) => ({ value, label: labels[value] }));
}

/** Currency choices, keeping a stored value that is not in the common list. */
export function currencyOptions(current?: string | null): string[] {
  const list: string[] = [...CURRENCIES];
  if (current && !list.includes(current)) list.unshift(current);
  return list;
}

/** Only http(s) links are rendered as clickable hrefs. */
export function safeHttpUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

/** tel: href with only dialable characters. */
export function telHref(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = phone.replace(/[^\d+]/g, "");
  return digits.length >= 3 ? `tel:${digits}` : null;
}
