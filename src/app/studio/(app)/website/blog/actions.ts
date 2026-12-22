"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { withAdmin, parse, assertNoDbError, formToObject } from "@/lib/studio/action";
import type { ActionResult, FormState } from "@/lib/studio/form-state";
import { fromLocalDateTime } from "@/lib/studio/date-range";
import { formatDateTime } from "@/lib/studio/format";
import { CONTENT_TAGS } from "@/lib/content/tags";
import { indexNowPaths, notifyIndexNow } from "@/lib/indexnow-content";
import { readingMinutes } from "@/components/content/Markdown";
import { lockAgentPost, syncPostTags } from "@/lib/studio/blog/shared";
import { POST_LIMITS } from "@/lib/studio/blog/limits";
import { slugify } from "@/components/studio/cms/portfolio/slug";
import {
  slugTaken,
  zBool,
  zId,
  zList,
  zNullableInt,
  zNullableText,
  zNullableUrl,
  zNullableUuid,
  zOptionalId,
  zRequired,
  zSlug,
  zText,
} from "@/lib/studio/queries/cms-content";

const POST_INTENTS = ["draft", "publish", "schedule"] as const;

const postSchema = z.object({
  id: zOptionalId,
  title: zRequired("Title", POST_LIMITS.title),
  slug: zSlug,
  excerpt: zText(POST_LIMITS.excerpt),
  content: zText(POST_LIMITS.content),
  cover_image_url: zNullableUrl(),
  category_id: zNullableUuid("Choose a category from the list"),
  tags: zList(POST_LIMITS.tags, POST_LIMITS.tagLength, { label: "tag", unique: true }),
  author_name: zRequired("Author", POST_LIMITS.author),
  is_featured: zBool,
  reading_time_minutes: zNullableInt(1, 240, "Reading time"),
  seo_title: zNullableText(POST_LIMITS.seoTitle),
  seo_description: zNullableText(POST_LIMITS.seoDescription),
  intent: z.enum(POST_INTENTS, { error: "Unknown action" }),
  scheduled_at: zNullableText(40),
});

/**
 * Create or update a blog post. `intent` comes from the clicked button:
 *   draft    -> status draft (hidden from the site)
 *   publish  -> live now (keeps the original date when it is already live)
 *   schedule -> published with a future published_at; the public RLS policy
 *               hides it until that moment.
 */
export async function savePost(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = formToObject(formData);
  const isNew = !raw.id;
  const activityAction = isNew ? "blog.created" : raw.intent === "publish" ? "blog.published" : raw.intent === "schedule" ? "blog.scheduled" : "blog.updated";

  const result = await withAdmin<{ id: string }>(
    async ({ supabase }) => {
      const parsed = parse(postSchema, raw);
      if (!parsed.ok) return parsed;
      const { id, tags, intent, scheduled_at, reading_time_minutes, ...fields } = parsed.data;
      const now = new Date();

      const badTag = tags.find((name) => !slugify(name, POST_LIMITS.tagLength));
      if (badTag) return { ok: false, error: `The tag “${badTag}” needs at least one letter or number.`, fieldErrors: { tags: ["Invalid tag"] } };
      if (await slugTaken(supabase, "blog_posts", fields.slug, id)) {
        return { ok: false, error: "Another post already uses that slug.", fieldErrors: { slug: ["Already used by another post"] } };
      }
      if (fields.category_id) {
        const { data: category, error } = await supabase.from("blog_categories").select("id").eq("id", fields.category_id).maybeSingle();
        assertNoDbError(error, "check category");
        if (!category) return { ok: false, error: "That category no longer exists.", fieldErrors: { category_id: ["Choose another category"] } };
      }

      let existing: { status: string; published_at: string | null; slug: string } | null = null;
      if (id) {
        const { data, error } = await supabase.from("blog_posts").select("status, published_at, slug").eq("id", id).maybeSingle();
        assertNoDbError(error, "load post");
        if (!data) return { ok: false, error: "This post no longer exists." };
        existing = data as { status: string; published_at: string | null; slug: string };
      }
      const wasLive = existing?.status === "published" && !!existing.published_at && new Date(existing.published_at) <= now;

      let status: "draft" | "published";
      let published_at: string | null;
      let message: string;
      if (intent === "schedule") {
        const iso = fromLocalDateTime(scheduled_at);
        if (!iso) return { ok: false, error: "Pick the date and time to publish.", fieldErrors: { scheduled_at: ["Pick a date and time"] } };
        if (new Date(iso).getTime() <= now.getTime() + 60_000) {
          return {
            ok: false,
            error: "The scheduled time must be in the future. Use “Publish now” to publish immediately.",
            fieldErrors: { scheduled_at: ["Choose a future date and time"] },
          };
        }
        status = "published";
        published_at = iso;
        message = `Scheduled for ${formatDateTime(iso)}`;
      } else if (intent === "publish") {
        status = "published";
        published_at = wasLive ? existing!.published_at : now.toISOString();
        message = wasLive ? "Post updated" : "Post published";
      } else {
        status = "draft";
        published_at = existing?.published_at ?? null;
        message = wasLive ? "Post unpublished and saved as a draft" : "Draft saved";
      }

      const values = {
        ...fields,
        status,
        published_at,
        reading_time_minutes: reading_time_minutes ?? Math.min(240, readingMinutes(fields.content)),
      };

      let postId: string;
      if (id) {
        await lockAgentPost(supabase, id);
        const { error } = await supabase.from("blog_posts").update(values).eq("id", id);
        assertNoDbError(error, "update post");
        postId = id;
      } else {
        const { data, error } = await supabase.from("blog_posts").insert(values).select("id").single();
        assertNoDbError(error, "create post");
        postId = data!.id as string;
      }

      await syncPostTags(supabase, postId, tags);
      updateTag(CONTENT_TAGS.posts);
      // Live now, or was live and is now a draft / rescheduled: tell search
      // engines. Drafts and future-scheduled posts are not public yet (the
      // health cron submits scheduled posts when they go live).
      const liveNow = status === "published" && !!published_at && new Date(published_at) <= now;
      if (liveNow || wasLive) notifyIndexNow(indexNowPaths.post(fields.slug, wasLive ? existing?.slug : null));
      return {
        ok: true,
        message,
        data: { id: postId },
        entityId: postId,
        summary: `${message}: “${fields.title}”`,
      };
    },
    { activity: { action: activityAction, entityType: "blog_post" } }
  );
  if (result.ok && isNew && result.data?.id) redirect(`/studio/website/blog/${result.data.id}?created=1`);
  return result;
}

