import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { assertNoDbError } from "@/lib/studio/action";
import { getBlogPost, listBlogCategories, listBlogPosts, listBlogTags, slugTaken, type PostTab } from "@/lib/studio/queries/cms-content";
import { syncPostTags } from "@/lib/studio/blog/shared";
import { STUDIO_MEDIA_BUCKET } from "@/lib/studio/storage";
import { acquireLease, rateLimit, releaseLease } from "@/lib/security/rate-limit";
import { fetchUrl } from "@/lib/audit/net";
import { getPublishedPosts, getPublishedServices, getPublishedTools } from "@/lib/content/public";
import { seoFor } from "@/data/seoKeywords";
import { compressorSizes } from "@/data/toolGuides";
import { COVER_MAX_BYTES, COVER_UPLOADS_PER_DAY, DAILY_WINDOW_MS } from "../config";
import { ToolError, type BlogStore, type FullPostRow, type PostRow, type SitePage } from "./service";

/**
 * BlogStore for the live site: Studio's own loaders (listBlogPosts,
 * getBlogPost, slugTaken, listBlogCategories/Tags) and tag sync
 * (syncPostTags), the service-role client (server-side only), the shared
 * rate limiter and leases, the audit's guarded fetch for image downloads,
 * and the public content fetchers for list_site_pages.
 */
const TAB: Record<string, PostTab> = { all: "all", draft: "drafts", scheduled: "scheduled", published: "published" };

/** Pages that aren't tools or posts, in the order an agent would want them. */
const STATIC_PAGES: { path: string; type: SitePage["type"] }[] = [
  { path: "/services", type: "service" },
  { path: "/services/nextjs-development", type: "service" },
  { path: "/services/saas-mvp-development", type: "service" },
  { path: "/web-developer-cebu", type: "service" },
  { path: "/hire-filipino-web-developer", type: "service" },
  { path: "/", type: "page" },
  { path: "/about", type: "page" },
  { path: "/projects", type: "page" },
  { path: "/tools", type: "page" },
  { path: "/news", type: "page" },
  { path: "/contact", type: "page" },
];

type CategoryRef = { id: string; name: string; slug: string };

