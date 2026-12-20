/**
 * What a visit to /s/<name> should show. Pure, so the rules are testable
 * without a database or network.
 */
import { RECHECK_AFTER_MS, RETRY_FAILED_CHECK_MS } from "../../config/link-shortener.ts";
import { checkDestination } from "./rules.ts";
import type { RiskResult } from "./web-risk.ts";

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

export type VisitOutcome =
  /** The "not found" page (404). */
  | { kind: "not-found" }
  /** The red warning page (410), with the destination as plain text. */
  | { kind: "unsafe"; destination: string }
  /** Link-preview fetchers and crawlers: a plain redirect, not counted. */
  | { kind: "preview"; destination: URL }
  /** People: the 3-second redirect page, and the click is counted. */
  | { kind: "redirect-page"; destination: URL };

export interface VisitContext {
  now: Date;
  /** From the user agent, which anyone can fake. */
  automated: boolean;
  /** Google Web Risk. "unchecked" when the lookup couldn't be made: quota, timeout, API error or no key. */
  checkWebRisk: (url: string) => Promise<RiskResult>;
  /** Stores a completed check ("unsafe" also turns the link off). Never called for "unchecked". */
  saveCheck: (status: "safe" | "unsafe") => Promise<void>;
  /** Links whose last click-time check couldn't complete, and when it was tried. */
  failedChecks: Map<string, number>;
}

/**
 * Everything /s/<name> decides for one GET, in order:
 * 1. Unknown, turned-off, expired or flagged links get their page whoever
 *    asks, so a faked link-preview user agent can't get past them.
 * 2. Link-preview fetchers and crawlers are redirected, unchecked and uncounted.
 * 3. A link whose last Web Risk check is a day old is checked again. If the
 *    check can't be made (quota, timeout), the visitor goes on as normal,
 *    nothing is saved, so the link keeps its old status and is due a check,
 *    and the next try for that link waits RETRY_FAILED_CHECK_MS.
 */
export async function resolveVisit(link: (VisitLink & { id: string }) | null, ctx: VisitContext): Promise<VisitOutcome> {
  const plan = planVisit(link, ctx.now);
  if (!link || plan.kind === "gone") return { kind: "not-found" };
  if (plan.kind === "unsafe") return plan;
  if (ctx.automated) return { kind: "preview", destination: plan.destination };

  const lastFailure = ctx.failedChecks.get(link.id);
  const due = lastFailure === undefined || ctx.now.getTime() - lastFailure >= RETRY_FAILED_CHECK_MS;
  if (plan.recheck && due) {
    const result = await ctx.checkWebRisk(plan.destination.href);
    if (result.status === "unsafe") {
      await ctx.saveCheck("unsafe");
      return { kind: "unsafe", destination: plan.destination.href };
    }
    if (result.status === "safe") {
      ctx.failedChecks.delete(link.id);
      await ctx.saveCheck("safe");
    } else {
      if (ctx.failedChecks.size > 5000) ctx.failedChecks.clear();
      ctx.failedChecks.set(link.id, ctx.now.getTime());
    }
  }
  return { kind: "redirect-page", destination: plan.destination };
}
