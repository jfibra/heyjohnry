"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/studio/auth";
import { logActivity } from "@/lib/studio/activity";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { checkWebRisk } from "@/lib/shortlinks/web-risk";
import type { FormState } from "@/lib/studio/form-state";

export async function toggleShortLinkAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const session = await requireAdmin();
  const id = String(formData.get("id") ?? "").trim();
  const slug = String(formData.get("slug") ?? "").trim();
  const nextActive = String(formData.get("active") ?? "") === "true";
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 240);

  if (!id || !slug) return { ok: false, error: "Missing short link identifier." };
  if (!nextActive && !reason) {
    return { ok: false, error: "Please enter a reason for disabling this link." };
  }

  const admin = getSupabaseAdmin();
  const updates = nextActive
    ? { active: true, deactivated_reason: null }
    : { active: false, deactivated_reason: reason };

  const { error } = await admin.from("short_links").update(updates).eq("id", id);
  if (error) return { ok: false, error: error.message };

  await logActivity(session, {
    action: nextActive ? "short_link.enable" : "short_link.disable",
    entityType: "short_link",
    entityId: id,
    summary: nextActive
      ? `Re-enabled /s/${slug}${reason ? ` (${reason})` : ""}`
      : `Disabled /s/${slug}: ${reason}`,
    metadata: { slug, active: nextActive, reason: reason || null },
  });

  revalidatePath("/studio/website/links");
  revalidatePath("/studio");
  return { ok: true, message: nextActive ? `Re-enabled /s/${slug}.` : `Disabled /s/${slug}.` };
}

export async function recheckShortLinkWebRiskAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const session = await requireAdmin();
  const id = String(formData.get("id") ?? "").trim();
  const slug = String(formData.get("slug") ?? "").trim();
  const destinationUrl = String(formData.get("destination_url") ?? "").trim();

  if (!id || !slug || !destinationUrl) {
    return { ok: false, error: "Missing short link details." };
  }

  const risk = await checkWebRisk([destinationUrl]);
  const now = new Date().toISOString();
  const admin = getSupabaseAdmin();

  const updates =
    risk.status === "unsafe"
      ? {
          risk_status: "unsafe",
          last_checked_at: now,
          active: false,
          deactivated_reason: "flagged unsafe by Google Web Risk",
        }
      : {
          risk_status: risk.status,
          last_checked_at: now,
        };

  const { error } = await admin.from("short_links").update(updates).eq("id", id);
  if (error) return { ok: false, error: error.message };

  await logActivity(session, {
    action: "short_link.webrisk_recheck",
    entityType: "short_link",
    entityId: id,
    summary: `Web Risk re-check for /s/${slug}: ${risk.status}`,
    metadata: { slug, destination_url: destinationUrl, risk_status: risk.status },
  });

  revalidatePath("/studio/website/links");
  revalidatePath("/studio");
  return {
    ok: true,
    message:
      risk.status === "unsafe"
        ? `/s/${slug} was flagged unsafe and disabled.`
        : risk.status === "safe"
          ? `/s/${slug} passed Google Web Risk (safe).`
          : `/s/${slug} could not be checked (Web Risk key missing or unreachable).`,
  };
}