export function createSupabaseBlogStore(siteOrigin: string, db: SupabaseClient = getSupabaseAdmin()): BlogStore {
  const categoriesById = async (): Promise<Map<string, CategoryRef>> => {
    const { data, error } = await db.from("blog_categories").select("id, name, slug");
    assertNoDbError(error, "load categories");
    return new Map(((data ?? []) as CategoryRef[]).map((c) => [c.id, c]));
  };

  return {
    async listPosts({ state, categoryId, agentOnly, page, pageSize }) {
      const result = await listBlogPosts(db, { tab: TAB[state] ?? "all", category: categoryId, agentOnly, page, pageSize });
      const postIds = result.rows.map((r) => r.id);
      const [extra, categories] = await Promise.all([
        postIds.length
          ? db.from("blog_posts").select("id, cover_image_url, blog_post_tags(blog_tags(name))").in("id", postIds)
          : Promise.resolve({ data: [], error: null }),
        categoriesById(),
      ]);
      assertNoDbError(extra.error, "load post details");
      type TagRef = { blog_tags: { name: string } | { name: string }[] | null };
      const details = new Map(
        ((extra.data ?? []) as { id: string; cover_image_url: string | null; blog_post_tags: TagRef[] | null }[]).map((d) => [
          d.id,
          {
            cover: d.cover_image_url,
            tags: (d.blog_post_tags ?? [])
              .flatMap((t) => (Array.isArray(t.blog_tags) ? t.blog_tags : t.blog_tags ? [t.blog_tags] : []))
              .map((t) => t.name)
              .sort((a, b) => a.localeCompare(b)),
          },
        ])
      );
      const rows: PostRow[] = result.rows.map((r) => ({
        id: r.id,
        title: r.title,
        slug: r.slug,
        status: r.status,
        published_at: r.published_at,
        category: r.category_id ? (categories.get(r.category_id) ?? null) : null,
        tags: details.get(r.id)?.tags ?? [],
        cover_image_url: details.get(r.id)?.cover ?? null,
        updated_at: r.updated_at,
        agent: r.agent,
      }));
      return { rows, total: result.total };
    },

    async getPost(ref) {
      let id: string | null = "id" in ref ? ref.id : null;
      if (!id) {
        const { data, error } = await db.from("blog_posts").select("id").eq("slug", (ref as { slug: string }).slug).maybeSingle();
        assertNoDbError(error, "find post");
        id = (data as { id: string } | null)?.id ?? null;
        if (!id) return null;
      }
      const [record, categories] = await Promise.all([getBlogPost(db, id), categoriesById()]);
      if (!record) return null;
      const { post, tags, agent } = record;
      const row: FullPostRow = {
        id: post.id,
        title: post.title,
        slug: post.slug,
        status: post.status,
        published_at: post.published_at,
        category: post.category_id ? (categories.get(post.category_id) ?? null) : null,
        tags,
        cover_image_url: post.cover_image_url,
        updated_at: post.updated_at,
        agent,
        excerpt: post.excerpt,
        content: post.content,
        seo_title: post.seo_title,
        seo_description: post.seo_description,
        author_name: post.author_name,
        reading_time_minutes: post.reading_time_minutes,
        is_featured: post.is_featured,
      };
      return row;
    },

    async listCategories() {
      return (await listBlogCategories(db)).map((c) => ({ id: c.id, name: c.name, slug: c.slug, description: c.description ?? null, post_count: c.post_count }));
    },

    async listTags() {
      return (await listBlogTags(db)).map((t) => ({ name: t.name, slug: t.slug, post_count: t.post_count }));
    },

    slugTaken: (slug, exceptId) => slugTaken(db, "blog_posts", slug, exceptId),

    async listTitles() {
      const { data, error } = await db.from("blog_posts").select("id, title, slug");
      assertNoDbError(error, "load titles");
      return (data ?? []) as { id: string; title: string; slug: string }[];
    },

    async agentCreatesSince(userId, sinceIso) {
      const { data, error } = await db
        .from("blog_post_origins")
        .select("created_at")
        .eq("created_by", userId)
        .gte("created_at", sinceIso)
        .order("created_at", { ascending: true });
      assertNoDbError(error, "count agent posts");
      return ((data ?? []) as { created_at: string }[]).map((r) => r.created_at);
    },

    async withCreateLock(userId, fn) {
      const key = `mcp-create:${userId}`;
      let held = false;
      for (let i = 0; i < 20 && !held; i++) {
        held = await acquireLease(key, 30);
        if (!held) await new Promise((r) => setTimeout(r, 250));
      }
      if (!held) throw new ToolError("Another post is being created right now. Try again in a few seconds.");
      try {
        return await fn();
      } finally {
        await releaseLease(key).catch(() => undefined);
      }
    },

    async insertPost(values) {
      const { data, error } = await db.from("blog_posts").insert(values).select("id").single();
      assertNoDbError(error, "create post");
      return (data as { id: string }).id;
    },

    async updatePostIfEditable(id, values, editableAfterIso) {
      const { data, error } = await db
        .from("blog_posts")
        .update(values)
        .eq("id", id)
        .or(`status.eq.draft,published_at.gt."${editableAfterIso}"`)
        .select("id");
      assertNoDbError(error, "update post");
      return (data ?? []).length === 1;
    },

    async deletePost(id) {
      const { error } = await db.from("blog_posts").delete().eq("id", id);
      assertNoDbError(error, "undo create");
    },

    syncTags: (postId, names) => syncPostTags(db, postId, names),

    async insertOrigin({ postId, userId, clientId, clientName }) {
      const { error } = await db
        .from("blog_post_origins")
        .insert({ post_id: postId, created_by: userId, client_id: clientId, client_name: clientName.slice(0, 200) });
      assertNoDbError(error, "mark agent post");
    },

    async sitePages() {
      const [services, tools, posts] = await Promise.all([getPublishedServices(), getPublishedTools(), getPublishedPosts()]);
      const page = (path: string, type: SitePage["type"], title: string, description?: string): SitePage => ({
        type,
        title,
        path,
        url: path === "/" ? `${siteOrigin}/` : `${siteOrigin}${path}`,
        ...(description ? { description } : {}),
      });
      const out: SitePage[] = [];
      for (const { path, type } of STATIC_PAGES) {
        const seo = seoFor(path);
        let description = seo?.description;
        if (path === "/services" && services.length) description = `${description ? `${description} ` : ""}Services: ${services.map((s) => s.title).join(", ")}.`;
        out.push(page(path, type, seo?.title ?? path, description));
      }
      for (const tool of tools.filter((t) => !t.url)) {
        const path = `/tools/${tool.slug}`;
        const seo = seoFor(path);
        out.push(page(path, "tool", seo?.title ?? tool.name, seo?.hubLine ?? tool.description));
      }
      if (tools.some((t) => t.slug === "image-compressor" && !t.url)) {
        for (const size of compressorSizes) out.push(page(size.guide.route, "tool", seoFor(size.guide.route)?.title ?? size.guide.title));
      }
      for (const post of posts) out.push(page(`/news/${post.slug}`, "post", post.seoTitle ?? post.title, post.excerpt));
      return out;
    },

    async fetchImage(url) {
      const res = await fetchUrl(url, {
        binary: true,
        maxBytes: COVER_MAX_BYTES,
        timeoutMs: 20_000,
        headers: { accept: "image/webp,image/png,image/jpeg;q=0.9,*/*;q=0.5", "accept-encoding": "identity" },
      });
      if (!res.ok) return { ok: false, error: res.error ?? "The request failed." };
      if (res.status !== 200) return { ok: false, error: `the server answered HTTP ${res.status}.` };
      if (res.truncated || (res.bytes?.length ?? 0) > COVER_MAX_BYTES) return { ok: false, error: "the image is larger than 5 MB." };
      return { ok: true, bytes: res.bytes ?? new Uint8Array() };
    },

    async uploadCover(path, bytes, contentType) {
      const bucket = db.storage.from(STUDIO_MEDIA_BUCKET);
      const { error } = await bucket.upload(path, bytes, { contentType, cacheControl: "31536000", upsert: false });
      if (error) throw new Error(`Cover upload failed: ${error.message}`);
      return bucket.getPublicUrl(path).data.publicUrl;
    },

    async allowCoverUpload(userId) {
      return (await rateLimit(`mcp-cover:${userId}`, COVER_UPLOADS_PER_DAY, DAILY_WINDOW_MS)).ok;
    },
  };
}
