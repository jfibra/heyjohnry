"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { createClient } from "@supabase/supabase-js";
import { withAdmin, parse, assertNoDbError } from "@/lib/studio/action";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabase/env";
import { clientKey, rateLimit } from "@/lib/security/rate-limit";
import type { FormState } from "@/lib/studio/form-state";

const WINDOW_MS = 15 * 60 * 1000;

const optional = (max: number) => z.string().trim().max(max);

const profileSchema = z.object({
  full_name: z.string().trim().min(1, "Enter your name.").max(120),
  professional_title: optional(120),
  phone: optional(40).refine((v) => v === "" || /^\+?[\d\s().-]{6,40}$/.test(v), "Enter a valid phone number."),
  avatar_url: optional(1000).refine(
    (v) => v === "" || /^https:\/\/\S+$/i.test(v) || (v.startsWith("/") && !v.startsWith("//")),
    "Upload an image, or use an https:// URL or a /path."
  ),
});

/** Updates the signed-in admin's own profile (column grants allow only these fields). */
export async function updateOwnProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async ({ supabase, userId }) => {
      const parsed = parse(profileSchema, {
        full_name: formData.get("full_name") ?? "",
        professional_title: formData.get("professional_title") ?? "",
        phone: formData.get("phone") ?? "",
        avatar_url: formData.get("avatar_url") ?? "",
      });
      if (!parsed.ok) return parsed;
      const { full_name, professional_title, phone, avatar_url } = parsed.data;
      const { error } = await supabase
        .from("admin_profiles")
        .update({ full_name, professional_title: professional_title || null, phone: phone || null, avatar_url: avatar_url || null })
        .eq("user_id", userId);
      assertNoDbError(error, "update profile");
      return { ok: true, message: "Profile updated", entityId: userId, summary: "Updated own profile" };
    },
    { activity: { action: "profile.updated", entityType: "admin" } }
  );
}

/** Same policy as the reset-password screen. */
const newPassword = z
  .string()
  .min(12, "Use at least 12 characters.")
  .max(128, "Use at most 128 characters.")
  .refine((v) => /[a-z]/i.test(v) && /\d/.test(v), "Use letters and at least one number.");

const passwordSchema = z
  .object({
    current: z.string().min(1, "Enter your current password.").max(256),
    password: newPassword,
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: "Passwords do not match.", path: ["confirm"] })
  .refine((v) => v.password !== v.current, { message: "Choose a password different from the current one.", path: ["password"] });

/**
 * Changes the signed-in admin's password after re-checking the current one
 * on a separate, non-persisting client (the browser session is untouched;
 * the verification session is revoked straight away).
 */
export async function changeOwnPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async ({ supabase, userId }) => {
      const h = await headers();
      const ipLimit = await rateLimit(clientKey(h, "password-change"), 10, WINDOW_MS);
      const userLimit = await rateLimit(`password-change:${userId}`, 5, WINDOW_MS);
      if (!ipLimit.ok || !userLimit.ok) {
        const wait = Math.ceil(Math.max(ipLimit.retryAfterSeconds, userLimit.retryAfterSeconds) / 60);
        return { ok: false, error: `Too many attempts. Try again in about ${wait} minute${wait === 1 ? "" : "s"}.` };
      }

      const parsed = parse(passwordSchema, {
        current: formData.get("current") ?? "",
        password: formData.get("password") ?? "",
        confirm: formData.get("confirm") ?? "",
      });
      if (!parsed.ok) return parsed;

      const { data: userData, error: userError } = await supabase.auth.getUser();
      const email = userData.user?.email;
      if (userError || !email) return { ok: false, error: "Your session has expired. Please sign in again." };

      const verifier = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });
      const { data: check, error: authError } = await verifier.auth.signInWithPassword({ email, password: parsed.data.current });
      if (authError || check.user?.id !== userId) {
        return { ok: false, error: "Your current password is incorrect.", fieldErrors: { current: ["Your current password is incorrect."] } };
      }
      await verifier.auth.signOut({ scope: "local" }).catch(() => undefined);

      const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
      if (error) {
        const msg = error.message.toLowerCase();
        return {
          ok: false,
          error: msg.includes("different")
            ? "Choose a password you have not used before."
            : msg.includes("weak") || msg.includes("pwned") || msg.includes("leaked")
              ? "That password is too weak or appears in a known data breach. Choose another."
              : "The password could not be changed. Try again later.",
        };
      }

      let signedOutOthers = false;
      if (formData.get("sign_out_others") === "on") {
        const { error: signOutError } = await supabase.auth.signOut({ scope: "others" });
        signedOutOthers = !signOutError;
      }
      return {
        ok: true,
        message: signedOutOthers ? "Password changed. Other devices were signed out." : "Password changed",
        entityId: userId,
        summary: signedOutOthers ? "Changed password and signed out other sessions" : "Changed password",
      };
    },
    { activity: { action: "auth.password_changed", entityType: "admin" } }
  );
}
