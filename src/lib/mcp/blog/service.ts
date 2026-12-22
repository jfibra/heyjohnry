/**
 * What the connector's blog tools do, behind a BlogStore (supabase-store.ts
 * in the app, an in-memory one in tests). Every guardrail lives here:
 *
 * - status is only ever draft or scheduled (published with publish_at at
 *   least an hour ahead); nothing publishes now, unpublishes or deletes;
 * - update_post only touches posts an agent created, not locked by an edit
 *   in Studio, while they are drafts or more than an hour from going live;
 * - at most DAILY_CREATE_LIMIT creates per administrator in 24 hours;
 * - no duplicate titles or slugs;
 * - Markdown only (no raw HTML, no javascript:/data: links), and covers
 *   only from Studio's storage or the site itself.
 */
import { z } from "zod";
import {
  COVER_MAX_BASE64_BYTES,
  COVER_MAX_BYTES,
  DAILY_CREATE_LIMIT,
  DAILY_WINDOW_MS,
  LIST_PAGE_SIZE_MAX,
  SCHEDULE_MIN_LEAD_MS,
} from "../config.ts";
import { POST_LIMITS } from "../../studio/blog/limits.ts";
import { SLUG_PATTERN, slugify } from "../../../components/studio/cms/portfolio/slug.ts";
import { postState, type PostState } from "../../../components/studio/cms/blog/state.ts";
import { readingMinutes } from "../../content/reading.ts";
import {
  COVER_EXT,
  COVER_FOLDER,
  COVER_MIME,
  checkCoverBytes,
  checkCoverUrl,
  checkPublishAt,
  decodeBase64Image,
  externalImages,
  findRawHtml,
  findUnsafeLink,
  normalizeTitle,
  startsWithH1,
} from "./rules.ts";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
export interface AgentContext {
  userId: string;
  email: string;
  clientId: string;
  clientName: string;
  grantId: string;
}

export interface AgentInfo {
  created_by: string | null;
  client_name: string | null;
  created_at: string;
  locked_at: string | null;
}

export interface PostRow {
  id: string;
  title: string;
  slug: string;
  status: string;
  published_at: string | null;
  category: { id: string; name: string; slug: string } | null;
  tags: string[];
  cover_image_url: string | null;
  updated_at: string;
  agent: AgentInfo | null;
}

export interface FullPostRow extends PostRow {
  excerpt: string;
  content: string;
  seo_title: string | null;
  seo_description: string | null;
  author_name: string;
  reading_time_minutes: number | null;
  is_featured: boolean;
}

export interface CategoryRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  post_count: number;
}

export interface TagRow {
  name: string;
  slug: string;
  post_count: number;
}

export interface SitePage {
  type: "page" | "service" | "tool" | "post";
  title: string;
  path: string;
  url: string;
  description?: string;
}

/** The columns the connector writes. status/published_at follow Studio's model (scheduled = published + future date). */
export interface PostWrite {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  category_id: string;
  seo_title: string | null;
  seo_description: string | null;
  cover_image_url: string | null;
  status: "draft" | "published";
  published_at: string | null;
  reading_time_minutes: number;
}

export interface BlogStore {
  listPosts(q: { state: PostState | "all"; categoryId?: string; agentOnly?: boolean; page: number; pageSize: number }): Promise<{ rows: PostRow[]; total: number }>;
  getPost(ref: { id: string } | { slug: string }): Promise<FullPostRow | null>;
  listCategories(): Promise<CategoryRow[]>;
  listTags(): Promise<TagRow[]>;
  slugTaken(slug: string, exceptId?: string): Promise<boolean>;
  listTitles(): Promise<{ id: string; title: string; slug: string }[]>;
  /** created_at of every post this administrator's agents created since then, oldest first. */
  agentCreatesSince(userId: string, sinceIso: string): Promise<string[]>;
  /** Runs creates for one administrator one at a time, across server instances. */
  withCreateLock<T>(userId: string, fn: () => Promise<T>): Promise<T>;
  insertPost(values: PostWrite): Promise<string>;
  /** Updates only while the post is a draft or goes live after editableAfterIso; false when it no longer qualifies. */
  updatePostIfEditable(id: string, values: Partial<PostWrite>, editableAfterIso: string): Promise<boolean>;
  /** Only to undo a create that failed halfway. */
  deletePost(id: string): Promise<void>;
  syncTags(postId: string, names: string[]): Promise<void>;
  insertOrigin(origin: { postId: string; userId: string; clientId: string; clientName: string }): Promise<void>;
  sitePages(): Promise<SitePage[]>;
  fetchImage(url: string): Promise<{ ok: true; bytes: Uint8Array } | { ok: false; error: string }>;
  uploadCover(path: string, bytes: Uint8Array, contentType: string): Promise<string>;
  /** Counts one cover upload against the administrator's daily allowance. */
  allowCoverUpload(userId: string): Promise<boolean>;
}

