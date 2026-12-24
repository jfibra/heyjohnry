import { NextRequest, NextResponse } from "next/server";
import { readGateCookieFromHeaders } from "@/lib/gate/cookie";

const NO_STORE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };

/** Returns whether this browser has an active 30-day unlock cookie (never exposes full email). */
export async function GET(request: NextRequest) {
  const payload = readGateCookieFromHeaders(request.headers);
  if (!payload) {
    return NextResponse.json({ unlocked: false }, { headers: NO_STORE });
  }
  const [local, domain] = payload.email.split("@");
  const masked =
    local && domain
      ? `${local.slice(0, 2)}${"*".repeat(Math.max(1, local.length - 2))}@${domain}`
      : undefined;

  return NextResponse.json(
    { unlocked: true, emailHint: masked },
    { headers: NO_STORE }
  );
}
