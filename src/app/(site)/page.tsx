import HomeClient, {
  type HomeClientProps,
  type HomeExperience,
  type HomePost,
  type HomeProject,
  type HomeTool,
} from "./HomeClient";
import {
  getPublicExperiences,
  getPublicSettings,
  getPublishedFaqs,
  getPublishedPosts,
  getPublishedProjects,
  getPublishedTools,
  safePublicImage as safeImage,
} from "@/lib/content/public";
import { homepageContent } from "@/data/homepage";
import { byPriority, visibleCaseStudy } from "@/lib/content/case-studies";
import { getShownTestimonials } from "@/lib/content/testimonials";
import { hasFreshPost } from "@/lib/content/dates";
import { ContentIcon } from "./content-icons";
import { Engagements } from "@/components/conversion/Engagements";
import { ProductionStack } from "@/components/conversion/ProductionStack";
import { TestimonialQuote, TestimonialsSection } from "@/components/conversion/Testimonials";
import { RecommendationsSection } from "@/components/conversion/Recommendations";
import { VerifiedElsewhere } from "@/components/conversion/VerifiedElsewhere";
import { withProcessFaqs, type FaqItem } from "@/lib/content/process-faqs";
import { siteConfig } from "@/data/siteConfig";
import { PHONE } from "@/lib/contact";
import { introVideo } from "@/data/introVideo";
import { IntroVideoSection } from "@/components/video/IntroVideoSection";
import { PERSON_ID } from "@/lib/mydailykit";
import { requireSeo } from "@/data/seoKeywords";
import type { HomepageSettings } from "@/lib/studio/types";
import {
  HOME_SECTION_KEYS,
  type HomeSectionKey,
} from "@/components/studio/cms/site/options";

/**
 * Homepage. Content comes from HeyJohnry Studio (site_settings.homepage and
 * the CMS tables) through the cached loaders in `@/lib/content/public`, which
 * fall back to the bundled content in `src/data` when the database is
 * unavailable. Any missing or malformed setting falls back field by field.
 * Metadata for "/" is produced by `(site)/layout.tsx`.
 */

const text = (value: unknown, fallback: string): string =>
  typeof value === "string" && value.trim() ? value : fallback;

function list<T>(
  value: unknown,
  fallback: T[],
  pick: (item: Record<string, unknown>) => T | null
): T[] {
  if (!Array.isArray(value)) return fallback;
  const items = value
    .filter((v): v is Record<string, unknown> => !!v && typeof v === "object")
    .map(pick)
    .filter((v): v is T => v !== null);
  return items.length > 0 ? items : fallback;
}

const strings = (value: unknown, fallback: string[]): string[] => {
  if (!Array.isArray(value)) return fallback;
  const items = value.filter(
    (v): v is string => typeof v === "string" && v.trim().length > 0
  );
  return items.length > 0 ? items : fallback;
};

const link = (value: unknown, fallback: { label: string; href: string }) => {
  const v = (value ?? {}) as { label?: unknown; href?: unknown };
  return { label: text(v.label, fallback.label), href: text(v.href, fallback.href) };
};

function resolveContent(stored: HomepageSettings): HomepageSettings {
  const d = homepageContent;
  return {
    hero_badge: text(stored.hero_badge, d.hero_badge),
    hero_title: text(stored.hero_title, d.hero_title),
    hero_role: text(stored.hero_role, d.hero_role),
    hero_description: text(stored.hero_description, d.hero_description),
    hero_image: safeImage(stored.hero_image, d.hero_image),
    hero_image_alt: text(stored.hero_image_alt, d.hero_image_alt),
    hero_location_label: text(stored.hero_location_label, d.hero_location_label),
    cta_primary: link(stored.cta_primary, d.cta_primary),
    cta_secondary: link(stored.cta_secondary, d.cta_secondary),
    marquee_items: strings(stored.marquee_items, d.marquee_items),
    about_eyebrow: text(stored.about_eyebrow, d.about_eyebrow),
    about_title: text(stored.about_title, d.about_title),
    about_description: text(stored.about_description, d.about_description),
    about_body: text(stored.about_body, d.about_body),
    // A "Phone" row always shows the number from src/lib/contact.ts, whatever Studio has stored.
    personal_info: list(stored.personal_info, d.personal_info, (i) =>
      typeof i.label === "string" && typeof i.value === "string"
        ? { label: i.label, value: /^phone$/i.test(i.label.trim()) ? PHONE.display : i.value }
        : null
    ),
    stats: list(stored.stats, d.stats, (i) => {
      const value = Number(i.value);
      return Number.isFinite(value) && typeof i.label === "string"
        ? { value, suffix: typeof i.suffix === "string" ? i.suffix : "", label: i.label }
        : null;
    }),
    service_highlights: list(stored.service_highlights, d.service_highlights, (i) =>
      typeof i.title === "string"
        ? {
            title: i.title,
            icon: typeof i.icon === "string" ? i.icon : "LayoutDashboard",
            description: typeof i.description === "string" ? i.description : "",
            href: text(i.href, "/services"),
          }
        : null
    ),
    capability_milestones: list(stored.capability_milestones, d.capability_milestones, (i) =>
      typeof i.title === "string"
        ? {
            title: i.title,
            subtitle: typeof i.subtitle === "string" ? i.subtitle : "",
            description: typeof i.description === "string" ? i.description : "",
          }
        : null
    ),
    client_platforms: strings(stored.client_platforms, d.client_platforms),
    featured_project_slugs: strings(stored.featured_project_slugs, []),
  };
}

