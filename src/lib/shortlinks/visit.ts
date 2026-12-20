/**
 * What a visit to /s/<name> should show. Pure, so the rules are testable
 * without a database or network.
 */
import { RECHECK_AFTER_MS } from "../../config/link-shortener.ts";
import { checkDestination } from "./rules.ts";

export interface VisitLink {
  destination_url: string;
  active: boolean;
  expires_at?: string | null;
  /** Absent before the safety migration added the column. */
  risk_status?: string | null;
  last_checked_at?: string | null;
}

export type VisitPlan =
  /** Unknown, turned off, expired, or against the rules: the "not found" page. */
  | { kind: "gone" }
  /** Flagged by Google Web Risk: the warning page, never a link. */
  | { kind: "unsafe"; destination: string }
  /** The redirect page; `recheck` asks for a fresh Web Risk check first. */
  | { kind: "go"; destination: URL; recheck: boolean };

export function planVisit(link: VisitLink | null, now: Date): VisitPlan {
  if (!link) return { kind: "gone" };
  // Before "active", so a link turned off for being unsafe keeps explaining why.
  if (link.risk_status === "unsafe") return { kind: "unsafe", destination: link.destination_url };
  if (link.active === false) return { kind: "gone" };
  if (link.expires_at && Date.parse(link.expires_at) <= now.getTime()) return { kind: "gone" };

  let destination: URL;
  try {
    destination = new URL(link.destination_url);
  } catch {
    return { kind: "gone" };
  }
  // Older links are held to today's rules too (no loops, IPs, other shorteners…).
  if (!checkDestination(destination).ok) return { kind: "gone" };

  // Without the safety columns there's nowhere to keep the result.
  const canStore = link.risk_status !== undefined;
  const last = link.last_checked_at ? Date.parse(link.last_checked_at) : NaN;
  const stale = !Number.isFinite(last) || now.getTime() - last >= RECHECK_AFTER_MS;
  return { kind: "go", destination, recheck: canStore && stale };
}
