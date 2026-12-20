/**
 * Responses for the SEO tool APIs (robots.txt fetch, redirect checker,
 * sitemap crawl): never cached, never indexed.
 */
import { NextResponse } from "next/server";

export const NO_STORE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };

export function fail(status: number, error: string, headers: Record<string, string> = {}) {
  return NextResponse.json({ error }, { status, headers: { ...NO_STORE, ...headers } });
}

/** A 429 with a "try again in N minutes" message. */
export function limited(what: string, retryAfterSeconds: number) {
  const minutes = Math.max(1, Math.ceil(retryAfterSeconds / 60));
  return fail(429, `${what} Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`, { "Retry-After": String(retryAfterSeconds) });
}

/** Newline-delimited JSON, one event per line, ending with { type: "done" }. */
export function ndjson(label: string, run: (send: (event: object) => void, signal: AbortSignal) => Promise<void>, requestSignal?: AbortSignal): Response {
  const encoder = new TextEncoder();
  const abort = new AbortController();
  requestSignal?.addEventListener("abort", () => abort.abort(), { once: true });
  const stream = new ReadableStream({
    async start(controller) {
      let open = true;
      const send = (event: object) => {
        if (!open) return;
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        } catch {
          open = false;
          abort.abort(); // the visitor left: stop working for them
        }
      };
      try {
        await run(send, abort.signal);
      } catch (error) {
        console.error(`${label} failed:`, error);
        send({ type: "error", status: 500, error: "Something went wrong while checking that site. Please try again." });
      }
      send({ type: "done" });
      if (open) controller.close();
    },
    cancel() {
      abort.abort();
    },
  });
  return new Response(stream, {
    headers: { ...NO_STORE, "Content-Type": "application/x-ndjson; charset=utf-8", "X-Accel-Buffering": "no" },
  });
}

/** The JSON body of a request, or null. */
export async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await request.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