export interface BlogDeps {
  store: BlogStore;
  /** https://heyjohnry.com: public and Studio links in results. */
  siteOrigin: string;
  /** The Supabase project's origin, for Studio storage URLs. */
  storageOrigin: string;
  now?: () => number;
  randomId?: () => string;
}

/** A refusal the agent should read and act on. Anything else is a server error. */
export class ToolError extends Error {}

const nowOf = (deps: BlogDeps) => (deps.now ? deps.now() : Date.now());

// ---------------------------------------------------------------------------
// Input schemas (also the tools' MCP input schemas)
// ---------------------------------------------------------------------------
const slugField = z
  .string()
  .trim()
  .toLowerCase()
  .max(POST_LIMITS.slug)
  .regex(SLUG_PATTERN, "Use lowercase letters, numbers and single hyphens, e.g. why-your-business-needs-a-website");

const postFields = {
  title: z.string().trim().min(1, "title is required").max(POST_LIMITS.title).describe("The post title, shown as the page's H1."),
  slug: slugField.optional().describe("URL slug, e.g. my-post becomes /news/my-post. Generated from the title when left out. Must be unique."),
  excerpt: z
    .string()
    .trim()
    .min(1, "excerpt is required")
    .max(POST_LIMITS.excerpt)
    .describe("One or two sentences for the blog list and as the default search description."),
  content: z
    .string()
    .min(1, "content is required")
    .max(POST_LIMITS.content)
    .describe(
      "The body in Markdown: ## and ### headings, paragraphs, lists, quotes, code blocks, links. No raw HTML; don't repeat the title as a # heading. <!-- comments --> are hidden on the site."
    ),
  category: z.string().trim().min(1).max(80).describe("A category slug or name from list_categories."),
  tags: z
    .array(z.string().trim().min(1).max(POST_LIMITS.tagLength))
    .max(POST_LIMITS.tags)
    .describe("Tag names. Reuse names from list_tags where they fit; new ones are created."),
  seo_title: z.string().trim().max(POST_LIMITS.seoTitle).describe("Search result title; aim for 60 characters or fewer."),
  seo_description: z.string().trim().max(POST_LIMITS.seoDescription).describe("Search result description; aim for 140 to 160 characters."),
  cover_image_url: z.string().trim().max(2048).describe("A URL returned by upload_cover_image, or a site path such as /blog/default.png."),
  status: z.enum(["draft", "scheduled"]).describe("draft (default) or scheduled. Publishing immediately isn't possible."),
  publish_at: z
    .string()
    .trim()
    .max(40)
    .describe("Required for scheduled: ISO 8601 with a time zone, at least 1 hour and at most 90 days ahead, e.g. 2026-12-24T09:00:00+08:00."),
};

export const createPostShape = {
  ...postFields,
  tags: postFields.tags.optional(),
  seo_title: postFields.seo_title.optional(),
  seo_description: postFields.seo_description.optional(),
  cover_image_url: postFields.cover_image_url.optional(),
  status: postFields.status.optional(),
  publish_at: postFields.publish_at.optional(),
};

export const updatePostShape = {
  id: z.uuid("id must be a post id from list_posts or create_post").describe("The post's id."),
  title: postFields.title.optional(),
  slug: postFields.slug,
  excerpt: postFields.excerpt.optional(),
  content: postFields.content.optional(),
  category: postFields.category.optional(),
  tags: postFields.tags.optional().describe("Replaces all of the post's tags."),
  seo_title: postFields.seo_title.nullable().optional().describe("null clears it."),
  seo_description: postFields.seo_description.nullable().optional().describe("null clears it."),
  cover_image_url: postFields.cover_image_url.nullable().optional().describe("null removes the cover."),
  status: postFields.status.optional().describe("draft or scheduled; leave out to keep the current one."),
  publish_at: postFields.publish_at.optional(),
};

