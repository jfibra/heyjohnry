"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { withAdmin, parse, assertNoDbError, formToObject } from "@/lib/studio/action";
import type { ActionResult, FormState } from "@/lib/studio/form-state";
import { CONTENT_TAGS } from "@/lib/content/tags";
import { indexNowPaths, notifyIndexNow } from "@/lib/indexnow-content";
import { moveRow, nextDisplayOrder, zBool, zId, zNullable, zNullableImage, zOptionalId, zOptionalInt, zRequired, zStatus } from "@/lib/studio/queries/cms-site";

const schema = z.object({
  id: zOptionalId,
  client_name: zRequired(160),
  client_title: zNullable(160),
  company: zNullable(160),
  content: zRequired(4000),
  avatar_url: zNullableImage,
  rating: zOptionalInt(1, 5),
  project_id: z.preprocess((v) => (v === "" || v === undefined ? null : v), z.uuid("Choose a project from the list.").nullable()),
  is_featured: zBool,
  status: zStatus,
  display_order: zOptionalInt(0, 1_000_000),
});

export async function saveTestimonial(_prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(schema, formToObject(formData));
      if (!parsed.ok) return parsed;
      const { id, display_order, ...fields } = parsed.data;

      if (fields.project_id) {
        const { data: project, error } = await supabase.from("projects").select("id").eq("id", fields.project_id).maybeSingle();
        assertNoDbError(error, "check project");
        if (!project) return { ok: false, error: "That project no longer exists.", fieldErrors: { project_id: ["Choose a project from the list."] } };
      }

      if (id) {
        const { error } = await supabase
          .from("testimonials")
          .update({ ...fields, ...(display_order !== null ? { display_order } : {}) })
          .eq("id", id);
        assertNoDbError(error, "update testimonial");
        updateTag(CONTENT_TAGS.testimonials);
        notifyIndexNow(indexNowPaths.testimonials());
        return { ok: true, message: "Testimonial updated", entityId: id, summary: `Updated testimonial from ${fields.client_name}` };
      }
      const order = display_order ?? (await nextDisplayOrder(supabase, "testimonials"));
      const { data, error } = await supabase.from("testimonials").insert({ ...fields, display_order: order }).select("id").single();
      assertNoDbError(error, "create testimonial");
      updateTag(CONTENT_TAGS.testimonials);
      notifyIndexNow(indexNowPaths.testimonials());
      return { ok: true, message: "Testimonial added", entityId: data?.id, summary: `Added testimonial from ${fields.client_name}` };
    },
    { activity: { action: "website.testimonial_saved", entityType: "testimonial" } }
  );
}

export async function setTestimonialStatus(testimonialId: string, status: "draft" | "published"): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(z.object({ id: zId, status: zStatus }), { id: testimonialId, status });
      if (!parsed.ok) return parsed;
      const { error } = await supabase.from("testimonials").update({ status: parsed.data.status }).eq("id", parsed.data.id);
      assertNoDbError(error, "update testimonial status");
      updateTag(CONTENT_TAGS.testimonials);
      notifyIndexNow(indexNowPaths.testimonials());
      return {
        ok: true,
        message: parsed.data.status === "published" ? "Testimonial published" : "Testimonial unpublished",
        entityId: parsed.data.id,
        summary: `Set testimonial status to ${parsed.data.status}`,
      };
    },
    { activity: { action: "website.testimonial_status", entityType: "testimonial" } }
  );
}

export async function setTestimonialFeatured(testimonialId: string, featured: boolean): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const parsed = parse(z.object({ id: zId, featured: z.boolean() }), { id: testimonialId, featured });
    if (!parsed.ok) return parsed;
    const { error } = await supabase.from("testimonials").update({ is_featured: parsed.data.featured }).eq("id", parsed.data.id);
    assertNoDbError(error, "update testimonial");
    updateTag(CONTENT_TAGS.testimonials);
    notifyIndexNow(indexNowPaths.testimonials());
    return { ok: true, message: parsed.data.featured ? "Marked as featured" : "No longer featured" };
  });
}

export async function moveTestimonial(testimonialId: string, direction: "up" | "down"): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const parsed = parse(z.object({ id: zId, direction: z.enum(["up", "down"]) }), { id: testimonialId, direction });
    if (!parsed.ok) return parsed;
    await moveRow(supabase, "testimonials", parsed.data.id, parsed.data.direction);
    updateTag(CONTENT_TAGS.testimonials);
    notifyIndexNow(indexNowPaths.testimonials());
    return { ok: true };
  });
}

export async function deleteTestimonial(testimonialId: string): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(zId, testimonialId);
      if (!parsed.ok) return parsed;
      const { data, error } = await supabase.from("testimonials").delete().eq("id", parsed.data).select("client_name").maybeSingle();
      assertNoDbError(error, "delete testimonial");
      updateTag(CONTENT_TAGS.testimonials);
      notifyIndexNow(indexNowPaths.testimonials());
      return { ok: true, message: "Testimonial deleted", entityId: parsed.data, summary: `Deleted testimonial from ${data?.client_name ?? "a client"}` };
    },
    { activity: { action: "website.testimonial_deleted", entityType: "testimonial" } }
  );
}
