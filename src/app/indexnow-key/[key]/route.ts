import { getIndexNowKey } from "@/lib/indexnow";

/**
 * Serves the IndexNow key file. next.config.ts rewrites /<key>.txt here, so
 * search engines can check that the key sent with each submission belongs to
 * heyjohnry.com. The body is exactly the key, as plain text; any other key
 * (or no INDEXNOW_KEY on this deployment) is a 404.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const expected = getIndexNowKey();
  if (!expected || key !== expected) {
    return new Response("Not found", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  return new Response(expected, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
