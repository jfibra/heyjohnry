import "server-only";
import { unstable_cache } from "next/cache";
import { getSupabasePublic } from "@/lib/supabase/public";
import { SUPABASE_URL } from "@/lib/supabase/env";
import { CONTENT_TAGS } from "./tags";
import { SETTINGS_DEFAULTS, withDefaults } from "./defaults";
import { projects as staticProjects, type Project } from "@/data/projects";
import { caseStudyBodies } from "@/data/caseStudyBodies";
import { initialNewsPosts, type NewsPost } from "@/data/news";
import { toolsList, type ToolItem } from "@/data/tools";
import { experiences as staticExperiences, type ExperienceItem } from "@/data/experience";
import { skillGroups as staticSkillGroups, type SkillGroup, type SkillItem } from "@/data/skills";
import { servicesList, type ServiceItem } from "@/data/services";
import { homepageFaqs } from "@/data/faqs";
import { homepageSkillBars } from "@/data/homepage";
import { localDateString } from "@/lib/studio/date-range";
import { readingMinutes, wordCount } from "./reading";
import { normalizeYears, withCurrentYears } from "./years";
import { normalizeClaims, withVerifiedClaims } from "./claims";
import { isTodo, TODO_MARKER } from "@/lib/todo";
import type {
  BlogPost,
  DeveloperTool,
  Experience,
  Faq,
  PortfolioProject,
  ProjectImage,
  SeoPage,
  Service,
  SettingsKey,
  SettingsMap,
  Skill,
  SkillCategory,
  Testimonial,
} from "@/lib/studio/types";

/**
 * Public website content, read from Supabase with the publishable key (RLS:
 * published rows only), cached with tags so Studio edits appear immediately.
 * If the database is unreachable the bundled static content is served
 * instead, so the public site never breaks.
 */

const REVALIDATE_SECONDS = 3600;

class ContentUnavailable extends Error {}

function client() {
  const supabase = getSupabasePublic();
  if (!supabase) throw new ContentUnavailable("Supabase is not configured");
  return supabase;
}

async function cached<T>(
  keyParts: string[],
  tags: string[],
  fetcher: () => Promise<T>,
  fallback: () => T,
  revalidate = REVALIDATE_SECONDS
): Promise<T> {
  try {
    return await unstable_cache(fetcher, ["public-content", ...keyParts], { tags, revalidate })();
  } catch (err) {
    if (!(err instanceof ContentUnavailable)) {
      console.warn(`[content] ${keyParts.join(":")} unavailable, serving bundled content:`, err instanceof Error ? err.message : err);
    }
    return fallback();
  }
}

function check<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return (result.data ?? ([] as unknown)) as T;
}

// ---------------------------------------------------------------------------
// Images
// ---------------------------------------------------------------------------
const storageHost = (() => {
  try {
    return SUPABASE_URL ? new URL(SUPABASE_URL).hostname : null;
  } catch {
    return null;
  }
})();

/**
 * Returns `value` when next/image can render it (a site path or a Supabase
 * Storage public URL — the only remote host in next.config.ts), otherwise
 * `fallback`. Guards public pages against unusable CMS image URLs.
 */
export function safePublicImage(value: unknown, fallback: string): string;
export function safePublicImage(value: unknown, fallback: null): string | null;
export function safePublicImage(value: unknown, fallback: string | null): string | null {
  if (typeof value !== "string" || !value.trim()) return fallback;
  const url = value.trim();
  if (url.startsWith("/") && !url.startsWith("//")) return url;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:" && parsed.hostname === storageHost && parsed.pathname.startsWith("/storage/v1/object/public/")) {
      return url;
    }
  } catch {
    // not a URL
  }
  return fallback;
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------
export async function getPublicSettings<K extends SettingsKey>(key: K): Promise<SettingsMap[K]> {
  return cached(
    ["settings", key],
    [CONTENT_TAGS.settings],
    async () => {
      const row = check(await client().from("site_settings").select("value").eq("key", key).maybeSingle()) as { value: unknown } | null;
      return normalizeClaims(normalizeYears(withDefaults(key, row?.value)));
    },
    () => normalizeClaims(normalizeYears(SETTINGS_DEFAULTS[key]))
  );
}

