"use server";

import { z } from "zod";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { withAdmin, parse, assertNoDbError, ActionError } from "@/lib/studio/action";
import { getSupabaseAdmin, hasSupabaseAdmin } from "@/lib/supabase/admin";
import { appOrigin } from "@/lib/studio/origin";
import { isMailConfigured } from "@/lib/mail";
import { reportError } from "@/lib/monitoring/errors";
import type { ActionResult, FormState } from "@/lib/studio/form-state";
import type { AdminProfile, AdminRole } from "@/lib/studio/types";
import { sendStudioInviteEmail } from "./invite-email";

/**
 * Administrator management (owner only). Role and is_active are not
 * writable under RLS (column grants), so these changes go through the
 * service-role client after withAdmin({ owner: true }) has verified the
 * caller. Guards: nobody can deactivate or demote themselves, and the last
 * active owner can never be removed.
 */

const uuid = z.uuid();
const EXISTS_MESSAGE = "An account with this email already exists in this Supabase project but could not be matched. Try again, or add it with scripts/studio-create-admin.mjs.";

function serviceClient(): SupabaseClient {
  if (!hasSupabaseAdmin()) throw new ActionError("SUPABASE_SECRET_KEY is not configured on the server, so administrators cannot be managed.");
  return getSupabaseAdmin();
}

async function findAuthUserByEmail(admin: SupabaseClient, email: string): Promise<User | null> {
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(`listUsers: ${error.message}`);
    const match = data.users.find((u) => u.email?.toLowerCase() === email);
    if (match) return match;
    if (data.users.length < 1000) return null;
  }
  return null;
}

async function activeOwnerCount(admin: SupabaseClient, excluding?: string): Promise<number> {
  let query = admin.from("admin_profiles").select("user_id", { count: "exact", head: true }).eq("role", "owner").eq("is_active", true);
  if (excluding) query = query.neq("user_id", excluding);
  const { count, error } = await query;
  assertNoDbError(error, "count owners");
  return count ?? 0;
}

async function loadTarget(admin: SupabaseClient, userId: string): Promise<AdminProfile> {
  const { data, error } = await admin.from("admin_profiles").select("*").eq("user_id", userId).maybeSingle<AdminProfile>();
  assertNoDbError(error, "load administrator");
  if (!data) throw new ActionError("That administrator no longer exists.");
  return data;
}

const inviteSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid email address.")),
  full_name: z.string().trim().max(120),
});