export const listPostsShape = {
  status: z.enum(["all", "draft", "scheduled", "published"]).optional().describe("Default all."),
  category: z.string().trim().max(80).optional().describe("A category slug or name."),
  created_by_agent: z.boolean().optional().describe("true: only posts created through this connector."),
  page: z.number().int().min(1).max(1000).optional().describe("Default 1."),
  per_page: z.number().int().min(1).max(LIST_PAGE_SIZE_MAX).optional().describe(`Default 20, at most ${LIST_PAGE_SIZE_MAX}.`),
};

export const getPostShape = {
  id: z.uuid().optional().describe("The post's id."),
  slug: z.string().trim().max(POST_LIMITS.slug).optional().describe("Or its slug."),
};

export const uploadCoverShape = {
  image_url: z
    .string()
    .trim()
    .max(2048)
    .optional()
    .describe("A public http(s) link to a PNG, JPEG or WebP (e.g. a Canva export link). Downloaded straight away, so short-lived links work."),
  image_base64: z
    .string()
    .max(Math.ceil((COVER_MAX_BASE64_BYTES * 4) / 3) + 200)
    .optional()
    .describe("Or the image itself as base64 or a data: URL, up to 3 MB."),
};

function parseArgs<S extends z.ZodRawShape>(shape: S, args: unknown): z.infer<z.ZodObject<S>> {
  const parsed = z.strictObject(shape).safeParse(args ?? {});
  if (!parsed.success) {
    const issue = parsed.error.issues[0]!;
    throw new ToolError(`${issue.path.join(".") || "input"}: ${issue.message}`);
  }
  return parsed.data;
}

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------
function stateOf(row: { status: string; published_at: string | null }, now: number): PostState {
  return postState(row.status, row.published_at, now);
}

function agentCanEdit(row: PostRow, now: number): boolean {
  if (!row.agent || row.agent.locked_at) return false;
  const state = stateOf(row, now);
  if (state === "draft") return true;
  return state === "scheduled" && Date.parse(row.published_at!) >= now + SCHEDULE_MIN_LEAD_MS;
}

function summary(deps: BlogDeps, row: PostRow, now: number) {
  const status = stateOf(row, now);
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    status,
    category: row.category?.name ?? null,
    category_slug: row.category?.slug ?? null,
    tags: row.tags,
    publish_at: status === "draft" ? null : row.published_at,
    cover_image_url: row.cover_image_url,
    url: status === "published" ? `${deps.siteOrigin}/news/${row.slug}` : null,
    studio_url: `${deps.siteOrigin}/studio/website/blog/${row.id}`,
    created_by_agent: Boolean(row.agent),
    agent_can_edit: agentCanEdit(row, now),
    updated_at: row.updated_at,
  };
}

async function resolveCategory(deps: BlogDeps, value: string): Promise<CategoryRow> {
  const categories = await deps.store.listCategories();
  const key = value.trim().toLowerCase();
  const found = categories.find((c) => c.slug === key || c.name.toLowerCase() === key);
  if (!found) throw new ToolError(`Unknown category "${value}". Use one of: ${categories.map((c) => `${c.slug} (${c.name})`).join(", ")}.`);
  return found;
}

function cleanTags(names: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of names) {
    const name = raw.trim().replace(/\s+/g, " ");
    const slug = slugify(name, POST_LIMITS.tagLength);
    if (!slug) throw new ToolError(`The tag "${raw}" needs at least one letter or number.`);
    if (seen.has(slug)) continue;
    seen.add(slug);
    out.push(name);
  }
  return out;
}

