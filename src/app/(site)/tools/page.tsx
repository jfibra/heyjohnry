import type { Metadata } from "next";
import { getPublishedTools } from "@/lib/content/public";
import { buildNextMetadata } from "@/lib/mydailykit";
import { PageJsonLd } from "@/components/seo/PageJsonLd";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbJsonLd } from "@/lib/seo/jsonld";
import { ContentIcon } from "../content-icons";
import ToolsDirectory, { type DirectoryTool } from "./ToolsDirectory";
import { requireSeo, seoFor } from "@/data/seoKeywords";

/**
 * Free tools directory. Listing, order, badges and copy come from Studio →
 * Website → Developer tools (published rows only), falling back to the
 * bundled list in src/data/tools.ts when the database is unavailable. Tools
 * with a page in code show the one-line description from the keyword map
 * (src/data/seoKeywords.ts → hubLine), which uses the page's primary keyword.
 */
export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata("/tools");
}

export default async function ToolsPage() {
  const tools = await getPublishedTools();
  const directory: DirectoryTool[] = tools.map((tool) => ({
    id: tool.id,
    slug: tool.slug,
    name: tool.name,
    description: (!tool.url && seoFor(`/tools/${tool.slug}`)?.hubLine) || tool.description,
    category: tool.category,
    badge: tool.badge,
    tags: tool.tags,
    href: tool.url || `/tools/${tool.slug}`,
    icon: <ContentIcon name={tool.iconName} className="w-5 h-5" />,
  }));

  const seo = requireSeo("/tools");
  return (
    <>
      <PageJsonLd path="/tools" />
      {/* Same trail as the banner breadcrumb in ToolsDirectory */}
      <JsonLd data={[breadcrumbJsonLd([{ label: "Home", href: "/" }, { label: "Free Tools", href: "/tools" }])]} />
      <ToolsDirectory heading={seo.h1} intro={seo.intro} tools={directory} />
    </>
  );
}
