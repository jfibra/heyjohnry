import { NextRequest, NextResponse } from "next/server";
import { verifyUnsubscribeToken } from "@/lib/gate/unsubscribe";
import { getSupabaseAdmin, hasSupabaseAdmin } from "@/lib/supabase/admin";

const NO_STORE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };

async function suppressEmail(email: string): Promise<void> {
  if (!hasSupabaseAdmin()) return;
  const nowIso = new Date().toISOString();
  await getSupabaseAdmin()
    .from("leads")
    .update({
      consent_marketing: false,
      follow_up_consent: false,
      unsubscribed_at: nowIso,
    })
    .ilike("email", email);
}

async function handle(request: NextRequest) {
  let token = request.nextUrl.searchParams.get("token");
  if (!token && request.method === "POST") {
    try {
      const contentType = request.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        const body = (await request.json()) as { token?: string };
        token = body.token || null;
      } else {
        const form = await request.formData();
        const t = form.get("token");
        token = typeof t === "string" ? t : null;
      }
    } catch {
      // ignore
    }
  }

  const email = verifyUnsubscribeToken(token);
  if (!email) {
    return NextResponse.json(
      { ok: false, error: "Invalid or expired unsubscribe link." },
      { status: 400, headers: NO_STORE }
    );
  }

  await suppressEmail(email);
  return NextResponse.json({ ok: true, unsubscribed: true }, { status: 200, headers: NO_STORE });
}

export async function GET(request: NextRequest) {
  return handle(request);
}

/** RFC 8058 One-Click Unsubscribe handler for Gmail / Yahoo / Apple Mail. */
export async function POST(request: NextRequest) {
  return handle(request);
}
