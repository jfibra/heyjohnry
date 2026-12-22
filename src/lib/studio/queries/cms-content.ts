import "server-only";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { likePattern } from "@/lib/studio/page";
import { assertNoDbError } from "@/lib/studio/action";
import { SLUG_PATTERN } from "@/components/studio/cms/portfolio/slug";
import { postState, type PostState } from "@/components/studio/cms/blog/state";
import type {
  BlogCategory,
  BlogPost,
  BlogTag,
  PortfolioProject,
  ProjectImage,
  PublishStatus,
  Service,
} from "@/lib/studio/types";

/**
 * Data loaders and validation helpers for the Studio CMS screens
 * (Portfolio, Blog, Services). Every loader takes the admin's session client,
 * so RLS applies.
 */

// ---------------------------------------------------------------------------
// Validation helpers (server actions)
// ---------------------------------------------------------------------------
const blankToUndefined = (v: unknown) => (v === null || (typeof v === "string" && v.trim() === "") ? undefined : v);

export const zId = z.uuid("Invalid id");

/** Hidden `id` input: blank for new records. */
export const zOptionalId = z.preprocess(blankToUndefined, z.uuid("Invalid id").optional());

export const zSlug = z
  .string({ error: "Slug is required" })
  .trim()
  .toLowerCase()
  .min(1, "Slug is required")
  .max(120, "Slug must be 120 characters or fewer")
  .regex(SLUG_PATTERN, "Use lowercase letters, numbers and single hyphens (e.g. my-project)");

/** Optional slug: blank means "generate from the name". */
export const zOptionalSlug = z.preprocess(blankToUndefined, zSlug.optional());

/** Optional foreign key from a <select>: blank = NULL. */
export function zNullableUuid(message = "Invalid selection") {
  return z.preprocess(blankToUndefined, z.uuid(message).optional()).transform((v) => v ?? null);
}

/** Optional whole number: blank = NULL. */
export function zNullableInt(min: number, max: number, label = "Value") {
  return z
    .preprocess(
      blankToUndefined,
      z.coerce
        .number({ error: `${label} must be a number` })
        .int(`${label} must be a whole number`)
        .min(min, `${label} must be at least ${min}`)
        .max(max, `${label} must be at most ${max}`)
        .optional()
    )
    .transform((v) => v ?? null);
}

export const zStatus = z.enum(["draft", "published"], { error: "Choose draft or published" });