/** When each public settings group (homepage, about, profile, …) was last saved; for sitemap lastmod. */
export async function getSettingsUpdatedAt(): Promise<Record<string, string>> {
  return cached(
    ["settings", "updated_at"],
    [CONTENT_TAGS.settings],
    async () => {
      const rows = check(await client().from("site_settings").select("key, updated_at")) as { key: string; updated_at: string }[];
      return Object.fromEntries(rows.map((r) => [r.key, r.updated_at]));
    },
    () => ({})
  );
}

// ---------------------------------------------------------------------------
// Portfolio
// ---------------------------------------------------------------------------
export interface PublicProject extends Project {
  gallery: { url: string; alt: string | null; caption: string | null }[];
  caseStudy?: string;
  seoTitle?: string;
  seoDescription?: string;
  ogImage?: string;
  updatedAt?: string;
}

const staticProjectBySlug = new Map(staticProjects.map((p) => [p.slug, p]));

function mapProject(row: PortfolioProject & { project_images?: ProjectImage[] }): PublicProject {
  const staticMatch = staticProjectBySlug.get(row.slug);
  const dbGallery = (row.project_images ?? [])
    .slice()
    .sort((a, b) => a.display_order - b.display_order)
    .map((img) => ({ url: img.url, alt: img.alt, caption: img.caption }));
  return {
    id: row.legacy_id || row.id,
    slug: row.slug,
    title: row.title,
    tagline: row.tagline,
    description: row.description,
    longDescription: row.long_description ?? undefined,
    category: row.category,
    tags: row.tags ?? [],
    image: row.thumbnail_url || `/images/projects/${row.slug}.jpg`,
    imageAlt: staticMatch?.imageAlt,
    liveUrl: row.live_url ?? "",
    githubUrl: row.github_url ?? undefined,
    featured: row.is_featured,
    badge: row.badge ?? undefined,
    clientName: row.client_name ?? undefined,
    clientLocation: row.client_location ?? undefined,
    metrics: row.metrics ?? [],
    challenges: row.challenges ?? undefined,
    solutions: row.solutions ?? undefined,
    caseStudy: row.case_study ?? undefined,
    seoTitle: row.seo_title ?? undefined,
    seoDescription: row.seo_description ?? undefined,
    ogImage: row.og_image_url ?? undefined,
    updatedAt: row.updated_at,
    gallery: dbGallery.length > 0 ? dbGallery : (staticMatch?.gallery ?? []),
  };
}

const staticProjectList = (): PublicProject[] =>
  staticProjects.map((p) => ({ ...p, gallery: p.gallery ?? [] }));

/**
 * Studio text wins; until a case study is written there, the long-form copy
 * in src/data/caseStudyBodies.ts is shown. Applied after the cache, so a
 * deploy changes it at once.
 */
const withCaseStudy = (p: PublicProject): PublicProject =>
  p.caseStudy?.trim() || !caseStudyBodies[p.slug] ? p : { ...p, caseStudy: caseStudyBodies[p.slug] };

export async function getPublishedProjects(): Promise<PublicProject[]> {
  const list = await cached(
    ["projects"],
    [CONTENT_TAGS.projects],
    async () => {
      const rows = check(
        await client()
          .from("projects")
          .select("*, project_images(*)")
          .eq("status", "published")
          .order("display_order", { ascending: true })
          .order("created_at", { ascending: true })
      ) as (PortfolioProject & { project_images: ProjectImage[] })[];
      // A project still holding TODO-JOHNRY placeholders is never public,
      // even if it is published by mistake.
      return rows
        .filter((row) => ![row.title, row.tagline, row.description].some((v) => typeof v === "string" && v.includes(TODO_MARKER)))
        .map(mapProject);
    },
    staticProjectList
  );
  return list.map(withCaseStudy);
}

export async function getProjectBySlug(slug: string): Promise<PublicProject | null> {
  const list = await getPublishedProjects();
  return list.find((p) => p.slug === slug) ?? null;
}

// ---------------------------------------------------------------------------
// Blog
// ---------------------------------------------------------------------------
export interface PublicPost extends NewsPost {
  seoTitle?: string;
  seoDescription?: string;
  updatedAt?: string;
  publishedAtIso?: string;
  /** Descriptive alt text for the cover image. */
  coverAlt?: string;
  /** 1200×630 social image. */
  ogImage?: string;
  wordCount?: number;
}

type PostRow = BlogPost & {
  blog_categories: { name: string; slug: string } | null;
  blog_post_tags: { blog_tags: { name: string } | null }[];
};

