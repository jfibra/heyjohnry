import "server-only";
import { createHash } from "node:crypto";
import { getSupabaseAdmin, hasSupabaseAdmin } from "@/lib/supabase/admin";
import { normaliseForFingerprint, scrubRoute, scrubText } from "./scrub";

export interface ErrorContext {
  route?: string | null;
  method?: string | null;
  source?: "server" | "client" | "api" | "cron";
  digest?: string;
  extra?: Record<string, string | number | boolean | null | undefined>;
}

function environment(): string {
  return process.env.VERCEL_ENV || process.env.NODE_ENV || "production";
}

/**
 * Record an application error in Studio → Error Logs. Never throws; secrets,
 * tokens and personal data are scrubbed and stack traces are trimmed.
 */
export async function reportError(err: unknown, ctx: ErrorContext = {}): Promise<void> {
  try {
    const errorType = err instanceof Error ? err.name || "Error" : typeof err === "string" ? "Error" : "UnknownError";
    const message = scrubText(err instanceof Error ? err.message : err);
    const route = scrubRoute(ctx.route);
    const source = ctx.source ?? "server";
    const fingerprint = createHash("sha256")
      .update([errorType, normaliseForFingerprint(message), route ?? "", source].join("|"))
      .digest("hex")
      .slice(0, 40);

    const stack =
      err instanceof Error && err.stack
        ? scrubText(err.stack.split("\n").slice(0, 8).join("\n"), 1500)
        : undefined;

    console.error(`[${source}] ${errorType}: ${message}${route ? ` (${route})` : ""}`);

    if (!hasSupabaseAdmin()) return;
    await getSupabaseAdmin().rpc("log_application_error", {
      p_fingerprint: fingerprint,
      p_error_type: errorType.slice(0, 120),
      p_message: message || "(no message)",
      p_route: route,
      p_method: ctx.method ?? null,
      p_source: source,
      p_environment: environment(),
      p_sample: {
        digest: ctx.digest ?? null,
        stack: stack ?? null,
        ...Object.fromEntries(Object.entries(ctx.extra ?? {}).map(([k, v]) => [k, typeof v === "string" ? scrubText(v, 300) : v ?? null])),
      },
    });
  } catch (loggingError) {
    console.error("reportError failed:", loggingError instanceof Error ? loggingError.message : loggingError);
  }
}