/** Errors for content the site can't show as written; warnings for things worth fixing. */
function checkContent(deps: BlogDeps, content: string, warnings: string[]): void {
  const html = findRawHtml(content);
  if (html) throw new ToolError(`content contains raw HTML (${html}). Write Markdown instead; the site shows HTML tags as plain text. Put code in \`backticks\` or a fenced block.`);
  const link = findUnsafeLink(content);
  if (link) throw new ToolError(`content links to "${link}". Links must be http(s), mailto:, tel: or a path on the site such as /tools/regex-tester.`);
  if (startsWithH1(content)) warnings.push("content starts with a # heading; the page already shows the title and skips it. Start with the first paragraph.");
  const images = externalImages(content, deps.storageOrigin);
  if (images.length) warnings.push(`The site won't show these images (only uploads and site paths are shown): ${images.slice(0, 3).join(", ")}. Upload them with upload_cover_image and use the returned URL.`);
}

function seoWarnings(fields: { seo_title?: string | null; seo_description?: string | null; title?: string }, warnings: string[]): void {
  const title = fields.seo_title ?? fields.title;
  if (title && title.length > 60) warnings.push(`The search title is ${title.length} characters; Google shows about 60. Set a shorter seo_title.`);
  if (fields.seo_description && (fields.seo_description.length < 140 || fields.seo_description.length > 160)) {
    warnings.push(`seo_description is ${fields.seo_description.length} characters; 140 to 160 works best.`);
  }
}

async function assertUnique(deps: BlogDeps, title: string | undefined, slug: string | undefined, exceptId?: string): Promise<void> {
  if (title !== undefined) {
    const key = normalizeTitle(title);
    const clash = (await deps.store.listTitles()).find((t) => t.id !== exceptId && normalizeTitle(t.title) === key);
    if (clash) throw new ToolError(`A post titled "${clash.title}" already exists (/news/${clash.slug}). Choose a different title.`);
  }
  if (slug !== undefined && (await deps.store.slugTaken(slug, exceptId))) {
    throw new ToolError(`The slug "${slug}" is already used by another post. Pass a different slug.`);
  }
}

// ---------------------------------------------------------------------------
// Tools
// ---------------------------------------------------------------------------
export async function listPosts(deps: BlogDeps, args: unknown) {
  const input = parseArgs(listPostsShape, args);
  const now = nowOf(deps);
  const page = input.page ?? 1;
  const perPage = input.per_page ?? 20;
  const categoryId = input.category ? (await resolveCategory(deps, input.category)).id : undefined;
  const { rows, total } = await deps.store.listPosts({ state: input.status ?? "all", categoryId, agentOnly: input.created_by_agent === true, page, pageSize: perPage });
  return { posts: rows.map((r) => summary(deps, r, now)), page, per_page: perPage, total, total_pages: Math.ceil(total / perPage) };
}

export async function getPost(deps: BlogDeps, args: unknown) {
  const input = parseArgs(getPostShape, args);
  if (!input.id === !input.slug) throw new ToolError("Pass either id or slug.");
  const row = await deps.store.getPost(input.id ? { id: input.id } : { slug: input.slug!.toLowerCase() });
  if (!row) throw new ToolError(`No post with ${input.id ? `id ${input.id}` : `slug "${input.slug}"`}.`);
  const now = nowOf(deps);
  return {
    ...summary(deps, row, now),
    excerpt: row.excerpt,
    content: row.content,
    seo_title: row.seo_title,
    seo_description: row.seo_description,
    author_name: row.author_name,
    reading_time_minutes: row.reading_time_minutes,
    is_featured: row.is_featured,
    locked_by_studio_edit: Boolean(row.agent?.locked_at),
  };
}

export async function listCategories(deps: BlogDeps) {
  const rows = await deps.store.listCategories();
  return { categories: rows.map(({ name, slug, description, post_count }) => ({ name, slug, description, post_count })) };
}

export async function listTags(deps: BlogDeps) {
  return { tags: await deps.store.listTags() };
}

export async function listSitePages(deps: BlogDeps) {
  const pages = await deps.store.sitePages();
  return {
    note: "Link to these with site paths in Markdown, e.g. [Regex tester](/tools/regex-tester).",
    pages,
  };
}

