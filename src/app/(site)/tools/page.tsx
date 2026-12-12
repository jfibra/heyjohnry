import type { Metadata } from "next";
import { getPublishedTools } from "@/lib/content/public";
import { buildNextMetadata } from "@/lib/mydailykit";
import { PageJsonLd } from "@/components/seo/PageJsonLd";
import { ContentIcon } from "../content-icons";
import ToolsDirectory, { type DirectoryTool } from "./ToolsDirectory";
import { requireSeo } from "@/data/seoKeywords";

/**
 * Free tools directory. Listing, order, badges and copy come from Studio →
 * Website → Developer tools (published rows only), falling back to the
 * bundled list in src/data/tools.ts when the database is unavailable.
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
    description: tool.description,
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
      <ToolsDirectory heading={seo.h1} intro={seo.intro} tools={directory} />
    </>
  );
}
