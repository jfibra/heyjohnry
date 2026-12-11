import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/studio/auth";
import { param, type StudioPageProps } from "@/lib/studio/page";
import { formatDateTime } from "@/lib/studio/format";
import { getPortfolioProject, listProjectCategories, zId } from "@/lib/studio/queries/cms-content";
import { projectCategories } from "@/data/projects";
import { StudioIcon } from "@/components/studio/icons";
import { ButtonLink, Notice, PageHeader, StatusBadge } from "@/components/studio/ui/primitives";
import { ActionButton } from "@/components/studio/ui/forms";
import { ProjectForm } from "@/components/studio/cms/portfolio/ProjectForm";
import { ProjectGallery } from "@/components/studio/cms/portfolio/ProjectGallery";
import { addProjectImage, deleteProject, deleteProjectImage, moveProjectImage, saveProject, updateProjectImage } from "../actions";

export const metadata: Metadata = { title: "Edit project" };

export default async function EditProjectPage({ params, searchParams }: StudioPageProps<{ id: string }>) {
  const { supabase } = await requireAdmin();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!zId.safeParse(id).success) notFound();

  const [record, categories] = await Promise.all([getPortfolioProject(supabase, id), listProjectCategories(supabase)]);
  if (!record) notFound();
  const { project, images } = record;
  const suggestions = [...new Set([...categories, ...projectCategories.filter((c) => c !== "All")])];

  return (
    <>
      <PageHeader
        title={project.title}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge status={project.status} />
            <span>Last updated {formatDateTime(project.updated_at)}</span>
            {project.published_at && <span>· First published {formatDateTime(project.published_at)}</span>}
          </span>
        }
        breadcrumbs={[{ label: "Website" }, { label: "Portfolio", href: "/studio/website/portfolio" }, { label: project.title }]}
        actions={
          <>
            {project.status === "published" && (
              <ButtonLink href={`/projects/${project.slug}`} target="_blank" rel="noopener noreferrer" size="sm">
                <StudioIcon name="ExternalLink" className="h-4 w-4" /> View on site
              </ButtonLink>
            )}
            <ActionButton
              action={deleteProject.bind(null, project.id)}
              confirm={`Delete “${project.title}” and its gallery? This cannot be undone.`}
              variant="ghost"
              size="sm"
              className="text-red-600 hover:bg-red-50 hover:text-red-700"
            >
              <StudioIcon name="Trash2" className="h-4 w-4" /> Delete
            </ActionButton>
          </>
        }
      />

      {param(sp, "created") === "1" && (
        <Notice tone="success" title="Project created" className="mb-6">
          {project.status === "published" ? "It is live on /projects." : "It is saved as a draft."} You can now add gallery images below.
        </Notice>
      )}

      <div className="space-y-6">
        <ProjectForm project={project} categories={suggestions} nextOrder={project.display_order} action={saveProject} />
        <ProjectGallery
          projectId={project.id}
          images={images}
          addImage={addProjectImage}
          updateImage={updateProjectImage}
          moveImage={moveProjectImage}
          deleteImage={deleteProjectImage}
        />
      </div>
    </>
  );
}