/** Cover for posts that have no artwork of their own. */
export const DEFAULT_POST_COVER = "/blog/default.png";

/**
 * Posts whose copy also lives in the repo (content/blog/*.md, compiled into
 * src/data/news.ts). The repo copy is served until the database row is
 * edited after the Markdown file's updatedAt day, so a rewrite ships with a
 * deploy and Studio edits made later still win.
 */
const repoPosts = new Map(initialNewsPosts.map((p) => [p.slug, p]));

function endOfDayManila(date: string): number {
  return Date.parse(`${date.slice(0, 10)}T23:59:59+08:00`);
}

function withRepoCopy(post: PublicPost): PublicPost {
  const repo = repoPosts.get(post.slug);
  // A search title from the Markdown applies until Studio sets its own.
  if (repo?.seoTitle && !post.seoTitle) post = { ...post, seoTitle: repo.seoTitle };
  if (!repo?.updatedAt) return post;
  const dbUpdated = post.updatedAt ? Date.parse(post.updatedAt) : 0;
  if (dbUpdated > endOfDayManila(repo.updatedAt)) return post;
  return {
    ...post,
    title: repo.title,
    excerpt: repo.excerpt,
    content: repo.content,
    tags: repo.tags.length ? repo.tags : post.tags,
    seoTitle: repo.seoTitle ?? post.seoTitle,
    seoDescription: repo.seoDescription ?? post.seoDescription,
    updatedAt: repo.updatedAt,
  };
}

/**
 * Covers: an image uploaded in Studio wins; otherwise the generated branded
 * cover (public/blog/<slug>.png), then the shared default. Old local photo
 * paths from the first import are no longer used.
 */
function postImages(slug: string, title: string, category: string, stored: string | null | undefined) {
  const uploaded = safePublicImage(stored, null);
  const repo = repoPosts.get(slug);
  if (uploaded && /^https:/i.test(uploaded)) {
    return { coverImage: uploaded, ogImage: uploaded, coverAlt: `Cover image for “${title}”` };
  }
  const generated = repo?.coverImage ?? (uploaded?.startsWith("/blog/") ? uploaded : null);
  return {
    coverImage: generated ?? DEFAULT_POST_COVER,
    ogImage: repo?.ogImage ?? generated ?? undefined,
    coverAlt: generated
      ? `Branded cover for “${title}”, ${/^[aeiou]/i.test(category) ? "an" : "a"} ${category} article by Johnry Fibra`
      : "HeyJohnry blog cover with the HeyJohnry logo and a code-bracket illustration",
  };
}

/** Derived fields every post gets, whichever source it came from. */
function finishPost(post: PublicPost, storedCover?: string | null): PublicPost {
  const words = wordCount(post.content);
  return {
    ...post,
    ...postImages(post.slug, post.title, post.category, storedCover ?? post.coverImage),
    readingTime: `${readingMinutes(post.content)} min read`,
    wordCount: words,
  };
}

function mapPost(row: PostRow): PublicPost {
  const post: PublicPost = {
    id: row.legacy_id || row.id,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    content: row.content,
    category: row.blog_categories?.name ?? "Engineering",
    tags: (row.blog_post_tags ?? []).map((t) => t.blog_tags?.name).filter((t): t is string => Boolean(t)),
    author: row.author_name,
    readingTime: "",
    publishedAt: row.published_at ? localDateString(new Date(row.published_at)) : "",
    publishedAtIso: row.published_at ?? undefined,
    seoTitle: row.seo_title ?? undefined,
    seoDescription: row.seo_description ?? undefined,
    updatedAt: row.updated_at,
  };
  return finishPost(withRepoCopy(post), row.cover_image_url);
}

export async function getPublishedPosts(): Promise<PublicPost[]> {
  return cached(
    ["posts"],
    [CONTENT_TAGS.posts],
    async () => {
      const rows = check(
        await client()
          .from("blog_posts")
          .select("*, blog_categories(name, slug), blog_post_tags(blog_tags(name))")
          .eq("status", "published")
          .lte("published_at", new Date().toISOString())
          .order("published_at", { ascending: false })
      ) as PostRow[];
      return rows.map(mapPost);
    },
    () => initialNewsPosts.map((p) => finishPost({ ...p }, p.coverImage)),
    // Short revalidation so scheduled posts appear close to their publish time
    300
  );
}

