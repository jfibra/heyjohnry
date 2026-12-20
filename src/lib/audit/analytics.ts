/**
 * Website audit events for GA4 (gtag exists only when the visitor's analytics
 * choice allows it) and the site's own analytics. Never the audited address
 * or the visitor's email: only scores, grades and which button was used.
 */
import { track } from "@/lib/analytics/browser";

type Params = Record<string, string | number | boolean>;

export function auditEvent(name: "audit_start" | "audit_complete" | "audit_pdf" | "audit_email" | "audit_compare" | "audit_cta_click", params: Params) {
  if (typeof window === "undefined") return;
  window.gtag?.("event", name, params);
  track(name, { category: "website_audit", props: params });
}

/** "90-100", "80-89" … "0-49", so reports group cleanly. */
export function scoreBucket(score: number): string {
  if (score >= 90) return "90-100";
  if (score >= 80) return "80-89";
  if (score >= 70) return "70-79";
  if (score >= 60) return "60-69";
  if (score >= 50) return "50-59";
  return "0-49";
}
