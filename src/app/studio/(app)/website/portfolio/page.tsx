import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/studio/auth";
import { oneOf, param, type StudioPageProps } from "@/lib/studio/page";
import { formatDateTime, timeAgo } from "@/lib/studio/format";
import { cn } from "@/lib/studio/cn";
import { countByStatus, listPortfolioProjects } from "@/lib/studio/queries/cms-content";
import { StudioIcon } from "@/components/studio/icons";
import { ButtonLink, Card, EmptyState, Notice, PageHeader, StatusBadge, Table, TBody, TD, TH, THead, TR } from "@/components/studio/ui/primitives";
import { ActionButton } from "@/components/studio/ui/forms";
import { FilterSelect, SearchInput } from "@/components/studio/ui/filters";
import { moveProject, toggleProjectFeatured, toggleProjectStatus } from "./actions";

export const metadata: Metadata = { title: "Portfolio" };

export default async function PortfolioListPage({ searchParams }: StudioPageProps) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const q = param(sp, "q")?.trim() ?? "";
  const status = oneOf(sp, "status", ["draft", "published"] as const);
  const filtered = Boolean(q || status);

  const [projects, counts] = await Promise.all([listPortfolioProjects(supabase, { q, status }), countByStatus(supabase, "projects")]);

  return (
    <>
      <PageHeader
        title="Portfolio"
        description={`${counts.total} project${counts.total === 1 ? "" : "s"} · ${counts.published} published · ${counts.draft} draft. Published projects appear on /projects in this order.`}
        breadcrumbs={[{ label: "Website" }, { label: "Portfolio" }]}
        actions={
          <>
            <ButtonLink href="/projects" target="_blank" rel="noopener noreferrer" size="sm">
              <StudioIcon name="ExternalLink" className="h-4 w-4" /> View page
            </ButtonLink>
            <ButtonLink href="/studio/website/portfolio/new" variant="primary" size="sm">
              <StudioIcon name="Plus" className="h-4 w-4" /> New project
            </ButtonLink>
          </>
        }
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <SearchInput placeholder="Search projects…" />
          <FilterSelect
            param="status"
            label="Filter by status"
            allLabel="All statuses"
            options={[
              { value: "published", label: "Published" },
              { value: "draft", label: "Drafts" },
            ]}
          />
        </div>
      </PageHeader>

      {param(sp, "deleted") === "1" && (
        <Notice tone="success" className="mb-4">
          Project deleted.
        </Notice>
      )}

      <Card>
        {projects.length === 0 ? (
          <EmptyState
            icon="FolderKanban"
            title={filtered ? "No projects match these filters" : "No portfolio projects yet"}
            description={
              filtered
                ? "Try a different search or status."
                : "Create your first project. Until then the public /projects page shows the bundled default projects."
            }
            action={
              !filtered && (
                <ButtonLink href="/studio/website/portfolio/new" variant="primary" size="sm">
                  <StudioIcon name="Plus" className="h-4 w-4" /> New project
                </ButtonLink>
              )
            }
          />
        ) : (
          <>
            {filtered && <p className="border-b border-zinc-100 px-4 py-2 text-xs text-zinc-500">Clear the filters to reorder projects.</p>}
            <Table>
              <THead>
                <tr>
                  <TH className="w-20">Order</TH>
                  <TH>Project</TH>
                  <TH className="hidden md:table-cell">Category</TH>
                  <TH>Status</TH>
                  <TH align="center">Featured</TH>
                  <TH className="hidden lg:table-cell">Updated</TH>
                  <TH align="right">
                    <span className="sr-only">Actions</span>
                  </TH>
                </tr>
              </THead>
              <TBody>
                {projects.map((project, index) => (
                  <TR key={project.id}>
                    <TD>
                      <div className="flex items-center gap-1">
                        {!filtered && (
                          <div className="flex flex-col">
                            <ActionButton
                              action={moveProject.bind(null, project.id, "up")}
                              disabled={index === 0}
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6"
                              title={`Move ${project.title} up`}
                            >
                              <StudioIcon name="ChevronUp" className="h-4 w-4" />
                            </ActionButton>
                            <ActionButton
                              action={moveProject.bind(null, project.id, "down")}
                              disabled={index === projects.length - 1}
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6"
                              title={`Move ${project.title} down`}
                            >
                              <StudioIcon name="ChevronDown" className="h-4 w-4" />
                            </ActionButton>
                          </div>
                        )}
                        <span className="text-xs tabular-nums text-zinc-500">{project.display_order}</span>
                      </div>
                    </TD>
                    <TD>
                      <div className="flex min-w-[200px] items-center gap-3">
                        <span className="flex h-10 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md border border-zinc-200 bg-zinc-100">
                          {project.thumbnail_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={project.thumbnail_url} alt="" className="h-full w-full object-cover object-top" loading="lazy" />
                          ) : (
                            <StudioIcon name="Image" className="h-4 w-4 text-zinc-400" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <Link href={`/studio/website/portfolio/${project.id}`} className="block truncate font-medium text-zinc-900 hover:text-[#e40a2d]">
                            {project.title}
                          </Link>
                          <p className="truncate font-mono text-[11px] text-zinc-500">/projects/{project.slug}</p>
                        </div>
                      </div>
                    </TD>
                    <TD className="hidden md:table-cell">{project.category}</TD>
                    <TD>
                      <StatusBadge status={project.status} />
                    </TD>
                    <TD align="center">
                      <ActionButton
                        action={toggleProjectFeatured.bind(null, project.id)}
                        variant="ghost"
                        size="icon"
                        className={cn("h-8 w-8", project.is_featured ? "text-amber-500 hover:text-amber-600" : "text-zinc-300 hover:text-zinc-500")}
                        title={project.is_featured ? `Remove ${project.title} from featured` : `Mark ${project.title} as featured`}
                      >
                        <StudioIcon name="Star" className="h-4 w-4" fill={project.is_featured ? "currentColor" : "none"} />
                      </ActionButton>
                    </TD>
                    <TD className="hidden whitespace-nowrap text-xs text-zinc-500 lg:table-cell">
                      <time dateTime={project.updated_at} title={formatDateTime(project.updated_at)}>
                        {timeAgo(project.updated_at)}
                      </time>
                    </TD>
                    <TD align="right">
                      <div className="flex items-center justify-end gap-1">
                        <ActionButton action={toggleProjectStatus.bind(null, project.id)} size="sm" variant="secondary">
                          {project.status === "published" ? "Unpublish" : "Publish"}
                        </ActionButton>
                        {project.status === "published" && (
                          <Link
                            href={`/projects/${project.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                            title="View on site"
                            aria-label={`View ${project.title} on the site`}
                          >
                            <StudioIcon name="ExternalLink" className="h-4 w-4" />
                          </Link>
                        )}
                        <Link
                          href={`/studio/website/portfolio/${project.id}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                          title="Edit"
                          aria-label={`Edit ${project.title}`}
                        >
                          <StudioIcon name="Pencil" className="h-4 w-4" />
                        </Link>
                      </div>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </>
        )}
      </Card>
    </>
  );
}
