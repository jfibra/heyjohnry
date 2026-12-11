import type { Metadata } from "next";
import { requireAdmin } from "@/lib/studio/auth";
import { oneOf, type StudioPageProps } from "@/lib/studio/page";
import { StudioIcon } from "@/components/studio/icons";
import { ButtonLink, PageHeader } from "@/components/studio/ui/primitives";
import { LinkTabs } from "@/components/studio/ui/filters";
import { PagesView } from "./PagesView";
import { RedirectsView } from "./RedirectsView";
import { BrokenLinksView } from "./BrokenLinksView";
import { ChecklistView } from "./ChecklistView";
import { SearchConsoleView } from "./SearchConsoleView";

export const metadata: Metadata = { title: "SEO management" };

const VIEWS = ["pages", "redirects", "links", "checklist", "search-console"] as const;

export default async function SeoPage({ searchParams }: StudioPageProps) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const view = oneOf(sp, "view", VIEWS, "pages")!;

  const [redirects, openLinks] = await Promise.all([
    supabase.from("redirects").select("id", { count: "exact", head: true }).eq("is_active", true),
    supabase.from("broken_links").select("id", { count: "exact", head: true }).is("resolved_at", null).is("ignored_at", null),
  ]);

  return (
    <>
      <PageHeader
        title="SEO management"
        description="Per-page titles, descriptions and indexing, redirects, broken links and an on-site SEO checklist."
        breadcrumbs={[{ label: "Website" }, { label: "SEO" }]}
        actions={
          <>
            <ButtonLink href="/sitemap.xml" target="_blank" rel="noopener noreferrer" size="sm">
              <StudioIcon name="FileText" className="h-4 w-4" /> sitemap.xml
            </ButtonLink>
            <ButtonLink href="/robots.txt" target="_blank" rel="noopener noreferrer" size="sm" variant="ghost">
              robots.txt
            </ButtonLink>
          </>
        }
      >
        <LinkTabs
          tabs={[
            { label: "Pages", href: "/studio/website/seo" },
            { label: "Redirects", href: "/studio/website/seo?view=redirects", count: redirects.count ?? 0 },
            { label: "Broken links", href: "/studio/website/seo?view=links", count: openLinks.count ?? 0 },
            { label: "Checklist", href: "/studio/website/seo?view=checklist" },
            { label: "Search Console", href: "/studio/website/seo?view=search-console" },
          ]}
        />
      </PageHeader>

      {view === "pages" && <PagesView supabase={supabase} sp={sp} />}
      {view === "redirects" && <RedirectsView supabase={supabase} />}
      {view === "links" && <BrokenLinksView supabase={supabase} sp={sp} />}
      {view === "checklist" && <ChecklistView supabase={supabase} />}
      {view === "search-console" && <SearchConsoleView supabase={supabase} />}
    </>
  );
}
