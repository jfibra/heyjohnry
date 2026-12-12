"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { withAdmin, parse, assertNoDbError, formToObject } from "@/lib/studio/action";
import type { ActionResult, FormState } from "@/lib/studio/form-state";
import { CONTENT_TAGS } from "@/lib/content/tags";
import { indexNowPaths, notifyIndexNow } from "@/lib/indexnow-content";
import {
  moveInOrder,
  nextDisplayOrder,
  slugTaken,
  zBool,
  zDisplayOrder,
  zId,
  zList,
  zNullableText,
  zNullableUrl,
  zOptionalId,
  zRequired,
  zRequiredImageUrl,
  zSlug,
  zStatus,
  zText,
} from "@/lib/studio/queries/cms-content";

const MAX_GALLERY_IMAGES = 40;

const projectSchema = z.object({
  id: zOptionalId,
  title: zRequired("Title", 200),
  slug: zSlug,
  tagline: zText(300),
  category: zRequired("Category", 80),
  description: zText(2000),
  long_description: zNullableText(10000),
  case_study: zNullableText(100000),
  challenges: zNullableText(5000),
  solutions: zNullableText(5000),
  metrics: zList(20, 300, { label: "highlight" }),
  tags: zList(30, 60, { label: "technology", unique: true }),
  thumbnail_url: zNullableUrl(),
  live_url: zNullableUrl({ relative: false }),
  github_url: zNullableUrl({ relative: false }),
  client_name: zNullableText(160),
  client_location: zNullableText(160),
  badge: zNullableText(80),
  is_featured: zBool,
  status: zStatus,
  display_order: zDisplayOrder,
  seo_title: zNullableText(120),
  seo_description: zNullableText(320),
  og_image_url: zNullableUrl(),
});

/** Create or update a portfolio project (editor form). New projects redirect to their edit page. */
export async function saveProject(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = formToObject(formData);
  const isNew = !raw.id;
  const result = await withAdmin<{ id: string }>(
    async ({ supabase }) => {
      const parsed = parse(projectSchema, raw);
      if (!parsed.ok) return parsed;
      const { id, ...values } = parsed.data;

      if (await slugTaken(supabase, "projects", values.slug, id)) {
        return { ok: false, error: "Another project already uses that slug.", fieldErrors: { slug: ["Already used by another project"] } };
      }

      let savedId: string;
      let previous: { slug: string; status: string } | null = null;
      if (id) {
        const { data: before, error: readError } = await supabase.from("projects").select("slug, status").eq("id", id).maybeSingle();
        assertNoDbError(readError, "load project");
        previous = before as { slug: string; status: string } | null;
        const { data, error } = await supabase.from("projects").update(values).eq("id", id).select("id").maybeSingle();
        assertNoDbError(error, "update project");
        if (!data) return { ok: false, error: "This project no longer exists." };
        savedId = data.id as string;
      } else {
        const { data, error } = await supabase.from("projects").insert(values).select("id").single();
        assertNoDbError(error, "create project");
        savedId = data!.id as string;
      }

      updateTag(CONTENT_TAGS.projects);
      // Public now, or was public before this save (unpublished / renamed).
      const wasPublished = previous?.status === "published";
      if (values.status === "published" || wasPublished) {
        notifyIndexNow(indexNowPaths.project(values.slug, wasPublished ? previous?.slug : null));
      }
      return {
        ok: true,
        message: id ? "Project saved" : "Project created",
        data: { id: savedId },
        entityId: savedId,
        summary: `${id ? "Updated" : "Created"} portfolio project “${values.title}” (${values.status})`,
      };
    },
    { activity: { action: isNew ? "portfolio.created" : "portfolio.updated", entityType: "project" } }
  );
  if (result.ok && isNew && result.data?.id) redirect(`/studio/website/portfolio/${result.data.id}?created=1`);
  return result;
}

export async function toggleProjectStatus(projectId: string): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(zId, projectId);
      if (!parsed.ok) return parsed;
      const { data: current, error } = await supabase.from("projects").select("id, title, status, slug").eq("id", parsed.data).maybeSingle();
      assertNoDbError(error, "load project");
      if (!current) return { ok: false, error: "This project no longer exists." };
      const status = current.status === "published" ? "draft" : "published";
      const { error: updateError } = await supabase.from("projects").update({ status }).eq("id", parsed.data);
      assertNoDbError(updateError, "update project status");
      updateTag(CONTENT_TAGS.projects);
      notifyIndexNow(indexNowPaths.project(current.slug as string));
      return {
        ok: true,
        message: status === "published" ? "Project published" : "Project moved to drafts",
        entityId: parsed.data,
        summary: `${status === "published" ? "Published" : "Unpublished"} portfolio project “${current.title}”`,
      };
    },
    { activity: { action: "portfolio.status_changed", entityType: "project" } }
  );
}

export async function toggleProjectFeatured(projectId: string): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const parsed = parse(zId, projectId);
    if (!parsed.ok) return parsed;
    const { data: current, error } = await supabase.from("projects").select("is_featured, status").eq("id", parsed.data).maybeSingle();
    assertNoDbError(error, "load project");
    if (!current) return { ok: false, error: "This project no longer exists." };
    const { error: updateError } = await supabase.from("projects").update({ is_featured: !current.is_featured }).eq("id", parsed.data);
    assertNoDbError(updateError, "update project");
    updateTag(CONTENT_TAGS.projects);
    if (current.status === "published") notifyIndexNow(["/projects", "/"]);
    return { ok: true, message: current.is_featured ? "Removed from featured" : "Marked as featured" };
  });
}

