import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/studio/auth";
import { oneOf, param, type StudioPageProps } from "@/lib/studio/page";
import { formatDateTime, timeAgo } from "@/lib/studio/format";
import { cn } from "@/lib/studio/cn";
import { countByStatus, listServices } from "@/lib/studio/queries/cms-content";
import { StudioIcon } from "@/components/studio/icons";
import { Badge, ButtonLink, Card, EmptyState, Notice, PageHeader, StatusBadge, Table, TBody, TD, TH, THead, TR } from "@/components/studio/ui/primitives";
import { ActionButton } from "@/components/studio/ui/forms";
import { FilterSelect, SearchInput } from "@/components/studio/ui/filters";
import { ServiceIcon } from "@/components/studio/cms/services/icons";
import { moveService, toggleServiceFeatured, toggleServiceStatus } from "./actions";

export const metadata: Metadata = { title: "Services" };

export default async function ServicesListPage({ searchParams }: StudioPageProps) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const q = param(sp, "q")?.trim() ?? "";
  const status = oneOf(sp, "status", ["draft", "published"] as const);
  const filtered = Boolean(q || status);

  const [services, counts] = await Promise.all([listServices(supabase, { q, status }), countByStatus(supabase, "services")]);

  return (
    <>
      <PageHeader
        title="Services"
        description={`${counts.total} service${counts.total === 1 ? "" : "s"} · ${counts.published} published. Published services appear on /services in this order.`}
        breadcrumbs={[{ label: "Website" }, { label: "Services" }]}
        actions={
          <>
            <ButtonLink href="/services" target="_blank" rel="noopener noreferrer" size="sm">
              <StudioIcon name="ExternalLink" className="h-4 w-4" /> View page
            </ButtonLink>
            <ButtonLink href="/studio/website/services/new" variant="primary" size="sm">
              <StudioIcon name="Plus" className="h-4 w-4" /> New service
            </ButtonLink>
          </>
        }
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <SearchInput placeholder="Search services…" />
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
          Service deleted.
        </Notice>
      )}

      <Card>
        {services.length === 0 ? (
          <EmptyState
            icon="Layers"
            title={filtered ? "No services match these filters" : "No services yet"}
            description={
              filtered ? "Try a different search or status." : "Add a service. Until then the public /services page shows the bundled default services."
            }
            action={
              !filtered && (
                <ButtonLink href="/studio/website/services/new" variant="primary" size="sm">
                  <StudioIcon name="Plus" className="h-4 w-4" /> New service
                </ButtonLink>
              )
            }
          />
        ) : (
          <>
            {filtered && <p className="border-b border-zinc-100 px-4 py-2 text-xs text-zinc-500">Clear the filters to reorder services.</p>}
            <Table>
              <THead>
                <tr>
                  <TH className="w-20">Order</TH>
                  <TH>Service</TH>
                  <TH>Status</TH>
                  <TH align="center">Featured</TH>
                  <TH className="hidden md:table-cell">Pricing</TH>
                  <TH className="hidden lg:table-cell">Updated</TH>
                  <TH align="right">
                    <span className="sr-only">Actions</span>
                  </TH>
                </tr>
              </THead>
              <TBody>
                {services.map((service, index) => (
                  <TR key={service.id}>
                    <TD>
                      <div className="flex items-center gap-1">
                        {!filtered && (
                          <div className="flex flex-col">
                            <ActionButton
                              action={moveService.bind(null, service.id, "up")}
                              disabled={index === 0}
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6"
                              title={`Move ${service.title} up`}
                            >
                              <StudioIcon name="ChevronUp" className="h-4 w-4" />
                            </ActionButton>
                            <ActionButton
                              action={moveService.bind(null, service.id, "down")}
                              disabled={index === services.length - 1}
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6"
                              title={`Move ${service.title} down`}
                            >
                              <StudioIcon name="ChevronDown" className="h-4 w-4" />
                            </ActionButton>
                          </div>
                        )}
                        <span className="text-xs tabular-nums text-zinc-500">{service.display_order}</span>
                      </div>
                    </TD>
                    <TD>
                      <div className="flex min-w-[200px] items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-studio-wash text-studio-ink" aria-hidden>
                          <ServiceIcon name={service.icon} className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link href={`/studio/website/services/${service.id}`} className="font-medium text-zinc-900 hover:text-studio">
                              {service.title}
                            </Link>
                            {service.badge && <Badge>{service.badge}</Badge>}
                          </div>
                          <p className="truncate font-mono text-[11px] text-zinc-500">{service.slug}</p>
                        </div>
                      </div>
                    </TD>
                    <TD>
                      <StatusBadge status={service.status} />
                    </TD>
                    <TD align="center">
                      <ActionButton
                        action={toggleServiceFeatured.bind(null, service.id)}
                        variant="ghost"
                        size="icon"
                        className={cn("h-8 w-8", service.is_featured ? "text-amber-500 hover:text-amber-600" : "text-zinc-300 hover:text-zinc-500")}
                        title={service.is_featured ? `Remove ${service.title} from featured` : `Mark ${service.title} as featured`}
                      >
                        <StudioIcon name="Star" className="h-4 w-4" fill={service.is_featured ? "currentColor" : "none"} />
                      </ActionButton>
                    </TD>
                    <TD className="hidden text-xs md:table-cell">
                      {service.price_label ? (
                        <span className={service.show_pricing ? "text-zinc-800" : "text-zinc-400"} title={service.show_pricing ? "Shown on the site" : "Hidden on the site"}>
                          {service.price_label}
                          {!service.show_pricing && " (hidden)"}
                        </span>
                      ) : (
                        <span className="text-zinc-400">—</span>
                      )}
                    </TD>
                    <TD className="hidden whitespace-nowrap text-xs text-zinc-500 lg:table-cell">
                      <time dateTime={service.updated_at} title={formatDateTime(service.updated_at)}>
                        {timeAgo(service.updated_at)}
                      </time>
                    </TD>
                    <TD align="right">
                      <div className="flex items-center justify-end gap-1">
                        <ActionButton action={toggleServiceStatus.bind(null, service.id)} size="sm" variant="secondary">
                          {service.status === "published" ? "Unpublish" : "Publish"}
                        </ActionButton>
                        <Link
                          href={`/studio/website/services/${service.id}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                          title="Edit"
                          aria-label={`Edit ${service.title}`}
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