export async function getPostBySlug(slug: string): Promise<PublicPost | null> {
  const posts = await getPublishedPosts();
  return posts.find((p) => p.slug === slug) ?? null;
}

// ---------------------------------------------------------------------------
// Developer tools directory
// ---------------------------------------------------------------------------
export async function getPublishedTools(): Promise<ToolItem[]> {
  return cached(
    ["tools"],
    [CONTENT_TAGS.tools],
    async () => {
      const rows = check(
        await client().from("developer_tools").select("*").eq("status", "published").order("display_order")
      ) as DeveloperTool[];
      return rows.map((t) => ({
        id: t.slug,
        slug: t.slug,
        name: t.name,
        description: t.description,
        category: t.category,
        iconName: t.icon_name,
        popular: t.is_featured,
        newTool: t.is_new,
        badge: t.badge ?? undefined,
        tags: t.tags ?? [],
        url: t.url ?? undefined,
        updatedAt: t.updated_at,
      }));
    },
    () => toolsList
  );
}

// ---------------------------------------------------------------------------
// Services, FAQs, testimonials
// ---------------------------------------------------------------------------
export interface PublicService extends ServiceItem {
  summary?: string | null;
  priceLabel?: string | null;
  isFeatured?: boolean;
  ctaLabel?: string | null;
  ctaHref?: string | null;
  updatedAt?: string;
}

export async function getPublishedServices(): Promise<PublicService[]> {
  return cached(
    ["services"],
    [CONTENT_TAGS.services],
    async () => {
      // Explicit columns: the public key may only read these (price_label is
      // private; public_price_label is filled only when pricing is shown).
      const rows = check(
        await client()
          .from("services")
          .select("slug, title, icon, badge, description, outcomes, summary, public_price_label, is_featured, cta_label, cta_href, updated_at")
          .eq("status", "published")
          .order("display_order")
      ) as (Pick<Service, "slug" | "title" | "icon" | "badge" | "description" | "outcomes" | "summary" | "is_featured" | "cta_label" | "cta_href" | "updated_at"> & {
        public_price_label: string | null;
      })[];
      return rows.map((s) => ({
        slug: s.slug,
        title: s.title,
        icon: s.icon,
        badge: s.badge,
        description: s.description,
        outcomes: s.outcomes ?? [],
        summary: s.summary,
        priceLabel: s.public_price_label,
        isFeatured: s.is_featured,
        ctaLabel: s.cta_label,
        ctaHref: s.cta_href,
        updatedAt: s.updated_at,
      }));
    },
    () => servicesList
  );
}

export async function getPublishedFaqs(placement = "homepage"): Promise<{ q: string; a: string }[]> {
  return cached(
    ["faqs", placement],
    [CONTENT_TAGS.faqs],
    async () => {
      const rows = check(
        await client().from("faqs").select("*").eq("status", "published").eq("placement", placement).order("display_order")
      ) as Faq[];
      return rows.map((f) => ({
        q: withVerifiedClaims(withCurrentYears(f.question)),
        a: withVerifiedClaims(withCurrentYears(f.answer)),
      }));
    },
    () => (placement === "homepage" ? normalizeClaims(normalizeYears(homepageFaqs)) : [])
  );
}

export interface PublicTestimonial {
  id: string;
  clientName: string;
  clientTitle: string | null;
  company: string | null;
  content: string;
  avatarUrl: string | null;
  rating: number | null;
  isFeatured: boolean;
}

export async function getPublishedTestimonials(): Promise<PublicTestimonial[]> {
  return cached(
    ["testimonials"],
    [CONTENT_TAGS.testimonials],
    async () => {
      const rows = check(
        await client()
          .from("testimonials")
          .select("*")
          .eq("status", "published")
          .order("is_featured", { ascending: false })
          .order("display_order")
      ) as Testimonial[];
      return rows.map((t) => ({
        id: t.id,
        clientName: t.client_name,
        clientTitle: t.client_title,
        company: t.company,
        content: t.content,
        avatarUrl: t.avatar_url,
        rating: t.rating,
        isFeatured: t.is_featured,
      }));
    },
    () => []
  );
}

// ---------------------------------------------------------------------------
// Skills & experience
// ---------------------------------------------------------------------------
export type PublicSkillGroup = Omit<SkillGroup, "skills"> & { skills: (SkillItem & { percent?: number })[] };

