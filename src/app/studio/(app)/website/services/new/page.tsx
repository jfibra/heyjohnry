import type { Metadata } from "next";
import { requireAdmin } from "@/lib/studio/auth";
import { nextDisplayOrder } from "@/lib/studio/queries/cms-content";
import { PageHeader } from "@/components/studio/ui/primitives";
import { ServiceForm } from "@/components/studio/cms/services/ServiceForm";
import { saveService } from "../actions";

export const metadata: Metadata = { title: "New service" };

export default async function NewServicePage() {
  const { supabase } = await requireAdmin();
  const nextOrder = await nextDisplayOrder(supabase, "services");

  return (
    <>
      <PageHeader
        title="New service"
        description="Services appear as cards on /services once published."
        breadcrumbs={[{ label: "Website" }, { label: "Services", href: "/studio/website/services" }, { label: "New service" }]}
      />
      <ServiceForm service={null} nextOrder={nextOrder} action={saveService} />
    </>
  );
}