/** Published with a publish time that has passed (scheduled posts are not public yet). */
function isLivePost(row: { status: string; published_at: string | null }): boolean {
  return row.status === "published" && !!row.published_at && new Date(row.published_at) <= new Date();
}

export async function togglePostFeatured(postId: string): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const parsed = parse(zId, postId);
    if (!parsed.ok) return parsed;
    const { data: current, error } = await supabase.from("blog_posts").select("is_featured, status, published_at").eq("id", parsed.data).maybeSingle();
    assertNoDbError(error, "load post");
    if (!current) return { ok: false, error: "This post no longer exists." };
    const { error: updateError } = await supabase.from("blog_posts").update({ is_featured: !current.is_featured }).eq("id", parsed.data);
    assertNoDbError(updateError, "update post");
    updateTag(CONTENT_TAGS.posts);
    if (isLivePost(current)) notifyIndexNow(["/news", "/"]);
    return { ok: true, message: current.is_featured ? "Removed from featured" : "Marked as featured" };
  });
}

/** Moves a live or scheduled post back to drafts. */
export async function unpublishPost(postId: string): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(zId, postId);
      if (!parsed.ok) return parsed;
      const { data: before, error: readError } = await supabase.from("blog_posts").select("status, published_at, slug").eq("id", parsed.data).maybeSingle();
      assertNoDbError(readError, "load post");
      await lockAgentPost(supabase, parsed.data);
      const { data, error } = await supabase.from("blog_posts").update({ status: "draft" }).eq("id", parsed.data).select("title").maybeSingle();
      assertNoDbError(error, "unpublish post");
      if (!data) return { ok: false, error: "This post no longer exists." };
      updateTag(CONTENT_TAGS.posts);
      // The page is gone now; IndexNow accepts removed URLs so engines drop them.
      if (before && isLivePost(before)) notifyIndexNow(indexNowPaths.post(before.slug));
      return { ok: true, message: "Moved to drafts", entityId: parsed.data, summary: `Unpublished blog post “${data.title}”` };
    },
    { activity: { action: "blog.unpublished", entityType: "blog_post" } }
  );
}

export async function deletePost(postId: string): Promise<ActionResult> {
  const result = await withAdmin(
    async ({ supabase }) => {
      const parsed = parse(zId, postId);
      if (!parsed.ok) return parsed;
      const { data, error } = await supabase.from("blog_posts").delete().eq("id", parsed.data).select("title, slug, status, published_at").maybeSingle();
      assertNoDbError(error, "delete post");
      if (!data) return { ok: false, error: "This post no longer exists." };
      updateTag(CONTENT_TAGS.posts);
      if (isLivePost(data)) notifyIndexNow(indexNowPaths.post(data.slug));
      return { ok: true, message: "Post deleted", entityId: parsed.data, summary: `Deleted blog post “${data.title}”` };
    },
    { activity: { action: "blog.deleted", entityType: "blog_post" }, refresh: false }
  );
  if (result.ok) redirect("/studio/website/blog?deleted=1");
  return result;
}
