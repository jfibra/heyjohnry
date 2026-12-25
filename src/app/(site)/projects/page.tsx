import type { Metadata } from "next";
import { getPublishedProjects } from "@/lib/content/public";
import { buildNextMetadata } from "@/lib/mydailykit";
import { PageJsonLd } from "@/components/seo/PageJsonLd";
import { getShownTestimonials } from "@/lib/content/testimonials";
import { TestimonialsSection } from "@/components/conversion/Testimonials";
import { RecommendationsSection } from "@/components/conversion/Recommendations";
import { projectCategories } from "@/data/projects";
import { visibleCaseStudy } from "@/lib/content/case-studies";
import ProjectsClient, { type ProjectCardData } from "./ProjectsClient";
import { requireSeo } from "@/data/seoKeywords";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbJsonLd } from "@/lib/seo/jsonld";

// Metadata and the CollectionPage JSON-LD live here, not in a layout, so the
// case-study pages under /projects don't inherit them.
export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata("/projects");
}

/**
 * Projects grid. Content comes from HeyJohnry Studio → Portfolio (published
 * projects, cached with the `content:projects` tag); when the database is
 * unavailable getPublishedProjects() serves the bundled src/data projects.
 */
export default async function ProjectsPage() {
  const [projects, testimonials] = await Promise.all([getPublishedProjects(), getShownTestimonials()]);

  // Known categories keep their original order; new ones from the CMS follow.
  const used = new Set(projects.map((p) => p.category));
  const known = projectCategories.filter((c) => c !== "All" && used.has(c));
  const extra = [...used].filter((c) => !(known as readonly string[]).includes(c));
  const categories = ["All", ...known, ...extra];

  const cards: ProjectCardData[] = projects.map((p) => {
    const result = visibleCaseStudy(p.slug, p.liveUrl).results[0];
    return {
      id: p.id,
      slug: p.slug,
      title: p.title,
      description: p.description,
      category: p.category,
      tags: p.tags,
      image: p.image,
      imageAlt: p.imageAlt,
      liveUrl: p.liveUrl,
      badge: p.badge,
      ...(result ? { result: { label: result.label, value: result.value } } : {}),
    };
  });

  return (
    <>
      <PageJsonLd path="/projects" />
      {/* Same trail as the banner breadcrumb in ProjectsClient */}
      <JsonLd data={[breadcrumbJsonLd([{ label: "Home", href: "/" }, { label: "Projects", href: "/projects" }])]} />
      <ProjectsClient
        heading={requireSeo("/projects").h1}
        intro={requireSeo("/projects").intro}
        projects={cards}
        categories={categories}
      />
      <RecommendationsSection className="border-t" />
      <TestimonialsSection items={testimonials} />
    </>
  );
}
