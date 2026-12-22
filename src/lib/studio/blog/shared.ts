import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ActionError, assertNoDbError } from "@/lib/studio/action";
import { slugify } from "@/components/studio/cms/portfolio/slug";

/**
 * Blog data steps shared by Studio's editor (website/blog/actions.ts) and the
 * MCP connector (src/lib/mcp/blog/supabase-store.ts). Kept out of the
 * "use server" actions file, where every export would become an endpoint.
 */

/** Links the post to the named tags, creating missing blog_tags rows. */
export async function syncPostTags(supabase: SupabaseClient, postId: string, names: string[]) {
  const wanted = new Map<string, string>(); // slug -> name
  for (const name of names) {
    const slug = slugify(name, 60);
    if (!slug) throw new ActionError(`The tag “${name}” needs at least one letter or number.`);
    if (!wanted.has(slug)) wanted.set(slug, name);
  }

  const tagIds: string[] = [];
  if (wanted.size) {
    const slugs = [...wanted.keys()];
    const { data: bySlug, error } = await supabase.from("blog_tags").select("id, name, slug").in("slug", slugs);
    assertNoDbError(error, "load tags");
    const found = new Map(((bySlug ?? []) as { id: string; slug: string }[]).map((t) => [t.slug, t.id]));

    const missing = slugs.filter((slug) => !found.has(slug));
    if (missing.length) {
      // A tag renamed in Taxonomy may keep the same name under a different slug.
      const { data: byName, error: nameError } = await supabase
        .from("blog_tags")
        .select("id, name")
        .in("name", missing.map((slug) => wanted.get(slug)!));
      assertNoDbError(nameError, "load tags");
      const nameToId = new Map(((byName ?? []) as { id: string; name: string }[]).map((t) => [t.name, t.id]));
      const toInsert: { name: string; slug: string }[] = [];
      for (const slug of missing) {
        const sameName = nameToId.get(wanted.get(slug)!);
        if (sameName) found.set(slug, sameName);
        else toInsert.push({ name: wanted.get(slug)!, slug });
      }
      if (toInsert.length) {
        const { data: created, error: insertError } = await supabase.from("blog_tags").insert(toInsert).select("id, slug");
        assertNoDbError(insertError, "create tags");
        for (const t of (created ?? []) as { id: string; slug: string }[]) found.set(t.slug, t.id);
      }
    }
    for (const slug of slugs) {
      const tagId = found.get(slug);
      if (tagId && !tagIds.includes(tagId)) tagIds.push(tagId);
    }
  }

  const { data: current, error: currentError } = await supabase.from("blog_post_tags").select("tag_id").eq("post_id", postId);
  assertNoDbError(currentError, "load post tags");
  const currentIds = new Set(((current ?? []) as { tag_id: string }[]).map((r) => r.tag_id));
  const keep = new Set(tagIds);
  const toRemove = [...currentIds].filter((tagId) => !keep.has(tagId));
  const toAdd = tagIds.filter((tagId) => !currentIds.has(tagId));

  if (toRemove.length) {
    const { error } = await supabase.from("blog_post_tags").delete().eq("post_id", postId).in("tag_id", toRemove);
    assertNoDbError(error, "remove post tags");
  }
  if (toAdd.length) {
    const { error } = await supabase.from("blog_post_tags").insert(toAdd.map((tag_id) => ({ post_id: postId, tag_id })));
    assertNoDbError(error, "add post tags");
  }
}

/**
 * Saving or unpublishing a post in Studio locks it for the MCP connector: an
 * agent can no longer change a post a person has worked on. Only posts an
 * agent created have a blog_post_origins row; for the rest this is a no-op.
 * Runs before the post is written, so a failure stops the save.
 */
export async function lockAgentPost(supabase: SupabaseClient, postId: string): Promise<void> {
  const { error } = await supabase
    .from("blog_post_origins")
    .update({ locked_at: new Date().toISOString() })
    .eq("post_id", postId)
    .is("locked_at", null);
  assertNoDbError(error, "lock agent post");
}
