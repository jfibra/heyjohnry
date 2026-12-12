"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { withAdmin, parse, assertNoDbError, formToObject } from "@/lib/studio/action";
import type { ActionResult, FormState } from "@/lib/studio/form-state";
import { CONTENT_TAGS } from "@/lib/content/tags";
import { notifyIndexNow } from "@/lib/indexnow-content";
import { slugify } from "@/components/studio/cms/portfolio/slug";
import { slugTaken, zId, zNullableText, zNullableUuid, zOptionalId, zOptionalSlug, zRequired } from "@/lib/studio/queries/cms-content";

const categorySchema = z.object({
  id: zOptionalId,
  name: zRequired("Name", 80),
  slug: zOptionalSlug,
  description: zNullableText(300),
});

async function nameTaken(
  supabase: SupabaseClient,
  table: "blog_categories" | "blog_tags",
  name: string,
  exceptId?: string
) {
  let query = supabase.from(table).select("id").ilike("name", name.replace(/[\\%_]/g, (c) => `\\${c}`)).limit(1);
  if (exceptId) query = query.neq("id", exceptId);
  const { data, error } = await query;
  assertNoDbError(error, "check name");
  return (data ?? []).length > 0;
}

export async function saveCategory(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = formToObject(formData);
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(categorySchema, raw);
      if (!parsed.ok) return parsed;
      const { id, name, description } = parsed.data;
      const slug = parsed.data.slug ?? slugify(name);
      if (!slug) return { ok: false, error: "Add a slug (letters or numbers).", fieldErrors: { slug: ["Required"] } };
      if (await nameTaken(supabase, "blog_categories", name, id)) {
        return { ok: false, error: "A category with that name already exists.", fieldErrors: { name: ["Already exists"] } };
      }
      if (await slugTaken(supabase, "blog_categories", slug, id)) {
        return { ok: false, error: "Another category already uses that slug.", fieldErrors: { slug: ["Already in use"] } };
      }

      let savedId: string;
      if (id) {
        const { data, error } = await supabase.from("blog_categories").update({ name, slug, description }).eq("id", id).select("id").maybeSingle();
        assertNoDbError(error, "update category");
        if (!data) return { ok: false, error: "This category no longer exists." };
        savedId = id;
      } else {
        const { data, error } = await supabase.from("blog_categories").insert({ name, slug, description }).select("id").single();
        assertNoDbError(error, "create category");
        savedId = data!.id as string;
      }
      updateTag(CONTENT_TAGS.posts);
      notifyIndexNow(["/news"]);
      return { ok: true, message: id ? "Category saved" : "Category created", entityId: savedId, summary: `${id ? "Updated" : "Created"} blog category “${name}”` };
    },
    { activity: { action: raw.id ? "blog.category_updated" : "blog.category_created", entityType: "blog_category" } }
  );
}

/**
 * Deletes a category. Categories with posts must have them moved to another
 * category first (reassign_to), so no post silently loses its category.
 */
export async function deleteCategory(_prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(z.object({ id: zId, reassign_to: zNullableUuid("Choose a category to move the posts to") }), formToObject(formData));
      if (!parsed.ok) return parsed;
      const { id, reassign_to } = parsed.data;

      const { data: category, error } = await supabase.from("blog_categories").select("name").eq("id", id).maybeSingle();
      assertNoDbError(error, "load category");
      if (!category) return { ok: false, error: "This category no longer exists." };

      const { count, error: countError } = await supabase.from("blog_posts").select("id", { count: "exact", head: true }).eq("category_id", id);
      assertNoDbError(countError, "count posts");
      const postCount = count ?? 0;

      let target: string | null = null;
      if (postCount > 0) {
        if (!reassign_to || reassign_to === id) {
          return {
            ok: false,
            error: `“${category.name}” is used by ${postCount} post${postCount === 1 ? "" : "s"}. Choose a category to move them to.`,
            fieldErrors: { reassign_to: ["Required while posts use this category"] },
          };
        }
        const { data: other, error: otherError } = await supabase.from("blog_categories").select("name").eq("id", reassign_to).maybeSingle();
        assertNoDbError(otherError, "load category");
        if (!other) return { ok: false, error: "The category to move posts to no longer exists.", fieldErrors: { reassign_to: ["Choose another category"] } };
        const { error: moveError } = await supabase.from("blog_posts").update({ category_id: reassign_to }).eq("category_id", id);
        assertNoDbError(moveError, "move posts");
        target = other.name as string;
      }

      const { error: deleteError } = await supabase.from("blog_categories").delete().eq("id", id);
      assertNoDbError(deleteError, "delete category");
      updateTag(CONTENT_TAGS.posts);
      notifyIndexNow(["/news"]);
      const summary = target
        ? `Deleted blog category “${category.name}” and moved ${postCount} post${postCount === 1 ? "" : "s"} to “${target}”`
        : `Deleted blog category “${category.name}”`;
      return { ok: true, message: "Category deleted", entityId: id, summary };
    },
    { activity: { action: "blog.category_deleted", entityType: "blog_category" } }
  );
}

const tagSchema = z.object({
  id: zOptionalId,
  name: zRequired("Name", 60),
  slug: zOptionalSlug,
});

export async function saveTag(_prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(async ({ supabase }) => {
    const parsed = parse(tagSchema, formToObject(formData));
    if (!parsed.ok) return parsed;
    const { id, name } = parsed.data;
    const slug = parsed.data.slug ?? slugify(name, 60);
    if (!slug) return { ok: false, error: "Add a slug (letters or numbers).", fieldErrors: { slug: ["Required"] } };
    if (await nameTaken(supabase, "blog_tags", name, id)) {
      return { ok: false, error: "A tag with that name already exists.", fieldErrors: { name: ["Already exists"] } };
    }
    if (await slugTaken(supabase, "blog_tags", slug, id)) {
      return { ok: false, error: "Another tag already uses that slug.", fieldErrors: { slug: ["Already in use"] } };
    }
    if (id) {
      const { data, error } = await supabase.from("blog_tags").update({ name, slug }).eq("id", id).select("id").maybeSingle();
      assertNoDbError(error, "update tag");
      if (!data) return { ok: false, error: "This tag no longer exists." };
    } else {
      const { error } = await supabase.from("blog_tags").insert({ name, slug });
      assertNoDbError(error, "create tag");
    }
    updateTag(CONTENT_TAGS.posts);
    notifyIndexNow(["/news"]);
    return { ok: true, message: id ? "Tag saved" : "Tag created" };
  });
}

/** Deletes a tag; it is removed from every post that used it. */
export async function deleteTag(tagId: string): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(zId, tagId);
      if (!parsed.ok) return parsed;
      const { data, error } = await supabase.from("blog_tags").delete().eq("id", parsed.data).select("name").maybeSingle();
      assertNoDbError(error, "delete tag");
      if (!data) return { ok: false, error: "This tag no longer exists." };
      updateTag(CONTENT_TAGS.posts);
      notifyIndexNow(["/news"]);
      return { ok: true, message: "Tag deleted", entityId: parsed.data, summary: `Deleted blog tag “${data.name}”` };
    },
    { activity: { action: "blog.tag_deleted", entityType: "blog_tag" } }
  );
}
