/** The "Book a free 30-min call" link from an audit report, tagged for analytics. */
export const AUDIT_UTM = { utm_source: "audit_tool", utm_medium: "report", utm_campaign: "tools" } as const;

/**
 * Adds the audit UTM tags and the audited domain to the booking link. On
 * Calendly, a1 pre-fills the first question on the booking form.
 */
export function auditCallUrl(base: string, domain: string): string {
  const url = new URL(base);
  for (const [key, value] of Object.entries(AUDIT_UTM)) url.searchParams.set(key, value);
  if (url.hostname === "calendly.com" && domain) url.searchParams.set("a1", `Website audit: ${domain}`);
  return url.toString();
}

/** Where the report's call button goes when no booking link is set. */
export function contactFallback(): string {
  return `/contact?${new URLSearchParams(AUDIT_UTM)}`;
}