/** Status and the first filled-in result for a portfolio card. */
function cardCaseStudy(slug: string, liveUrl: string | undefined) {
  const cs = visibleCaseStudy(slug, liveUrl);
  const first = cs.results[0];
  return {
    status: cs.status,
    ...(first ? { result: { label: first.label, value: first.value } } : {}),
  };
}

/** FAQPage for exactly the questions the homepage shows (none when the section is hidden). */
function faqPageJsonLd(faqs: FaqItem[]) {
  if (faqs.length === 0) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": `${siteConfig.url}/#faq`,
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

/** VideoObject for the intro video (none when the section is hidden). */
function videoJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    "@id": `${siteConfig.url}/#intro-video`,
    name: introVideo.title,
    description: introVideo.description,
    thumbnailUrl: [`${siteConfig.url}${introVideo.poster}`],
    contentUrl: `${siteConfig.url}${introVideo.src}`,
    uploadDate: introVideo.uploadDate,
    duration: introVideo.isoDuration,
    inLanguage: "en",
    creator: { "@id": PERSON_ID },
  };
}

export default async function HomePage() {
  const [
    stored,
    projects,
    posts,
    tools,
    studioFaqs,
    experiences,
    testimonials,
  ] = await Promise.all([
    getPublicSettings("homepage"),
    getPublishedProjects(),
    getPublishedPosts(),
    getPublishedTools(),
    getPublishedFaqs("homepage"),
    getPublicExperiences(),
    getShownTestimonials(),
  ]);

  const content = resolveContent(stored);
  const hiddenRaw = (stored as HomepageSettings & { hidden_sections?: unknown })
    .hidden_sections;
  const hiddenSections = (Array.isArray(hiddenRaw) ? hiddenRaw : []).filter(
    (key): key is HomeSectionKey =>
      (HOME_SECTION_KEYS as string[]).includes(key as string)
  );

  // Studio FAQs plus the process questions (cost, timeline, handoff,
  // maintenance, communication) whose answers are real.
  const faqs = withProcessFaqs(studioFaqs);

  // Carousel: the slugs picked in Studio (in that order), otherwise every
  // published project by case-study priority (src/data/caseStudies.ts).
  const bySlug = new Map(projects.map((p) => [p.slug, p]));
  const picked = content.featured_project_slugs
    .map((slug) => bySlug.get(slug))
    .filter((p): p is (typeof projects)[number] => Boolean(p));
  const carousel: HomeProject[] = (picked.length > 0 ? picked : byPriority(projects)).map(
    (p) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      tagline: p.tagline,
      image: safeImage(p.image, `/images/projects/${p.slug}.jpg`),
      liveUrl: p.liveUrl,
      category: p.category,
      badge: p.badge,
      ...cardCaseStudy(p.slug, p.liveUrl),
      tags: p.tags,
    })
  );

  // Tools spotlight: featured tools first, four cards.
  const spotlight: HomeTool[] = [
    ...tools.filter((t) => t.popular),
    ...tools.filter((t) => !t.popular),
  ]
    .slice(0, 4)
    .map((t) => ({
      id: t.id,
      slug: t.slug,
      name: t.name,
      description: t.description,
      icon: <ContentIcon name={t.iconName} className="w-5 h-5" />,
      badge: t.badge,
      href: t.url || `/tools/${t.slug}`,
    }));

  // "Latest from the blog" hides itself once the newest post is over 120 days old.
  const freshPosts = hasFreshPost(posts.map((p) => p.publishedAt)) ? posts : [];
  const latestPosts: HomePost[] = freshPosts.slice(0, 3).map((p) => ({
    id: p.id,
    slug: p.slug,
    title: p.title,
    excerpt: p.excerpt,
    category: p.category,
    publishedAt: p.publishedAt,
    author: p.author,
    readingTime: p.readingTime,
    coverImage: safeImage(p.coverImage, null) ?? undefined,
    coverAlt: p.coverAlt,
    updatedAt: p.updatedAt,
  }));

  const timeline: HomeExperience[] = experiences.map((e) => ({
    id: e.id,
    role: e.role,
    organization: e.organization,
    location: e.location,
    period: e.period,
    description: e.description,
  }));


  // The H1 comes from the keyword map, not Studio's hero title / role fields.
  const [name, role = ""] = requireSeo("/").h1.split(" — ");

  const props: HomeClientProps = {
    content,
    heading: { name, role },
    serviceIcons: content.service_highlights.map((srv) => (
      <ContentIcon key={srv.title} name={srv.icon} fallback="LayoutDashboard" className="w-7 h-7" />
    )),
    hiddenSections,
    projects: carousel,
    posts: latestPosts,
    tools: spotlight,
    toolCount: tools.length,
    experiences: timeline,
    faqs,
    testimonials: (
      <>
        <RecommendationsSection />
        <TestimonialsSection items={testimonials} />
      </>
    ),
    engagements: <Engagements />,
    productionStack: <ProductionStack />,
    contactProof: (
      <>
        <TestimonialQuote item={testimonials[0]} />
        <VerifiedElsewhere />
      </>
    ),
    introVideo: (
      <IntroVideoSection
        placement="home"
        bookCall
        className="relative py-20 sm:py-28 px-4 sm:px-6 lg:px-8 bg-[#0d0d0d] border-b border-white/8"
      />
    ),
  };

  const faqSchema = hiddenSections.includes("faq") ? null : faqPageJsonLd(faqs);
  const videoSchema = hiddenSections.includes("video") ? null : videoJsonLd();

  return (
    <>
      {[faqSchema, videoSchema].map(
        (schema, i) =>
          schema && (
            <script
              key={i}
              type="application/ld+json"
              dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }}
            />
          )
      )}
      <HomeClient {...props} />
    </>
  );
}
