import { siteConfig } from "@/data/siteConfig";
import { filled } from "@/lib/todo";

/** Label for every call-booking button on the site. */
export const BOOK_CALL_LABEL = "Book a free 30-min call";

/** The call-booking link, or undefined while it is still a placeholder. */
export function bookingUrl(): string | undefined {
  const url = filled(siteConfig.bookingUrl);
  return url && /^https:\/\//i.test(url) ? url : undefined;
}

/**
 * Calendly's inline embed: the scheduling page in an iframe, which is all
 * Calendly's widget.js would create. Loading it directly keeps Calendly's
 * scripts off this site (they run inside the frame, on calendly.com) and
 * needs only frame-src https://calendly.com in the CSP (next.config.ts).
 * Undefined for a booking link that is not on calendly.com.
 */
export function calendlyEmbedUrl(url: string, embedDomain: string): string | undefined {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return undefined;
  }
  if (parsed.protocol !== "https:" || parsed.hostname !== "calendly.com") return undefined;
  parsed.searchParams.set("embed_domain", embedDomain);
  parsed.searchParams.set("embed_type", "Inline");
  return parsed.toString();
}
