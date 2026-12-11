import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { safeStudioPath } from "@/lib/studio/auth";

const OTP_TYPES: EmailOtpType[] = ["recovery", "invite", "magiclink", "email", "email_change", "signup"];

/**
 * Landing route for Supabase auth emails (password recovery, invitations).
 * Supports both the token-hash template and the PKCE `code` redirect, then
 * continues to a Studio path only.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const next = safeStudioPath(url.searchParams.get("next") ?? "/studio");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const code = url.searchParams.get("code");
  const supabase = await createSupabaseServerClient();

  let ok = false;
  if (tokenHash && type && OTP_TYPES.includes(type)) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    ok = !error;
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
  }

  const target = new URL(ok ? next : "/studio/login?m=link_expired", url.origin);
  const response = NextResponse.redirect(target);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
