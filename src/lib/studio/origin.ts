import "server-only";
import { headers } from "next/headers";
import { siteConfig } from "@/data/siteConfig";

/**
 * Absolute origin used in auth emails (password reset, invitations). In
 * production it is fixed by configuration — never derived from the request's
 * Host header, which a client controls.
 */
export async function appOrigin(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_SITE_URL || process.env.SITE_URL;
  if (configured) return configured.replace(/\/+$/, "");
  if (process.env.NODE_ENV !== "production") {
    const h = await headers();
    const host = h.get("x-forwarded-host") || h.get("host");
    if (host) return `${h.get("x-forwarded-proto") || "http"}://${host}`;
  }
  return siteConfig.url;
}
