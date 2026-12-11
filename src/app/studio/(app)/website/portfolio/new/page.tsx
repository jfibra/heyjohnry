import type { Metadata } from "next";
import { requireAdmin } from "@/lib/studio/auth";
import { listProjectCategories, nextDisplayOrder } from "@/lib/studio/queries/cms-content";
import { projectCategories } from "@/data/projects";
import { PageHeader } from "@/components/studio/ui/primitives";
import { ProjectForm } from "@/components/studio/cms/portfolio/ProjectForm";
import { saveProject } from "../actions";

export const metadata: Metadata = { title: "New project" };

export default async function NewProjectPage() {
  const { supabase } = await requireAdmin();
  const [categories, nextOrder] = await Promise.all([listProjectCategories(supabase), nextDisplayOrder(supabase, "projects")]);
  const suggestions = [...new Set([...categories, ...projectCategories.filter((c) => c !== "All")])];

  return (
    <>
      <PageHeader
        title="New project"
        description="Save as a draft first; the gallery becomes available once the project exists."
        breadcrumbs={[{ label: "Website" }, { label: "Portfolio", href: "/studio/website/portfolio" }, { label: "New project" }]}
      />
      <ProjectForm project={null} categories={suggestions} nextOrder={nextOrder} action={saveProject} />
    </>
  );
}
