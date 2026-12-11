import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/studio/auth";
import { param, type StudioPageProps } from "@/lib/studio/page";
import { formatDateTime } from "@/lib/studio/format";
import { getService, zId } from "@/lib/studio/queries/cms-content";
import { StudioIcon } from "@/components/studio/icons";
import { ButtonLink, Notice, PageHeader } from "@/components/studio/ui/primitives";
import { ActionButton } from "@/components/studio/ui/forms";
import { ServiceForm } from "@/components/studio/cms/services/ServiceForm";
import { deleteService, saveService } from "../actions";

export const metadata: Metadata = { title: "Edit service" };

export default async function EditServicePage({ params, searchParams }: StudioPageProps<{ id: string }>) {
  const { supabase } = await requireAdmin();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!zId.safeParse(id).success) notFound();

  const service = await getService(supabase, id);
  if (!service) notFound();

  return (
    <>
      <PageHeader
        title={service.title}
        description={`${service.status === "published" ? "Published" : "Draft"} · last updated ${formatDateTime(service.updated_at)}`}
        breadcrumbs={[{ label: "Website" }, { label: "Services", href: "/studio/website/services" }, { label: service.title }]}
        actions={
          <>
            {service.status === "published" && (
              <ButtonLink href="/services" target="_blank" rel="noopener noreferrer" size="sm">
                <StudioIcon name="ExternalLink" className="h-4 w-4" /> View on site
              </ButtonLink>
            )}
            <ActionButton
              action={deleteService.bind(null, service.id)}
              confirm={`Delete the service “${service.title}”? This cannot be undone.`}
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
        <Notice tone="success" title="Service created" className="mb-6">
          {service.status === "published" ? "It is live on /services." : "It is saved as a draft."}
        </Notice>
      )}

      <ServiceForm service={service} nextOrder={service.display_order} action={saveService} />
    </>
  );
}
