import "server-only";
import { siteConfig } from "@/data/siteConfig";
import { clientKey, rateLimit } from "@/lib/security/rate-limit";
import { reportError } from "@/lib/monitoring/errors";
import { createSupabaseOAuthStore } from "./oauth/supabase-store";
import type { HandlerDeps } from "./oauth/handlers";

/**
 * The origin the connector advertises (issuer, resource, endpoints). In
 * production it is fixed (MCP_PUBLIC_ORIGIN, then the site's canonical
 * URL), never taken from the request's Host header; in development it is
 * the address the dev server was reached on, so MCP Inspector works
 * against http://localhost:3000.
 */
export function mcpOrigin(requestUrl: string): string {
  const configured = process.env.MCP_PUBLIC_ORIGIN || (process.env.NODE_ENV === "production" ? siteConfig.url : "");
  if (configured) return configured.replace(/\/+$/, "");
  return new URL(requestUrl).origin;
}

export function oauthHandlerDeps(requestUrl: string): HandlerDeps {
  return {
    store: createSupabaseOAuthStore(),
    origin: mcpOrigin(requestUrl),
    rateLimit,
    clientKey,
    onError: (err, route) => reportError(err, { route, source: "server" }),
  };
}

/** mcpOrigin for server components and actions, which have headers but no request URL. */
export function mcpOriginFromHeaders(h: Headers): string {
  const configured = process.env.MCP_PUBLIC_ORIGIN || (process.env.NODE_ENV === "production" ? siteConfig.url : "");
  if (configured) return configured.replace(/\/+$/, "");
  const host = h.get("x-forwarded-host") || h.get("host") || "localhost:3000";
  return `${h.get("x-forwarded-proto") || "http"}://${host}`;
}
