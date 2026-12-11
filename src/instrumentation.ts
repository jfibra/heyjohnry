import type { Instrumentation } from "next";

/**
 * Server errors captured by Next.js are recorded in Studio → Error Logs.
 * Only the path (no query string), method and a scrubbed message are kept.
 */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { reportError } = await import("@/lib/monitoring/errors");
  const digest =
    typeof err === "object" && err !== null && "digest" in err ? String((err as { digest: unknown }).digest) : undefined;
  await reportError(err, {
    route: request.path,
    method: request.method,
    source: request.path.startsWith("/api/") ? "api" : "server",
    digest,
    extra: { routerKind: context.routerKind, routeType: context.routeType, routePath: context.routePath },
  });
};