export function zRequired(label: string, max: number) {
  return z
    .string({ error: `${label} is required` })
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} must be ${max} characters or fewer`);
}

/** Optional text stored as '' when empty (NOT NULL DEFAULT '' columns). */
export function zText(max: number) {
  return z.preprocess((v) => v ?? "", z.string().trim().max(max, `Must be ${max} characters or fewer`));
}

/** Optional text stored as NULL when empty. */
export function zNullableText(max: number) {
  return z
    .preprocess(blankToUndefined, z.string().trim().max(max, `Must be ${max} characters or fewer`).optional())
    .transform((v) => v ?? null);
}

/** http(s) URL, or (when allowed) a site-relative path such as /images/x.jpg. */
export function isSafeHref(value: string, allowRelative = true): boolean {
  if (allowRelative && value.startsWith("/") && !value.startsWith("//") && !value.includes("\\")) return true;
  try {
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") && !!url.hostname;
  } catch {
    return false;
  }
}

export function zNullableUrl({ relative = true }: { relative?: boolean } = {}) {
  const message = relative ? "Use an http(s) URL or a site path starting with /" : "Use a full URL starting with https://";
  return z
    .preprocess(
      blankToUndefined,
      z
        .string()
        .trim()
        .max(2048, "URL is too long")
        .refine((v) => isSafeHref(v, relative), message)
        .optional()
    )
    .transform((v) => v ?? null);
}

export const zRequiredImageUrl = z
  .string({ error: "Upload an image or paste its URL" })
  .trim()
  .min(1, "Upload an image or paste its URL")
  .max(2048, "URL is too long")
  .refine((v) => isSafeHref(v), "Use an http(s) URL or a site path starting with /");

/** Checkbox: present ("on") = true, missing = false. */
export const zBool = z.preprocess((v) => v === "on" || v === "true" || v === "1" || v === true, z.boolean());

export const zDisplayOrder = z.preprocess(
  (v) => (v === undefined || v === null || v === "" ? 0 : v),
  z.coerce
    .number({ error: "Display order must be a number" })
    .int("Display order must be a whole number")
    .min(0, "Display order cannot be negative")
    .max(1_000_000, "Display order is too large")
);

/** Repeated inputs (ListInput / TagInput) -> trimmed, non-empty strings. */
export function zList(maxItems: number, maxLength: number, { label = "item", unique = false }: { label?: string; unique?: boolean } = {}) {
  return z
    .preprocess(
      (v) => (v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]),
      z.array(z.string().trim().max(maxLength, `Each ${label} must be ${maxLength} characters or fewer`))
    )
    .transform((list) => {
      const values = list.filter(Boolean);
      if (!unique) return values;
      const seen = new Set<string>();
      return values.filter((value) => {
        const key = value.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    })
    .pipe(z.array(z.string()).max(maxItems, `Use at most ${maxItems} ${label}s`));
}

// ---------------------------------------------------------------------------
// Ordering
// ---------------------------------------------------------------------------
type OrderedTable = "projects" | "services" | "project_images";

/**
 * Moves a row one step up or down in display_order (ties broken by
 * created_at) and renumbers the list in steps of 10.
 */
export async function moveInOrder(
  supabase: SupabaseClient,
  table: OrderedTable,
  id: string,
  direction: "up" | "down",
  scope?: { column: string; value: string }
): Promise<"moved" | "edge" | "missing"> {
  let query = supabase
    .from(table)
    .select("id, display_order")
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: true });
  if (scope) query = query.eq(scope.column, scope.value);
  const { data, error } = await query;
  assertNoDbError(error, `load ${table} order`);

  const rows = (data ?? []) as { id: string; display_order: number }[];
  const index = rows.findIndex((row) => row.id === id);
  if (index < 0) return "missing";
  const target = direction === "up" ? index - 1 : index + 1;
  if (target < 0 || target >= rows.length) return "edge";

  const next = rows.slice();
  [next[index], next[target]] = [next[target]!, next[index]!];
  const updates = next
    .map((row, i) => ({ id: row.id, order: (i + 1) * 10, before: row.display_order }))
    .filter((u) => u.order !== u.before);

  const results = await Promise.all(updates.map((u) => supabase.from(table).update({ display_order: u.order }).eq("id", u.id)));
  for (const result of results) assertNoDbError(result.error, `reorder ${table}`);
  return "moved";
}

/** Next display_order value (max + 10) for a new row. */
export async function nextDisplayOrder(
  supabase: SupabaseClient,
  table: OrderedTable,
  scope?: { column: string; value: string }
): Promise<number> {
  let query = supabase.from(table).select("display_order").order("display_order", { ascending: false }).limit(1);
  if (scope) query = query.eq(scope.column, scope.value);
  const { data, error } = await query;
  assertNoDbError(error, `load ${table} order`);
  const max = (data as { display_order: number }[] | null)?.[0]?.display_order ?? 0;
  return max + 10;
}

/** True when another row of `table` already uses this slug. */
export async function slugTaken(
  supabase: SupabaseClient,
  table: "projects" | "services" | "blog_posts" | "blog_categories" | "blog_tags",
  slug: string,
  exceptId?: string
): Promise<boolean> {
  let query = supabase.from(table).select("id").eq("slug", slug).limit(1);
  if (exceptId) query = query.neq("id", exceptId);
  const { data, error } = await query;
  assertNoDbError(error, "check slug");
  return (data ?? []).length > 0;
}

export interface StatusCounts {
  total: number;
  published: number;
  draft: number;
}

export async function countByStatus(supabase: SupabaseClient, table: "projects" | "services"): Promise<StatusCounts> {
  const { data, error } = await supabase.from(table).select("status");
  if (error) throw new Error(`${table} could not be counted: ${error.message}`);
  const rows = (data ?? []) as { status: PublishStatus }[];
  const published = rows.filter((r) => r.status === "published").length;
  return { total: rows.length, published, draft: rows.length - published };
}

// ---------------------------------------------------------------------------
// Portfolio
// ---------------------------------------------------------------------------
export type ProjectListRow = Pick<
  PortfolioProject,
  "id" | "slug" | "title" | "category" | "status" | "is_featured" | "display_order" | "thumbnail_url" | "updated_at" | "published_at"
>;

export async function listPortfolioProjects(
  supabase: SupabaseClient,
  filters: { q?: string; status?: PublishStatus } = {}
): Promise<ProjectListRow[]> {
  let query = supabase
    .from("projects")
    .select("id, slug, title, category, status, is_featured, display_order, thumbnail_url, updated_at, published_at")
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: true });
  if (filters.q) {
    const p = likePattern(filters.q);
    query = query.or(`title.ilike.${p},category.ilike.${p},slug.ilike.${p},tagline.ilike.${p}`);
  }
  if (filters.status) query = query.eq("status", filters.status);
  const { data, error } = await query;
  if (error) throw new Error(`Projects could not be loaded: ${error.message}`);
  return (data ?? []) as ProjectListRow[];
}

export async function getPortfolioProject(
  supabase: SupabaseClient,
  id: string
): Promise<{ project: PortfolioProject; images: ProjectImage[] } | null> {
  const { data, error } = await supabase.from("projects").select("*, project_images(*)").eq("id", id).maybeSingle();
  if (error) throw new Error(`Project could not be loaded: ${error.message}`);
  if (!data) return null;
  const { project_images, ...project } = data as PortfolioProject & { project_images: ProjectImage[] | null };
  const images = (project_images ?? [])
    .slice()
    .sort((a, b) => a.display_order - b.display_order || a.created_at.localeCompare(b.created_at));
  return { project: project as PortfolioProject, images };
}

/** Categories already in use (for suggestions in the editor). */
export async function listProjectCategories(supabase: SupabaseClient): Promise<string[]> {
  const { data, error } = await supabase.from("projects").select("category");
  if (error) throw new Error(`Categories could not be loaded: ${error.message}`);
  const names = new Set(((data ?? []) as { category: string }[]).map((r) => r.category).filter(Boolean));
  return [...names].sort((a, b) => a.localeCompare(b));
}

// ---------------------------------------------------------------------------
// Blog
// ---------------------------------------------------------------------------
export const POST_TABS = ["all", "published", "scheduled", "drafts"] as const;
export type PostTab = (typeof POST_TABS)[number];

/** Set when a Claude agent created the post through the MCP connector (blog_post_origins). */
export interface PostAgentInfo {
  created_by: string | null;
  client_name: string | null;
  created_at: string;
  /** An administrator saved or unpublished it in Studio, so the agent can't edit it any more. */
  locked_at: string | null;
}

const AGENT_EMBED = "blog_post_origins(created_by, client_name, created_at, locked_at)";

function agentInfo(value: unknown): PostAgentInfo | null {
  const row = Array.isArray(value) ? value[0] : value;
  return row && typeof row === "object" ? (row as PostAgentInfo) : null;
}

export interface PostListRow
  extends Pick<BlogPost, "id" | "slug" | "title" | "status" | "published_at" | "reading_time_minutes" | "is_featured" | "updated_at" | "category_id"> {
  category_name: string | null;
  state: PostState;
  agent: PostAgentInfo | null;
}

export interface PostListResult {
  rows: PostListRow[];
  total: number;
  counts: Record<PostTab, number>;
}

/** agentOnly: only posts created through the Claude connector (an inner join on blog_post_origins). */
type PostFilters = { q?: string; category?: string; agentOnly?: boolean };

export async function listBlogPosts(
  supabase: SupabaseClient,
  { tab, q, category, agentOnly, page, pageSize }: PostFilters & { tab: PostTab; page: number; pageSize: number }
): Promise<PostListResult> {
  const nowIso = new Date().toISOString();
  const now = Date.parse(nowIso);

  const filtered = (columns: string, options?: { count: "exact" }) => {
    let query = supabase.from("blog_posts").select(columns, options);
    if (q) {
      const p = likePattern(q);
      query = query.or(`title.ilike.${p},slug.ilike.${p},excerpt.ilike.${p}`);
    }
    if (category === "none") query = query.is("category_id", null);
    else if (category) query = query.eq("category_id", category);
    return query;
  };

  const agentEmbed = agentOnly ? AGENT_EMBED.replace("blog_post_origins(", "blog_post_origins!inner(") : AGENT_EMBED;
  let pageQuery = filtered(
    `id, slug, title, status, published_at, reading_time_minutes, is_featured, updated_at, category_id, blog_categories(name), ${agentEmbed}`,
    { count: "exact" }
  );
  if (tab === "published") {
    pageQuery = pageQuery.eq("status", "published").lte("published_at", nowIso).order("published_at", { ascending: false });
  } else if (tab === "scheduled") {
    pageQuery = pageQuery.eq("status", "published").gt("published_at", nowIso).order("published_at", { ascending: true });
  } else if (tab === "drafts") {
    pageQuery = pageQuery.or("status.eq.draft,published_at.is.null").order("updated_at", { ascending: false });
  } else {
    pageQuery = pageQuery.order("updated_at", { ascending: false });
  }
  pageQuery = pageQuery.range((page - 1) * pageSize, page * pageSize - 1);

  const [pageResult, statesResult] = await Promise.all([pageQuery, filtered(agentOnly ? "status, published_at, blog_post_origins!inner(post_id)" : "status, published_at")]);
  if (pageResult.error) throw new Error(`Posts could not be loaded: ${pageResult.error.message}`);
  if (statesResult.error) throw new Error(`Posts could not be counted: ${statesResult.error.message}`);

  const counts: Record<PostTab, number> = { all: 0, published: 0, scheduled: 0, drafts: 0 };
  for (const row of (statesResult.data ?? []) as unknown as { status: string; published_at: string | null }[]) {
    counts.all++;
    const state = postState(row.status, row.published_at, now);
    counts[state === "draft" ? "drafts" : state]++;
  }

  type Raw = Omit<PostListRow, "category_name" | "state" | "agent"> & {
    blog_categories: { name: string } | { name: string }[] | null;
    blog_post_origins: unknown;
  };
  const rows = ((pageResult.data ?? []) as unknown as Raw[]).map(({ blog_categories, blog_post_origins, ...row }) => {
    const cat = Array.isArray(blog_categories) ? blog_categories[0] : blog_categories;
    return { ...row, category_name: cat?.name ?? null, state: postState(row.status, row.published_at, now), agent: agentInfo(blog_post_origins) };
  });

  return { rows, total: pageResult.count ?? rows.length, counts };
}

export async function getBlogPost(
  supabase: SupabaseClient,
  id: string
): Promise<{ post: BlogPost; tags: string[]; state: PostState; agent: PostAgentInfo | null } | null> {
  const { data, error } = await supabase.from("blog_posts").select(`*, blog_post_tags(blog_tags(name)), ${AGENT_EMBED}`).eq("id", id).maybeSingle();
  if (error) throw new Error(`Post could not be loaded: ${error.message}`);
  if (!data) return null;
  type TagRef = { blog_tags: { name: string } | { name: string }[] | null };
  const { blog_post_tags, blog_post_origins, ...post } = data as BlogPost & { blog_post_tags: TagRef[] | null; blog_post_origins: unknown };
  const tags = (blog_post_tags ?? [])
    .flatMap((ref) => (Array.isArray(ref.blog_tags) ? ref.blog_tags : ref.blog_tags ? [ref.blog_tags] : []))
    .map((t) => t.name)
    .sort((a, b) => a.localeCompare(b));
  return { post: post as BlogPost, tags, state: postState(post.status, post.published_at, Date.now()), agent: agentInfo(blog_post_origins) };
}

export type CategoryWithCount = BlogCategory & { post_count: number };
export type TagWithCount = BlogTag & { post_count: number };

function embeddedCount(value: unknown): number {
  const first = Array.isArray(value) ? value[0] : value;
  return first && typeof first === "object" && "count" in first ? Number((first as { count: number }).count) || 0 : 0;
}

export async function listBlogCategories(supabase: SupabaseClient): Promise<CategoryWithCount[]> {
  const { data, error } = await supabase.from("blog_categories").select("*, blog_posts(count)").order("name");
  if (error) throw new Error(`Categories could not be loaded: ${error.message}`);
  return ((data ?? []) as (BlogCategory & { blog_posts: unknown })[]).map(({ blog_posts, ...c }) => ({
    ...c,
    post_count: embeddedCount(blog_posts),
  }));
}

export async function listBlogTags(supabase: SupabaseClient): Promise<TagWithCount[]> {
  const { data, error } = await supabase.from("blog_tags").select("*, blog_post_tags(count)").order("name");
  if (error) throw new Error(`Tags could not be loaded: ${error.message}`);
  return ((data ?? []) as (BlogTag & { blog_post_tags: unknown })[]).map(({ blog_post_tags, ...t }) => ({
    ...t,
    post_count: embeddedCount(blog_post_tags),
  }));
}

// ---------------------------------------------------------------------------
// Services
// ---------------------------------------------------------------------------
export async function listServices(
  supabase: SupabaseClient,
  filters: { q?: string; status?: PublishStatus } = {}
): Promise<Service[]> {
  let query = supabase.from("services").select("*").order("display_order", { ascending: true }).order("created_at", { ascending: true });
  if (filters.q) {
    const p = likePattern(filters.q);
    query = query.or(`title.ilike.${p},slug.ilike.${p},summary.ilike.${p},description.ilike.${p}`);
  }
  if (filters.status) query = query.eq("status", filters.status);
  const { data, error } = await query;
  if (error) throw new Error(`Services could not be loaded: ${error.message}`);
  return (data ?? []) as Service[];
}

export async function getService(supabase: SupabaseClient, id: string): Promise<Service | null> {
  const { data, error } = await supabase.from("services").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(`Service could not be loaded: ${error.message}`);
  return (data as Service | null) ?? null;
}
