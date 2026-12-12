import "server-only";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "@/lib/supabase/env";
import { toolsList } from "@/data/tools";
import { siteConfig } from "@/data/siteConfig";
import { ROUTE_SEO_DEFAULTS } from "@/lib/mydailykit";
import { assertNoDbError } from "@/lib/studio/action";
import type { BrokenLink, Redirect, SeoPage } from "@/lib/studio/types";
import { SEO_LIMITS } from "@/components/studio/cms/site/options";
import { isContentIcon } from "@/app/(site)/content-icons";

/**
 * Shared server-side helpers for the Website CMS screens owned by the
 * "site" module: Homepage, About, Developer Tools, Skills & Experience,
 * Testimonials, FAQs and SEO Management.
 */

// ---------------------------------------------------------------------------
// Zod field helpers (FormData values arrive as strings)
// ---------------------------------------------------------------------------
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const zText = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters.`);
export const zRequired = (max: number) => zText(max).min(1, "Required.");
/** Empty string becomes null (for nullable columns). */
export const zNullable = (max: number) => zText(max).transform((v) => (v ? v : null));
export const zBool = z.preprocess((v) => v === "on" || v === "true" || v === "1" || v === true, z.boolean());
export const zStatus = z.enum(["draft", "published"]);
export const zSlug = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Required.")
  .max(120)
  .regex(SLUG_RE, "Use lowercase letters, numbers and single dashes (e.g. my-tool).");
export const zId = z.uuid();
/** Optional hidden id: empty means "create". */
export const zOptionalId = z.preprocess((v) => (v === "" || v === null ? undefined : v), z.uuid().optional());
export const zOptionalInt = (min: number, max: number) =>
  z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
    z.number("Enter a number.").int("Whole numbers only.").min(min, `Minimum ${min}.`).max(max, `Maximum ${max}.`).nullable()
  );
export const zIcon = z.string().trim().refine((v) => isContentIcon(v), "Choose an icon from the list.");

function toLines(value: unknown): string[] {
  const list = value === undefined || value === null ? [] : Array.isArray(value) ? value : [value];
  return list.map((v) => String(v).trim()).filter(Boolean);
}

/** Repeated inputs (ListInput / TagInput / OrderedPicker) → trimmed, non-empty strings. */
export const zLines = (maxItems: number, maxLength: number) =>
  z.preprocess(toLines, z.array(z.string().max(maxLength, `Each entry must be under ${maxLength} characters.`)).max(maxItems, `At most ${maxItems} entries.`));

/** JSON-encoded array field produced by <RepeaterInput>. */
export function zJsonList<T extends z.ZodType>(item: T, max: number, min = 0) {
  return z.preprocess(
    (v) => {
      if (typeof v !== "string") return v ?? [];
      try {
        return JSON.parse(v);
      } catch {
        return null;
      }
    },
    z
      .array(item)
      .min(min, min === 1 ? "Add at least one entry." : `Add at least ${min} entries.`)
      .max(max, `At most ${max} entries.`)
  );
}

function supabaseStorageHost(): string | null {
  try {
    return SUPABASE_URL ? new URL(SUPABASE_URL).hostname : null;
  } catch {
    return null;
  }
}

/**
 * Images rendered with next/image must be site paths or Supabase Storage
 * public URLs (the only remote host allowed in next.config.ts).
 */
export function isAllowedImageUrl(value: string): boolean {
  if (!value) return true;
  if (value.startsWith("/") && !value.startsWith("//")) return !/\s/.test(value);
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === supabaseStorageHost() && url.pathname.startsWith("/storage/v1/object/public/");
  } catch {
    return false;
  }
}

export const zImage = zText(2048).refine(isAllowedImageUrl, "Upload the image (or use a site path like /photo.jpg). Images from other websites can't be displayed.");
export const zNullableImage = zImage.transform((v) => (v ? v : null));

/** Link targets: site paths, anchors, http(s), mailto: and tel:. */
export function isAllowedHref(value: string): boolean {
  if (!value) return true;
  if (value.startsWith("#")) return true;
  if (value.startsWith("/")) return !value.startsWith("//") && !/\s/.test(value);
  if (/^(mailto|tel):[^\s]+$/i.test(value)) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

export const zHref = zText(2048).refine(isAllowedHref, "Use a site path (/contact), an https:// URL, mailto: or tel:.");
export const zRequiredHref = zHref.refine((v) => v.length > 0, "Required.");

// ---------------------------------------------------------------------------
// Ordering
// ---------------------------------------------------------------------------
export type OrderedTable = "developer_tools" | "skill_categories" | "skills" | "experiences" | "testimonials" | "faqs";

/** display_order for a new row: after the current last row (in steps of 10). */
export async function nextDisplayOrder(
  supabase: SupabaseClient,
  table: OrderedTable,
  scope?: { column: string; value: string }
): Promise<number> {
  let query = supabase.from(table).select("display_order").order("display_order", { ascending: false }).limit(1);
  if (scope) query = query.eq(scope.column, scope.value);
  const { data, error } = await query;
  assertNoDbError(error, `read ${table} order`);
  const last = (data?.[0] as { display_order: number } | undefined)?.display_order ?? 0;
  return last + 10;
}

/**
 * Moves a row one place up or down within its scope, then renumbers the
 * scope (10, 20, 30…) so ties left by older edits are resolved too.
 * Returns false when the row is already at the edge.
 */
export async function moveRow(
  supabase: SupabaseClient,
  table: OrderedTable,
  id: string,
  direction: "up" | "down",
  scopeColumn?: string
): Promise<boolean> {
  let scopeValue: string | null = null;
  if (scopeColumn) {
    const { data, error } = await supabase.from(table).select(scopeColumn).eq("id", id).maybeSingle();
    assertNoDbError(error, `read ${table}`);
    if (!data) return false;
    scopeValue = String((data as unknown as Record<string, unknown>)[scopeColumn] ?? "");
  }
  let query = supabase.from(table).select("id, display_order").order("display_order", { ascending: true }).order("created_at", { ascending: true });
  if (scopeColumn && scopeValue !== null) query = query.eq(scopeColumn, scopeValue);
  const { data: rows, error } = await query;
  assertNoDbError(error, `read ${table} order`);
  const list = (rows ?? []) as { id: string; display_order: number }[];
  const index = list.findIndex((r) => r.id === id);
  const target = direction === "up" ? index - 1 : index + 1;
  if (index < 0 || target < 0 || target >= list.length) return false;
  [list[index], list[target]] = [list[target]!, list[index]!];

  const changes = list.map((row, i) => ({ id: row.id, order: (i + 1) * 10, changed: row.display_order !== (i + 1) * 10 })).filter((r) => r.changed);
  for (const change of changes) {
    const { error: updateError } = await supabase.from(table).update({ display_order: change.order }).eq("id", change.id);
    assertNoDbError(updateError, `reorder ${table}`);
  }
  return true;
}

// ---------------------------------------------------------------------------
// Pickers
// ---------------------------------------------------------------------------
export interface ProjectOption {
  id: string;
  slug: string;
  title: string;
  status: "draft" | "published";
}

export async function loadProjectOptions(supabase: SupabaseClient): Promise<ProjectOption[]> {
  const { data, error } = await supabase.from("projects").select("id, slug, title, status").order("display_order").order("created_at");
  if (error) throw new Error(`Projects could not be loaded: ${error.message}`);
  return (data ?? []) as ProjectOption[];
}

// ---------------------------------------------------------------------------
// Site paths & tool pages
// ---------------------------------------------------------------------------
/** Tools that have a page folder in code: src/app/(site)/tools/<slug>. */
export const CODE_TOOL_SLUGS: ReadonlySet<string> = new Set(toolsList.map((t) => t.slug));

/** Static public routes (src/app/(site)). */
export const STATIC_SITE_PATHS: { path: string; label: string }[] = [
  { path: "/", label: "Home" },
  { path: "/about", label: "About" },
  { path: "/services", label: "Services" },
  { path: "/services/nextjs-development", label: "Next.js development" },
  { path: "/services/saas-mvp-development", label: "SaaS MVP development" },
  { path: "/web-developer-cebu", label: "Web developer in Cebu" },
  { path: "/hire-filipino-web-developer", label: "Hire a Filipino web developer" },
  { path: "/projects", label: "Projects" },
  { path: "/tools", label: "Free tools" },
  { path: "/tools/image-compressor/100kb", label: "Image compressor: 100KB" },
  { path: "/tools/image-compressor/200kb", label: "Image compressor: 200KB" },
  { path: "/tools/image-compressor/1mb", label: "Image compressor: 1MB" },
  { path: "/news", label: "Blog / news" },
  { path: "/contact", label: "Contact" },
  { path: "/privacy", label: "Privacy policy" },
];

const RESERVED_PREFIX = /^\/(studio|api|_next)(\/|$)/i;

/** Lower-noise path form used for matching: one leading slash, no trailing slash. */
export function normalizeSitePath(input: string): string {
  let path = input.trim();
  if (!path.startsWith("/")) path = `/${path}`;
  path = path.replace(/\/{2,}/g, "/");
  return path.length > 1 ? path.replace(/\/+$/, "") : path;
}

export const zSitePath = zRequired(300)
  .refine((v) => v.startsWith("/") && !v.startsWith("//"), "Paths start with a single “/”.")
  .refine((v) => !/[?#\s]/.test(v), "Leave out query strings, # anchors and spaces.")
  .refine((v) => !RESERVED_PREFIX.test(v), "Studio, API and _next paths can't be used.")
  .transform(normalizeSitePath);

export type SitePathKind = "page" | "project" | "post" | "tool" | "custom";

export interface SitePathRow {
  path: string;
  label: string;
  kind: SitePathKind;
  /** Content status (drafts aren't public) */
  status: "published" | "draft" | null;
  /** Where the underlying content is edited */
  editHref: string | null;
  override: SeoPage | null;
  /** Title / description the page uses without an override */
  baseTitle: string;
  baseDescription: string;
  /** Page-specific share image without an override (null = generic site card) */
  baseImage: string | null;
}

interface ContentRows {
  projects: { id: string; slug: string; title: string; tagline: string; description: string; status: "draft" | "published"; seo_title: string | null; seo_description: string | null; og_image_url: string | null; thumbnail_url: string | null }[];
  posts: { id: string; slug: string; title: string; excerpt: string; status: "draft" | "published"; published_at: string | null; seo_title: string | null; seo_description: string | null; cover_image_url: string | null }[];
  tools: { id: string; slug: string; name: string; description: string; status: "draft" | "published"; url: string | null }[];
  seoPages: SeoPage[];
}

async function loadContentRows(supabase: SupabaseClient): Promise<ContentRows> {
  const [projects, posts, tools, seoPages] = await Promise.all([
    supabase.from("projects").select("id, slug, title, tagline, description, status, seo_title, seo_description, og_image_url, thumbnail_url").order("display_order"),
    supabase.from("blog_posts").select("id, slug, title, excerpt, status, published_at, seo_title, seo_description, cover_image_url").order("published_at", { ascending: false, nullsFirst: true }),
    supabase.from("developer_tools").select("id, slug, name, description, status, url").order("display_order"),
    supabase.from("seo_pages").select("*").order("path"),
  ]);
  for (const [label, result] of [
    ["projects", projects],
    ["posts", posts],
    ["tools", tools],
    ["SEO overrides", seoPages],
  ] as const) {
    if (result.error) throw new Error(`${label} could not be loaded: ${result.error.message}`);
  }
  return {
    projects: (projects.data ?? []) as ContentRows["projects"],
    posts: (posts.data ?? []) as ContentRows["posts"],
    tools: (tools.data ?? []) as ContentRows["tools"],
    seoPages: (seoPages.data ?? []) as SeoPage[],
  };
}

const SITE_DEFAULT_TITLE = `${siteConfig.name} — ${siteConfig.author} | Full-Stack Developer`;

function isPostPublic(post: ContentRows["posts"][number]): boolean {
  return post.status === "published" && !!post.published_at && new Date(post.published_at).getTime() <= Date.now();
}

/**
 * Every path the public site serves (static routes + projects, posts and
 * tools from the database) merged with SEO overrides, including overrides
 * for custom paths.
 */
export async function loadSitePaths(supabase: SupabaseClient): Promise<{ rows: SitePathRow[]; content: ContentRows }> {
  const content = await loadContentRows(supabase);
  const overrides = new Map(content.seoPages.map((p) => [normalizeSitePath(p.path), p]));
  const rows: SitePathRow[] = [];

  for (const page of STATIC_SITE_PATHS) {
    const defaults = ROUTE_SEO_DEFAULTS[page.path];
    rows.push({
      path: page.path,
      label: page.label,
      kind: "page",
      status: "published",
      editHref: page.path === "/" ? "/studio/website/homepage" : page.path === "/about" ? "/studio/website/about" : null,
      override: overrides.get(page.path) ?? null,
      baseTitle: defaults?.title ?? SITE_DEFAULT_TITLE,
      baseDescription: defaults?.description ?? siteConfig.description,
      baseImage: null,
    });
  }
  for (const p of content.projects) {
    const path = `/projects/${p.slug}`;
    rows.push({
      path,
      label: p.title,
      kind: "project",
      status: p.status,
      editHref: "/studio/website/portfolio",
      override: overrides.get(path) ?? null,
      baseTitle: p.seo_title || ROUTE_SEO_DEFAULTS[path]?.title || `${p.title} — Case Study | ${siteConfig.name}`,
      baseDescription: p.seo_description || ROUTE_SEO_DEFAULTS[path]?.description || p.description || p.tagline,
      baseImage: p.og_image_url || p.thumbnail_url || null,
    });
  }
  for (const post of content.posts) {
    const path = `/news/${post.slug}`;
    rows.push({
      path,
      label: post.title,
      kind: "post",
      status: isPostPublic(post) ? "published" : "draft",
      editHref: "/studio/website/blog",
      override: overrides.get(path) ?? null,
      baseTitle: post.seo_title || ROUTE_SEO_DEFAULTS[path]?.title || `${post.title} | ${siteConfig.name}`,
      baseDescription: post.seo_description || ROUTE_SEO_DEFAULTS[path]?.description || post.excerpt,
      baseImage: post.cover_image_url || null,
    });
  }
  for (const tool of content.tools) {
    if (tool.url && !tool.url.startsWith("/tools/")) continue; // external tools have no page here
    const path = `/tools/${tool.slug}`;
    rows.push({
      path,
      label: tool.name,
      kind: "tool",
      status: tool.status,
      editHref: "/studio/website/tools",
      override: overrides.get(path) ?? null,
      baseTitle: ROUTE_SEO_DEFAULTS[path]?.title ?? `${tool.name} | ${siteConfig.name}`,
      baseDescription: ROUTE_SEO_DEFAULTS[path]?.description ?? tool.description,
      baseImage: null,
    });
  }
  const known = new Set(rows.map((r) => r.path));
  for (const override of content.seoPages) {
    const path = normalizeSitePath(override.path);
    if (known.has(path)) continue;
    rows.push({
      path,
      label: "Custom path",
      kind: "custom",
      status: null,
      editHref: null,
      override,
      baseTitle: ROUTE_SEO_DEFAULTS[path]?.title ?? SITE_DEFAULT_TITLE,
      baseDescription: ROUTE_SEO_DEFAULTS[path]?.description ?? siteConfig.description,
      baseImage: null,
    });
  }
  return { rows, content };
}

export function effectiveSeo(row: SitePathRow) {
  return {
    title: row.override?.title || row.baseTitle,
    description: row.override?.description || row.baseDescription,
    image: row.override?.og_image_url || row.baseImage,
    index: row.override ? row.override.robots_index : true,
    inSitemap: row.override ? row.override.include_in_sitemap && row.override.robots_index : true,
  };
}

// ---------------------------------------------------------------------------
// SEO checklist (computed from real content only)
// ---------------------------------------------------------------------------
export type ChecklistSeverity = "critical" | "warning" | "info";

export interface ChecklistIssue {
  key: string;
  severity: ChecklistSeverity;
  path: string;
  label: string;
  detail: string;
  fixHref: string;
  fixLabel: string;
}

export interface ChecklistGroup {
  id: string;
  title: string;
  description: string;
  issues: ChecklistIssue[];
}

function seoEditHref(path: string) {
  return `/studio/website/seo?path=${encodeURIComponent(path)}`;
}

export async function computeSeoChecklist(supabase: SupabaseClient): Promise<{ groups: ChecklistGroup[]; checkedPages: number }> {
  const [{ rows, content }, redirectsResult] = await Promise.all([
    loadSitePaths(supabase),
    supabase.from("redirects").select("id, source_path, destination, status_code, is_active").eq("is_active", true),
  ]);
  if (redirectsResult.error) throw new Error(`Redirects could not be loaded: ${redirectsResult.error.message}`);
  const redirects = (redirectsResult.data ?? []) as Pick<Redirect, "id" | "source_path" | "destination" | "status_code" | "is_active">[];

  const live = rows.filter((r) => r.status !== "draft" && r.kind !== "custom");
  const indexable = live.filter((r) => effectiveSeo(r).index);
  const missing: ChecklistIssue[] = [];
  const titleLong: ChecklistIssue[] = [];
  const descRange: ChecklistIssue[] = [];
  const images: ChecklistIssue[] = [];

  for (const row of indexable) {
    const seo = effectiveSeo(row);
    const editLink = { fixHref: seoEditHref(row.path), fixLabel: "Edit SEO" };
    const hasDedicated =
      !!row.override?.description ||
      (row.kind === "project" && !!content.projects.find((p) => `/projects/${p.slug}` === row.path)?.seo_description) ||
      (row.kind === "post" && !!content.posts.find((p) => `/news/${p.slug}` === row.path)?.seo_description) ||
      ((row.kind === "page" || row.kind === "tool") && !!ROUTE_SEO_DEFAULTS[row.path]?.description);

    if (!seo.description.trim()) {
      missing.push({ key: `desc-${row.path}`, severity: "critical", path: row.path, label: row.label, detail: "No meta description at all.", ...editLink });
    } else if (!hasDedicated) {
      missing.push({
        key: `desc-${row.path}`,
        severity: "warning",
        path: row.path,
        label: row.label,
        detail: "No dedicated meta description — search engines get the content summary instead.",
        ...editLink,
      });
    }
    if (seo.title.length > SEO_LIMITS.titleMax) {
      titleLong.push({ key: `title-${row.path}`, severity: "warning", path: row.path, label: row.label, detail: `Title is ${seo.title.length} characters: “${seo.title}”`, ...editLink });
    }
    const len = seo.description.trim().length;
    if (len > 0 && (len < SEO_LIMITS.descriptionMin || len > SEO_LIMITS.descriptionMax)) {
      descRange.push({
        key: `len-${row.path}`,
        severity: "warning",
        path: row.path,
        label: row.label,
        detail: `Description is ${len} characters (aim for ${SEO_LIMITS.descriptionMin}–${SEO_LIMITS.descriptionMax}).`,
        ...editLink,
      });
    }
    if ((row.kind === "project" || row.kind === "post") && !seo.image) {
      images.push({
        key: `img-${row.path}`,
        severity: "info",
        path: row.path,
        label: row.label,
        detail: "No page-specific share image — links show the generic site card.",
        ...editLink,
      });
    }
  }

  // Duplicate titles
  const byTitle = new Map<string, SitePathRow[]>();
  for (const row of indexable) {
    const key = effectiveSeo(row).title.trim().toLowerCase();
    if (!key) continue;
    byTitle.set(key, [...(byTitle.get(key) ?? []), row]);
  }
  const duplicates: ChecklistIssue[] = [];
  for (const group of byTitle.values()) {
    if (group.length < 2) continue;
    for (const row of group) {
      duplicates.push({
        key: `dup-${row.path}`,
        severity: "warning",
        path: row.path,
        label: row.label,
        detail: `Same title as ${group.filter((g) => g !== row).map((g) => g.path).join(", ")}.`,
        fixHref: seoEditHref(row.path),
        fixLabel: "Edit SEO",
      });
    }
  }

  // Draft content
  const drafts: ChecklistIssue[] = rows
    .filter((r) => r.status === "draft")
    .map((r) => ({
      key: `draft-${r.path}`,
      severity: "info" as const,
      path: r.path,
      label: r.label,
      detail: r.kind === "post" ? "Draft or scheduled post — not visible on the site yet." : `Draft ${r.kind} — not visible on the site.`,
      fixHref: r.editHref ?? "/studio/website/seo",
      fixLabel: "Open in Studio",
    }));

  // Excluded from the sitemap / noindex
  const excluded: ChecklistIssue[] = rows
    .filter((r) => r.override && (!r.override.include_in_sitemap || !r.override.robots_index))
    .map((r) => ({
      key: `excl-${r.path}`,
      severity: "info" as const,
      path: r.path,
      label: r.label,
      detail: !r.override!.robots_index ? "Set to noindex — hidden from search results and the sitemap." : "Excluded from the sitemap.",
      fixHref: seoEditHref(r.path),
      fixLabel: "Edit SEO",
    }));

  // Redirect chains and redirects that shadow live pages
  const bySource = new Map(redirects.map((r) => [normalizeSitePath(r.source_path).toLowerCase(), r]));
  const redirectIssues: ChecklistIssue[] = [];
  const livePaths = new Set(live.map((r) => r.path.toLowerCase()));
  for (const rule of redirects) {
    const target = sitePathOf(rule.destination);
    if (target && bySource.has(target.toLowerCase())) {
      const next = bySource.get(target.toLowerCase())!;
      redirectIssues.push({
        key: `chain-${rule.id}`,
        severity: "warning",
        path: rule.source_path,
        label: `${rule.source_path} → ${rule.destination}`,
        detail: `Chain: the destination redirects again to ${next.destination}. Point it straight at the final URL.`,
        fixHref: "/studio/website/seo?view=redirects",
        fixLabel: "Edit redirects",
      });
    }
    if (livePaths.has(normalizeSitePath(rule.source_path).toLowerCase())) {
      redirectIssues.push({
        key: `shadow-${rule.id}`,
        severity: "warning",
        path: rule.source_path,
        label: `${rule.source_path} → ${rule.destination}`,
        detail: "This redirect hides a live page with the same path.",
        fixHref: "/studio/website/seo?view=redirects",
        fixLabel: "Edit redirects",
      });
    }
  }

  return {
    checkedPages: indexable.length,
    groups: [
      { id: "descriptions", title: "Meta descriptions", description: "Every indexable page should have its own description.", issues: missing },
      { id: "titles", title: `Titles over ${SEO_LIMITS.titleMax} characters`, description: "Long titles are cut off in search results.", issues: titleLong },
      {
        id: "description-length",
        title: `Descriptions outside ${SEO_LIMITS.descriptionMin}–${SEO_LIMITS.descriptionMax} characters`,
        description: "Short descriptions waste space; long ones are truncated.",
        issues: descRange,
      },
      { id: "duplicates", title: "Duplicate titles", description: "Each page needs a unique title.", issues: duplicates },
      { id: "images", title: "Missing share images", description: "Projects and posts look better on social media with their own image.", issues: images },
      { id: "drafts", title: "Draft content", description: "Unpublished items that won't appear on the site.", issues: drafts },
      { id: "excluded", title: "Hidden from search / sitemap", description: "Pages you have excluded on purpose — check they're still meant to be.", issues: excluded },
      { id: "redirects", title: "Redirect problems", description: "Chains slow visitors down and waste crawl budget.", issues: redirectIssues },
    ],
  };
}

// ---------------------------------------------------------------------------
// Redirect validation
// ---------------------------------------------------------------------------
const OWN_HOSTS = new Set(
  [siteConfig.url, "https://heyjohnry.com", "https://www.heyjohnry.com"].flatMap((u) => {
    try {
      return [new URL(u).host.toLowerCase()];
    } catch {
      return [];
    }
  })
);

/** Site path a redirect destination points at (relative or on our own host); null for other sites. */
export function sitePathOf(destination: string): string | null {
  if (destination.startsWith("/") && !destination.startsWith("//")) return normalizeSitePath(destination.split(/[?#]/)[0]!);
  try {
    const url = new URL(destination);
    if (OWN_HOSTS.has(url.host.toLowerCase())) return normalizeSitePath(url.pathname);
  } catch {
    // not a URL
  }
  return null;
}

export const zRedirectDestination = zRequired(2048).refine((v) => {
  if (v.startsWith("/")) return !v.startsWith("//") && !/\s/.test(v);
  try {
    const url = new URL(v);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}, "Use a site path (/new-page) or a full http(s):// URL.");

/**
 * Follows active redirects from `destination` and reports a loop back to
 * `source` (A → B → A), which would make both URLs unreachable.
 */
export function wouldLoop(source: string, destination: string, rules: { id: string; source_path: string; destination: string }[], selfId?: string): boolean {
  const start = normalizeSitePath(source).toLowerCase();
  const map = new Map(rules.filter((r) => r.id !== selfId).map((r) => [normalizeSitePath(r.source_path).toLowerCase(), r.destination]));
  let current = sitePathOf(destination)?.toLowerCase() ?? null;
  for (let hops = 0; current && hops < 20; hops++) {
    if (current === start) return true;
    const next = map.get(current);
    current = next ? (sitePathOf(next)?.toLowerCase() ?? null) : null;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Broken links (rows written by the daily link scanner)
// ---------------------------------------------------------------------------
/** broken_links plus the `ignored_at` column added by migration 20261211105000. */
export type BrokenLinkRow = BrokenLink & { ignored_at: string | null };
