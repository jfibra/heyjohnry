import crypto from "crypto";
import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { notifyIndexNow } from "@/lib/indexnow-content";

const MAX_TIMESTAMP_SKEW_SECONDS = 300; // 5 minutes

export async function POST(request: Request) {
  const secret = process.env.MYDAILYKIT_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "Webhook secret is not configured." },
      { status: 500 }
    );
  }

  const signatureHeader = request.headers.get("x-mydailykit-signature") || "";
  const timestampHeader = request.headers.get("x-mydailykit-timestamp") || "";

  if (!signatureHeader || !timestampHeader) {
    return NextResponse.json(
      { error: "Missing signature or timestamp headers." },
      { status: 401 }
    );
  }

  const parsedTs = Number(timestampHeader);
  const tsSeconds = parsedTs > 1e12 ? Math.floor(parsedTs / 1000) : parsedTs;
  const nowSeconds = Math.floor(Date.now() / 1000);

  if (
    !Number.isFinite(tsSeconds) ||
    Math.abs(nowSeconds - tsSeconds) > MAX_TIMESTAMP_SKEW_SECONDS
  ) {
    return NextResponse.json(
      { error: "Webhook timestamp expired or invalid." },
      { status: 401 }
    );
  }

  const rawBody = await request.text();
  const expectedSig =
    "sha256=" +
    crypto
      .createHmac("sha256", secret)
      .update(`${timestampHeader}.${rawBody}`)
      .digest("hex");

  const sigBuf = Buffer.from(signatureHeader);
  const expectedBuf = Buffer.from(expectedSig);

  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  let event: { paths?: string[] } = {};
  try {
    event = rawBody ? JSON.parse(rawBody) : {};
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const paths = Array.isArray(event.paths) ? event.paths : [];
  if (paths.length > 0) {
    const changed: string[] = [];
    for (const rawPath of paths) {
      if (typeof rawPath === "string" && rawPath.length > 0) {
        const normalized = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
        // Expire now (not stale-while-revalidate) so the search engines
        // notified below crawl the new title/description, not the old one.
        revalidateTag(`mydailykit-seo:${normalized}`, { expire: 0 });
        changed.push(normalized);
      }
    }
    // Revalidated first, then IndexNow (after the response is sent).
    notifyIndexNow(changed);
  } else {
    revalidateTag("mydailykit-seo", "max");
  }

  return NextResponse.json({
    revalidated: true,
    paths: paths.length > 0 ? paths : ["*"],
  });
}
