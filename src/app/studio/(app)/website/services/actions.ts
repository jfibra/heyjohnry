"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { withAdmin, parse, assertNoDbError, formToObject } from "@/lib/studio/action";
import type { ActionResult, FormState } from "@/lib/studio/form-state";
import { CONTENT_TAGS } from "@/lib/content/tags";
import { indexNowPaths, notifyIndexNow } from "@/lib/indexnow-content";
import { SERVICE_ICON_NAMES } from "@/components/studio/cms/services/icons";
import {
  moveInOrder,
  slugTaken,
  zBool,
  zDisplayOrder,
  zId,
  zList,
  zNullableText,
  zNullableUrl,
  zOptionalId,
  zRequired,
  zSlug,
  zStatus,
} from "@/lib/studio/queries/cms-content";

const serviceSchema = z
  .object({
    id: zOptionalId,
    title: zRequired("Title", 200),
    slug: zSlug,
    summary: zNullableText(300),
    description: zRequired("Description", 2000),
    icon: z.enum(SERVICE_ICON_NAMES, { error: "Choose an icon from the list" }),
    badge: zNullableText(60),
    outcomes: zList(12, 300, { label: "deliverable" }),
    price_label: zNullableText(80),
    show_pricing: zBool,
    cta_label: zNullableText(60),
    cta_href: zNullableUrl(),
    is_featured: zBool,
    status: zStatus,
    display_order: zDisplayOrder,
  })
  .superRefine((value, ctx) => {
    if (value.show_pricing && !value.price_label) {
      ctx.addIssue({ code: "custom", path: ["price_label"], message: "Add a price label or turn off “Show pricing”" });
    }
  });

export async function saveService(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = formToObject(formData);
  const isNew = !raw.id;
  const result = await withAdmin<{ id: string }>(
    async ({ supabase }) => {
      const parsed = parse(serviceSchema, raw);
      if (!parsed.ok) return parsed;
      const { id, ...values } = parsed.data;

      if (await slugTaken(supabase, "services", values.slug, id)) {
        return { ok: false, error: "Another service already uses that slug.", fieldErrors: { slug: ["Already used by another service"] } };
      }

      let savedId: string;
      if (id) {
        const { data, error } = await supabase.from("services").update(values).eq("id", id).select("id").maybeSingle();
        assertNoDbError(error, "update service");
        if (!data) return { ok: false, error: "This service no longer exists." };
        savedId = id;
      } else {
        const { data, error } = await supabase.from("services").insert(values).select("id").single();
        assertNoDbError(error, "create service");
        savedId = data!.id as string;
      }

      updateTag(CONTENT_TAGS.services);
      notifyIndexNow(indexNowPaths.services());
      return {
        ok: true,
        message: id ? "Service saved" : "Service created",
        data: { id: savedId },
        entityId: savedId,
        summary: `${id ? "Updated" : "Created"} service “${values.title}” (${values.status})`,
      };
    },
    { activity: { action: isNew ? "service.created" : "service.updated", entityType: "service" } }
  );
  if (result.ok && isNew && result.data?.id) redirect(`/studio/website/services/${result.data.id}?created=1`);
  return result;
}

export async function toggleServiceStatus(serviceId: string): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(zId, serviceId);
      if (!parsed.ok) return parsed;
      const { data: current, error } = await supabase.from("services").select("title, status").eq("id", parsed.data).maybeSingle();
      assertNoDbError(error, "load service");
      if (!current) return { ok: false, error: "This service no longer exists." };
      const status = current.status === "published" ? "draft" : "published";
      const { error: updateError } = await supabase.from("services").update({ status }).eq("id", parsed.data);
      assertNoDbError(updateError, "update service status");
      updateTag(CONTENT_TAGS.services);
      notifyIndexNow(indexNowPaths.services());
      return {
        ok: true,
        message: status === "published" ? "Service published" : "Service hidden (draft)",
        entityId: parsed.data,
        summary: `${status === "published" ? "Published" : "Unpublished"} service “${current.title}”`,
      };
    },
    { activity: { action: "service.status_changed", entityType: "service" } }
  );
}

export async function toggleServiceFeatured(serviceId: string): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const parsed = parse(zId, serviceId);
    if (!parsed.ok) return parsed;
    const { data: current, error } = await supabase.from("services").select("is_featured").eq("id", parsed.data).maybeSingle();
    assertNoDbError(error, "load service");
    if (!current) return { ok: false, error: "This service no longer exists." };
    const { error: updateError } = await supabase.from("services").update({ is_featured: !current.is_featured }).eq("id", parsed.data);
    assertNoDbError(updateError, "update service");
    updateTag(CONTENT_TAGS.services);
    notifyIndexNow(indexNowPaths.services());
    return { ok: true, message: current.is_featured ? "Removed from featured" : "Marked as featured" };
  });
}

export async function moveService(serviceId: string, direction: "up" | "down"): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const parsed = parse(z.object({ id: zId, direction: z.enum(["up", "down"]) }), { id: serviceId, direction });
    if (!parsed.ok) return parsed;
    const outcome = await moveInOrder(supabase, "services", parsed.data.id, parsed.data.direction);
    if (outcome === "missing") return { ok: false, error: "This service no longer exists." };
    if (outcome === "moved") {
      updateTag(CONTENT_TAGS.services);
      notifyIndexNow(indexNowPaths.services());
    }
    return { ok: true };
  });
}

export async function deleteService(serviceId: string): Promise<ActionResult> {
  const result = await withAdmin(
    async ({ supabase }) => {
      const parsed = parse(zId, serviceId);
      if (!parsed.ok) return parsed;
      const { data, error } = await supabase.from("services").delete().eq("id", parsed.data).select("title").maybeSingle();
      assertNoDbError(error, "delete service");
      if (!data) return { ok: false, error: "This service no longer exists." };
      updateTag(CONTENT_TAGS.services);
      notifyIndexNow(indexNowPaths.services());
      return { ok: true, message: "Service deleted", entityId: parsed.data, summary: `Deleted service “${data.title}”` };
    },
    { activity: { action: "service.deleted", entityType: "service" }, refresh: false }
  );
  if (result.ok) redirect("/studio/website/services?deleted=1");
  return result;
}