export interface PublicSkills {
  /** About page groups (`percent` is set when Studio stores a proficiency) */
  groups: PublicSkillGroup[];
  /** Homepage skill bars */
  bars: { name: string; percent: number }[];
}

const LEVEL_PERCENT: Record<string, number> = { Specialized: 94, Advanced: 92, Proficient: 85, Intermediate: 72 };

export async function getPublicSkills(): Promise<PublicSkills> {
  return cached(
    ["skills"],
    [CONTENT_TAGS.skills],
    async () => {
      const rows = check(
        await client().from("skill_categories").select("*, skills(*)").eq("is_visible", true).order("display_order")
      ) as (SkillCategory & { skills: Skill[] })[];
      const sorted = (skills: Skill[]) => skills.filter((s) => s.is_visible).sort((a, b) => a.display_order - b.display_order);
      return {
        groups: rows
          .filter((c) => c.placement !== "homepage")
          .map((c) => ({
            category: c.name,
            description: c.description ?? "",
            color: c.color ?? "",
            skills: sorted(c.skills ?? []).map((s) => ({
              name: s.name,
              level: (["Advanced", "Proficient", "Specialized"].includes(s.level) ? s.level : "Proficient") as "Advanced" | "Proficient" | "Specialized",
              iconName: s.icon ?? "Code2",
              highlight: s.is_highlighted,
              ...(s.proficiency !== null && s.proficiency !== undefined ? { percent: s.proficiency } : {}),
            })),
          })),
        bars: rows
          .filter((c) => c.placement !== "about")
          .flatMap((c) => sorted(c.skills ?? []))
          .map((s) => ({ name: s.name, percent: s.proficiency ?? LEVEL_PERCENT[s.level] ?? 85 })),
      };
    },
    () => ({ groups: staticSkillGroups, bars: homepageSkillBars })
  );
}

/**
 * Employer names that were placeholders in the first import; like TODO-JOHNRY
 * values they are hidden until a real employer (or company type) is entered.
 */
const PLACEHOLDER_EMPLOYERS = new Set(["digital product studio", "web innovation lab"]);

function publicOrganization(value: string | null | undefined): string {
  const org = value?.trim() ?? "";
  return isTodo(org) || PLACEHOLDER_EMPLOYERS.has(org.toLowerCase()) ? "" : org;
}

export async function getPublicExperiences(): Promise<ExperienceItem[]> {
  return cached(
    ["experiences"],
    [CONTENT_TAGS.experiences],
    async () => {
      const rows = check(
        await client().from("experiences").select("*").eq("is_visible", true).order("display_order")
      ) as Experience[];
      return rows.map((e) => ({
        id: e.legacy_id || e.id,
        role: e.role,
        organization: publicOrganization(e.organization),
        period: e.period,
        location: e.location ?? "",
        description: withVerifiedClaims(withCurrentYears(e.description ?? "")),
        achievements: (e.achievements ?? []).map(withVerifiedClaims),
        skills: e.skills ?? [],
        type: (["Full-time", "Contract / Freelance", "Open Source"].includes(e.employment_type)
          ? e.employment_type
          : "Full-time") as ExperienceItem["type"],
      }));
    },
    () =>
      staticExperiences.map((e) => ({
        ...e,
        organization: publicOrganization(e.organization),
        description: withVerifiedClaims(e.description),
        achievements: e.achievements.map(withVerifiedClaims),
      }))
  );
}

// ---------------------------------------------------------------------------
// SEO overrides (Studio → SEO Management), layered over MyDailyKit
// ---------------------------------------------------------------------------
export async function getSeoOverrides(): Promise<SeoPage[]> {
  return cached(
    ["seo-pages"],
    [CONTENT_TAGS.seo],
    async () =>
      check(
        await client()
          .from("seo_pages")
          .select(
            "id, path, title, description, og_title, og_description, og_image_url, canonical_url, robots_index, robots_follow, include_in_sitemap, sitemap_priority, change_frequency, created_at, updated_at"
          )
      ) as SeoPage[],
    () => []
  );
}

export async function getSeoOverride(path: string): Promise<SeoPage | null> {
  const normalized = path === "/" ? "/" : path.replace(/\/+$/, "");
  const all = await getSeoOverrides();
  return all.find((p) => p.path === normalized) ?? null;
}