export async function createPost(deps: BlogDeps, ctx: AgentContext, args: unknown) {
  const input = parseArgs(createPostShape, args);
  const now = nowOf(deps);
  const warnings: string[] = [];

  checkContent(deps, input.content, warnings);
  const category = await resolveCategory(deps, input.category);
  const tags = cleanTags(input.tags ?? []);
  const slug = input.slug ?? slugify(input.title, POST_LIMITS.slug);
  if (!slug) throw new ToolError("The title has no letters or numbers to make a slug from. Pass a slug.");
  const cover = input.cover_image_url ? checkCoverUrl(input.cover_image_url, deps.storageOrigin) : null;
  if (cover && !cover.ok) throw new ToolError(cover.error);

  const status = input.status ?? "draft";
  let publishedAt: string | null = null;
  if (status === "scheduled") {
    if (!input.publish_at) throw new ToolError("publish_at is required when status is scheduled.");
    const when = checkPublishAt(input.publish_at, now);
    if (!when.ok) throw new ToolError(when.error);
    publishedAt = when.iso;
  } else if (input.publish_at) {
    throw new ToolError("publish_at only applies when status is scheduled. Leave it out for a draft.");
  }
  seoWarnings({ title: input.title, seo_title: input.seo_title, seo_description: input.seo_description }, warnings);

  return deps.store.withCreateLock(ctx.userId, async () => {
    const recent = await deps.store.agentCreatesSince(ctx.userId, new Date(now - DAILY_WINDOW_MS).toISOString());
    if (recent.length >= DAILY_CREATE_LIMIT) {
      const nextSlot = new Date(Date.parse(recent[0]!) + DAILY_WINDOW_MS).toISOString();
      throw new ToolError(`Daily limit reached: ${DAILY_CREATE_LIMIT} new posts in 24 hours. The next one can be created after ${nextSlot}. update_post still works.`);
    }
    await assertUnique(deps, input.title, slug);

    const id = await deps.store.insertPost({
      title: input.title,
      slug,
      excerpt: input.excerpt,
      content: input.content,
      category_id: category.id,
      seo_title: input.seo_title || null,
      seo_description: input.seo_description || null,
      cover_image_url: cover?.ok ? cover.url : null,
      status: status === "scheduled" ? "published" : "draft",
      published_at: publishedAt,
      reading_time_minutes: Math.min(240, readingMinutes(input.content)),
    });
    try {
      // Mark it as the agent's first, so it is never left unmarked.
      await deps.store.insertOrigin({ postId: id, userId: ctx.userId, clientId: ctx.clientId, clientName: ctx.clientName });
      await deps.store.syncTags(id, tags);
    } catch (err) {
      await deps.store.deletePost(id).catch(() => undefined);
      throw err;
    }
    return {
      id,
      title: input.title,
      slug,
      status,
      publish_at: publishedAt,
      category: category.name,
      tags,
      studio_url: `${deps.siteOrigin}/studio/website/blog/${id}`,
      url_when_live: `${deps.siteOrigin}/news/${slug}`,
      creates_left_today: DAILY_CREATE_LIMIT - recent.length - 1,
      warnings,
    };
  });
}