export async function moveProject(projectId: string, direction: "up" | "down"): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const parsed = parse(z.object({ id: zId, direction: z.enum(["up", "down"]) }), { id: projectId, direction });
    if (!parsed.ok) return parsed;
    const outcome = await moveInOrder(supabase, "projects", parsed.data.id, parsed.data.direction);
    if (outcome === "missing") return { ok: false, error: "This project no longer exists." };
    if (outcome === "moved") {
      updateTag(CONTENT_TAGS.projects);
      notifyIndexNow(["/projects", "/"]);
    }
    return { ok: true };
  });
}

/** Deletes a project (gallery rows cascade) and returns to the list. */
export async function deleteProject(projectId: string): Promise<ActionResult> {
  const result = await withAdmin(
    async ({ supabase }) => {
      const parsed = parse(zId, projectId);
      if (!parsed.ok) return parsed;
      const { data, error } = await supabase.from("projects").delete().eq("id", parsed.data).select("title, slug, status").maybeSingle();
      assertNoDbError(error, "delete project");
      if (!data) return { ok: false, error: "This project no longer exists." };
      updateTag(CONTENT_TAGS.projects);
      if (data.status === "published") notifyIndexNow(indexNowPaths.project(data.slug as string));
      return { ok: true, message: "Project deleted", entityId: parsed.data, summary: `Deleted portfolio project “${data.title}”` };
    },
    { activity: { action: "portfolio.deleted", entityType: "project" }, refresh: false }
  );
  if (result.ok) redirect("/studio/website/portfolio?deleted=1");
  return result;
}

// ---------------------------------------------------------------------------
// Gallery (project_images)
// ---------------------------------------------------------------------------
const imageFields = {
  alt: zNullableText(300),
  caption: zNullableText(500),
};

/** A gallery change updates the project's case study page, if it is public. */
async function notifyProjectPage(supabase: SupabaseClient, projectId: string) {
  const { data } = await supabase.from("projects").select("slug, status").eq("id", projectId).maybeSingle();
  if (data?.status === "published") notifyIndexNow([`/projects/${data.slug as string}`]);
}

export async function addProjectImage(_prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(async ({ supabase }) => {
    const parsed = parse(z.object({ project_id: zId, url: zRequiredImageUrl, ...imageFields }), formToObject(formData));
    if (!parsed.ok) return parsed;
    const { project_id } = parsed.data;

    const { count, error: countError } = await supabase
      .from("project_images")
      .select("id", { count: "exact", head: true })
      .eq("project_id", project_id);
    assertNoDbError(countError, "count gallery images");
    if ((count ?? 0) >= MAX_GALLERY_IMAGES) return { ok: false, error: `A gallery can hold up to ${MAX_GALLERY_IMAGES} images.` };

    const display_order = await nextDisplayOrder(supabase, "project_images", { column: "project_id", value: project_id });
    const { error } = await supabase.from("project_images").insert({ ...parsed.data, display_order });
    assertNoDbError(error, "add gallery image");
    updateTag(CONTENT_TAGS.projects);
    await notifyProjectPage(supabase, project_id);
    return { ok: true, message: "Image added to the gallery" };
  });
}

export async function updateProjectImage(_prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(async ({ supabase }) => {
    const parsed = parse(z.object({ id: zId, ...imageFields }), formToObject(formData));
    if (!parsed.ok) return parsed;
    const { id, ...values } = parsed.data;
    const { data, error } = await supabase.from("project_images").update(values).eq("id", id).select("id, project_id").maybeSingle();
    assertNoDbError(error, "update gallery image");
    if (!data) return { ok: false, error: "This image no longer exists." };
    updateTag(CONTENT_TAGS.projects);
    await notifyProjectPage(supabase, data.project_id as string);
    return { ok: true, message: "Image details saved" };
  });
}

export async function moveProjectImage(imageId: string, direction: "up" | "down"): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const parsed = parse(z.object({ id: zId, direction: z.enum(["up", "down"]) }), { id: imageId, direction });
    if (!parsed.ok) return parsed;
    const { data: image, error } = await supabase.from("project_images").select("project_id").eq("id", parsed.data.id).maybeSingle();
    assertNoDbError(error, "load gallery image");
    if (!image) return { ok: false, error: "This image no longer exists." };
    const outcome = await moveInOrder(supabase, "project_images", parsed.data.id, parsed.data.direction, {
      column: "project_id",
      value: image.project_id as string,
    });
    if (outcome === "moved") {
      updateTag(CONTENT_TAGS.projects);
      await notifyProjectPage(supabase, image.project_id as string);
    }
    return { ok: true };
  });
}

/** Removes the image from the gallery (the file stays in the media bucket). */
export async function deleteProjectImage(imageId: string): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const parsed = parse(zId, imageId);
    if (!parsed.ok) return parsed;
    const { data: removed, error } = await supabase.from("project_images").delete().eq("id", parsed.data).select("project_id").maybeSingle();
    assertNoDbError(error, "delete gallery image");
    updateTag(CONTENT_TAGS.projects);
    if (removed) await notifyProjectPage(supabase, removed.project_id as string);
    return { ok: true, message: "Image removed from the gallery" };
  });
}
