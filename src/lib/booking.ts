import { siteConfig } from "@/data/siteConfig";
import { filled } from "@/lib/todo";

/** The call-booking link, or undefined while it is still a placeholder. */
export function bookingUrl(): string | undefined {
  const url = filled(siteConfig.bookingUrl);
  return url && /^https:\/\//i.test(url) ? url : undefined;
}
