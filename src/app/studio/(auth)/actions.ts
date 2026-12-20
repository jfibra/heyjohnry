"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin, hasSupabaseAdmin } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { clientKey, rateLimit, resetRateLimit } from "@/lib/security/rate-limit";
import { getAdminSession, safeStudioPath } from "@/lib/studio/auth";
import { logActivity } from "@/lib/studio/activity";
import { appOrigin } from "@/lib/studio/origin";
import { reportError } from "@/lib/monitoring/errors";
import type { FormState } from "@/lib/studio/form-state";
import type { AdminProfile } from "@/lib/studio/types";

const WINDOW_MS = 15 * 60 * 1000;
const GENERIC_LOGIN_ERROR = "Invalid email or password, or this account does not have Studio access.";

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address.")),
  password: z.string().min(1, "Enter your password.").max(256),
  next: z.string().optional(),
});

export async function signInAction(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured()) return { ok: false, error: "Supabase is not configured on this server." };

  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: formData.get("next") ?? undefined,
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the form and try again." };
  const { email, password, next } = parsed.data;

  const h = await headers();
  const ipKey = clientKey(h, "login");
  const emailKey = `login-email:${email}`;
  const ipLimit = await rateLimit(ipKey, 10, WINDOW_MS);
  const emailLimit = await rateLimit(emailKey, 5, WINDOW_MS);
  if (!ipLimit.ok || !emailLimit.ok) {
    const wait = Math.ceil(Math.max(ipLimit.retryAfterSeconds, emailLimit.retryAfterSeconds) / 60);
    return { ok: false, error: `Too many sign-in attempts. Try again in about ${wait} minute${wait === 1 ? "" : "s"}.` };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) return { ok: false, error: GENERIC_LOGIN_ERROR };

  // Authorization: the account must be an active Studio administrator.
  const { data: profile } = await supabase
    .from("admin_profiles")
    .select("*")
    .eq("user_id", data.user.id)
    .maybeSingle<AdminProfile>();
  if (!profile?.is_active) {
    await supabase.auth.signOut();
    return { ok: false, error: GENERIC_LOGIN_ERROR };
  }

  await resetRateLimit(emailKey);

  if (hasSupabaseAdmin()) {
    await getSupabaseAdmin()
      .from("admin_profiles")
      .update({ last_sign_in_at: new Date().toISOString() })
      .eq("user_id", data.user.id)
      .then(({ error: e }) => e && console.warn("last_sign_in_at not updated:", e.message));
  }

  await logActivity(
    { userId: data.user.id, email: profile.email || email, profile, supabase },
    { action: "auth.sign_in", entityType: "admin", entityId: data.user.id, summary: "Signed in to Studio" }
  );

  redirect(safeStudioPath(next));
}

const forgotSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address.")),
});

export async function requestPasswordResetAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = forgotSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Enter a valid email address." };

  const h = await headers();
  const limit = await rateLimit(clientKey(h, "password-reset"), 5, WINDOW_MS);
  const generic: FormState = {
    ok: true,
    message: "If that email belongs to a Studio administrator, a reset link is on its way. Check your inbox.",
  };
  if (!limit.ok) return generic;

  try {
    // Only send reset links to active administrators; respond identically either way.
    if (hasSupabaseAdmin()) {
      const { data } = await getSupabaseAdmin()
        .from("admin_profiles")
        .select("user_id")
        .ilike("email", parsed.data.email.replace(/[\\%_]/g, "\\$&"))
        .eq("is_active", true)
        .maybeSingle();
      if (!data) return generic;
    }
    const supabase = await createSupabaseServerClient();
    const origin = await appOrigin();
    const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
      redirectTo: `${origin}/studio/auth/confirm?next=/studio/reset-password`,
    });
    if (error) console.warn("password reset email not sent:", error.message);
  } catch (err) {
    await reportError(err, { route: "studio:forgot-password", source: "server" });
  }
  return generic;
}

const resetSchema = z
  .object({
    password: z
      .string()
      .min(12, "Use at least 12 characters.")
      .max(128, "Use at most 128 characters.")
      .refine((v) => /[a-z]/i.test(v) && /\d/.test(v), "Use letters and at least one number."),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: "Passwords do not match.", path: ["confirm"] });

export async function resetPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await getAdminSession();
  if (!session) return { ok: false, error: "Your reset link has expired. Request a new one." };

  const parsed = resetSchema.safeParse({ password: formData.get("password"), confirm: formData.get("confirm") });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the form and try again." };

  const { error } = await session.supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    return {
      ok: false,
      error: error.message.toLowerCase().includes("different") ? "Choose a password you have not used before." : "Could not update the password. Request a new reset link.",
    };
  }
  await logActivity(session, { action: "auth.password_reset", entityType: "admin", entityId: session.userId, summary: "Reset password via email link" });
  redirect("/studio?password=updated");
}