export async function updatePost(deps: BlogDeps, ctx: AgentContext, args: unknown) {
  const input = parseArgs(updatePostShape, args);
  const now = nowOf(deps);
  const warnings: string[] = [];

  const post = await deps.store.getPost({ id: input.id });
  if (!post) throw new ToolError(`No post with id ${input.id}.`);
  if (!post.agent) throw new ToolError("This post wasn't created through the connector, so it can only be changed in Studio.");
  if (post.agent.locked_at) throw new ToolError("This post has been edited in Studio, so the agent can no longer change it.");
  const state = stateOf(post, now);
  if (state === "published") throw new ToolError("This post is live, so the agent can no longer change it.");
  if (state === "scheduled" && Date.parse(post.published_at!) < now + SCHEDULE_MIN_LEAD_MS) {
    throw new ToolError("This post goes live in less than an hour, so the agent can no longer change it.");
  }

  const values: Partial<PostWrite> = {};
  if (input.title !== undefined) values.title = input.title;
  if (input.slug !== undefined) values.slug = input.slug;
  if (input.excerpt !== undefined) values.excerpt = input.excerpt;
  if (input.content !== undefined) {
    checkContent(deps, input.content, warnings);
    values.content = input.content;
    values.reading_time_minutes = Math.min(240, readingMinutes(input.content));
  }
  if (input.category !== undefined) values.category_id = (await resolveCategory(deps, input.category)).id;
  if (input.seo_title !== undefined) values.seo_title = input.seo_title || null;
  if (input.seo_description !== undefined) values.seo_description = input.seo_description || null;
  if (input.cover_image_url !== undefined) {
    if (input.cover_image_url === null || input.cover_image_url === "") values.cover_image_url = null;
    else {
      const cover = checkCoverUrl(input.cover_image_url, deps.storageOrigin);
      if (!cover.ok) throw new ToolError(cover.error);
      values.cover_image_url = cover.url;
    }
  }
  const tags = input.tags !== undefined ? cleanTags(input.tags) : undefined;

  const target = input.status ?? state;
  if (target === "draft") {
    if (input.publish_at) throw new ToolError("publish_at only applies when status is scheduled.");
    if (state !== "draft") {
      values.status = "draft";
      values.published_at = null;
    }
  } else if (input.publish_at) {
    const when = checkPublishAt(input.publish_at, now);
    if (!when.ok) throw new ToolError(when.error);
    values.status = "published";
    values.published_at = when.iso;
  } else if (state === "draft") {
    throw new ToolError("publish_at is required to schedule a draft.");
  }

  const changedTitle = values.title !== undefined && normalizeTitle(values.title) !== normalizeTitle(post.title) ? values.title : undefined;
  const changedSlug = values.slug !== undefined && values.slug !== post.slug ? values.slug : undefined;
  await assertUnique(deps, changedTitle, changedSlug, post.id);
  seoWarnings({ title: values.title ?? post.title, seo_title: values.seo_title ?? post.seo_title, seo_description: values.seo_description ?? post.seo_description }, warnings);

  if (Object.keys(values).length === 0 && tags === undefined) throw new ToolError("Nothing to change: pass at least one field.");
  if (Object.keys(values).length > 0) {
    const ok = await deps.store.updatePostIfEditable(post.id, values, new Date(now + SCHEDULE_MIN_LEAD_MS).toISOString());
    if (!ok) throw new ToolError("This post changed state while saving (it was published or is about to go live), so it wasn't updated.");
  }
  if (tags !== undefined) await deps.store.syncTags(post.id, tags);

  const after = await deps.store.getPost({ id: post.id });
  return { ...(after ? summary(deps, after, now) : { id: post.id }), updated: [...Object.keys(values), ...(tags !== undefined ? ["tags"] : [])], warnings };
}

export async function uploadCoverImage(deps: BlogDeps, ctx: AgentContext, args: unknown) {
  const input = parseArgs(uploadCoverShape, args);
  if (!input.image_url === !input.image_base64) throw new ToolError("Pass either image_url or image_base64.");
  if (!(await deps.store.allowCoverUpload(ctx.userId))) throw new ToolError("Too many cover uploads today. Try again tomorrow.");

  let bytes: Uint8Array;
  if (input.image_url) {
    let url: URL;
    try {
      url = new URL(input.image_url);
    } catch {
      throw new ToolError("image_url isn't a valid URL.");
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") throw new ToolError("image_url must be an http(s) link.");
    const fetched = await deps.store.fetchImage(url.toString());
    if (!fetched.ok) throw new ToolError(`The image couldn't be downloaded: ${fetched.error}`);
    bytes = fetched.bytes;
  } else {
    const decoded = decodeBase64Image(input.image_base64!, COVER_MAX_BASE64_BYTES);
    if (!decoded.ok) throw new ToolError(decoded.error);
    bytes = decoded.bytes;
  }

  const checked = checkCoverBytes(bytes);
  if (!checked.ok) throw new ToolError(checked.error);
  const { type, width, height } = checked.image;
  const id = deps.randomId ? deps.randomId() : crypto.randomUUID();
  const path = `${COVER_FOLDER}/${new Date(nowOf(deps)).getUTCFullYear()}/${id}.${COVER_EXT[type]}`;
  const url = await deps.store.uploadCover(path, bytes, COVER_MIME[type]);
  const warnings: string[] = [];
  if (width && height && (width < 1200 || height < 630)) warnings.push(`The image is ${width}×${height}; covers look best at 1200×630 or larger.`);
  return { url, type: COVER_MIME[type], width, height, bytes: bytes.length, max_bytes: COVER_MAX_BYTES, warnings };
}