export async function inviteAdministrator(_prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async (session) => {
      const parsed = parse(inviteSchema, { email: formData.get("email") ?? "", full_name: formData.get("full_name") ?? "" });
      if (!parsed.ok) return parsed;
      const { email, full_name } = parsed.data;
      const admin = serviceClient();

      // 1. Already on the allowlist?
      const { data: existing, error: existingError } = await admin
        .from("admin_profiles")
        .select("user_id, is_active, full_name")
        .ilike("email", email.replace(/[\\%_]/g, "\\$&"))
        .maybeSingle<{ user_id: string; is_active: boolean; full_name: string | null }>();
      assertNoDbError(existingError, "look up administrator");
      if (existing?.is_active) return { ok: false, error: "That person is already an active administrator.", fieldErrors: { email: ["Already an administrator."] } };
      if (existing) {
        const { error } = await admin
          .from("admin_profiles")
          .update({ is_active: true, ...(full_name && !existing.full_name ? { full_name } : {}) })
          .eq("user_id", existing.user_id);
        assertNoDbError(error, "reactivate administrator");
        return { ok: true, message: `${email} was reactivated and can sign in again.`, entityId: existing.user_id, summary: `Reactivated administrator ${email}` };
      }

      const addProfile = async (userId: string) => {
        const { error } = await admin.from("admin_profiles").insert({ user_id: userId, email, full_name: full_name || null, role: "admin", is_active: true });
        assertNoDbError(error, "add administrator");
      };

      // 2. Account already exists in this (shared) Supabase project: just grant Studio access.
      const authUser = await findAuthUserByEmail(admin, email);
      if (authUser) {
        await addProfile(authUser.id);
        return {
          ok: true,
          message: `${email} now has Studio access. They sign in with their existing password for this account, or use “Forgot password”.`,
          entityId: authUser.id,
          summary: `Granted Studio access to existing account ${email}`,
        };
      }

      // 3. New account
      const origin = await appOrigin();
      const next = "/studio/reset-password";
      if (isMailConfigured()) {
        const { data, error } = await admin.auth.admin.generateLink({
          type: "invite",
          email,
          options: { data: full_name ? { full_name } : undefined, redirectTo: `${origin}/studio/auth/confirm?next=${encodeURIComponent(next)}` },
        });
        if (error?.code === "email_exists") throw new ActionError(EXISTS_MESSAGE);
        if (error || !data.user) throw new Error(`generateLink: ${error?.message ?? "no user returned"}`);
        await addProfile(data.user.id);
        const link = `${origin}/studio/auth/confirm?token_hash=${encodeURIComponent(data.properties.hashed_token)}&type=invite&next=${encodeURIComponent(next)}`;
        try {
          await sendStudioInviteEmail({ to: email, link, invitedBy: session.profile.full_name || "The site owner", name: full_name || null });
        } catch (err) {
          await reportError(err, { route: "studio:settings/administrators", source: "server", extra: { step: "invite_email" } });
          return {
            ok: true,
            message: `Account created for ${email}, but the invitation email could not be sent. Ask them to use “Forgot password” on the sign-in page.`,
            entityId: data.user.id,
            summary: `Invited administrator ${email} (email failed)`,
          };
        }
        return { ok: true, message: `Invitation sent to ${email}.`, entityId: data.user.id, summary: `Invited administrator ${email}` };
      }

      const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true, user_metadata: full_name ? { full_name } : undefined });
      if (error?.code === "email_exists") throw new ActionError(EXISTS_MESSAGE);
      if (error || !data.user) throw new Error(`createUser: ${error?.message ?? "no user returned"}`);
      await addProfile(data.user.id);
      return {
        ok: true,
        message: `Account created for ${email}. Email isn't configured, so no invitation was sent: ask them to set a password with “Forgot password” at ${origin}/studio/forgot-password.`,
        entityId: data.user.id,
        summary: `Added administrator ${email} (no email sent)`,
      };
    },
    { owner: true, activity: { action: "admin.invited", entityType: "admin" } }
  );
}

export async function setAdministratorActive(userId: string, active: boolean): Promise<ActionResult> {
  return withAdmin(
    async (session) => {
      const parsed = parse(uuid, userId);
      if (!parsed.ok) return parsed;
      if (parsed.data === session.userId) return { ok: false, error: "You can't deactivate your own account." };
      const admin = serviceClient();
      const target = await loadTarget(admin, parsed.data);
      if (!active && target.role === "owner" && target.is_active && (await activeOwnerCount(admin, target.user_id)) < 1) {
        return { ok: false, error: "The last active owner can't be deactivated." };
      }
      const { error } = await admin.from("admin_profiles").update({ is_active: active }).eq("user_id", target.user_id);
      assertNoDbError(error, "update administrator");
      return {
        ok: true,
        message: active ? `${target.email} can sign in again` : `${target.email} no longer has Studio access`,
        entityId: target.user_id,
        summary: `${active ? "Reactivated" : "Deactivated"} administrator ${target.email}`,
      };
    },
    { owner: true, activity: { action: active ? "admin.reactivated" : "admin.deactivated", entityType: "admin" } }
  );
}

export async function setAdministratorRole(userId: string, role: AdminRole): Promise<ActionResult> {
  return withAdmin(
    async (session) => {
      const parsed = parse(z.object({ userId: uuid, role: z.enum(["owner", "admin"]) }), { userId, role });
      if (!parsed.ok) return parsed;
      if (parsed.data.userId === session.userId) return { ok: false, error: "You can't change your own role." };
      const admin = serviceClient();
      const target = await loadTarget(admin, parsed.data.userId);
      if (target.role === parsed.data.role) return { ok: false, error: `${target.email} already has that role.` };
      if (target.role === "owner" && target.is_active && (await activeOwnerCount(admin, target.user_id)) < 1) {
        return { ok: false, error: "The last active owner can't be demoted." };
      }
      const { error } = await admin.from("admin_profiles").update({ role: parsed.data.role }).eq("user_id", target.user_id);
      assertNoDbError(error, "change role");
      const label = parsed.data.role === "owner" ? "Owner" : "Administrator";
      return { ok: true, message: `${target.email} is now ${label === "Owner" ? "an Owner" : "an Administrator"}`, entityId: target.user_id, summary: `Changed ${target.email} to ${label}` };
    },
    { owner: true, activity: { action: "admin.role_changed", entityType: "admin" } }
  );
}
