import type { Metadata } from "next";
import { requireAdmin } from "@/lib/studio/auth";
import { listBlogCategories, listBlogTags } from "@/lib/studio/queries/cms-content";
import { PageHeader } from "@/components/studio/ui/primitives";
import { TaxonomyManager } from "@/components/studio/cms/blog/TaxonomyManager";
import { deleteCategory, deleteTag, saveCategory, saveTag } from "./actions";

export const metadata: Metadata = { title: "Blog categories & tags" };

export default async function BlogTaxonomyPage() {
  const { supabase } = await requireAdmin();
  const [categories, tags] = await Promise.all([listBlogCategories(supabase), listBlogTags(supabase)]);

  return (
    <>
      <PageHeader
        title="Categories & tags"
        description="Organize blog posts. Renaming updates every post on the site immediately."
        breadcrumbs={[{ label: "Website" }, { label: "Blog", href: "/studio/website/blog" }, { label: "Categories & tags" }]}
      />
      <TaxonomyManager
        categories={categories}
        tags={tags}
        saveCategory={saveCategory}
        deleteCategory={deleteCategory}
        saveTag={saveTag}
        deleteTag={deleteTag}
      />
    </>
  );
}
