"use client";

import { useState } from "react";
import type { FormState } from "@/lib/studio/form-state";
import type { Service } from "@/lib/studio/types";
import { Card, CardBody, CardHeader } from "@/components/studio/ui/primitives";
import { Checkbox, Field, FormGrid, Input, Select, Textarea } from "@/components/studio/ui/fields";
import { ActionForm, FieldError, ListInput, SubmitButton } from "@/components/studio/ui/forms";
import { TitleSlugFields } from "@/components/studio/cms/portfolio/TitleSlugFields";
import { DEFAULT_SERVICE_ICON, iconLabel, isServiceIcon, SERVICE_ICON_NAMES, ServiceIcon } from "./icons";

/** Editor for one service card on /services. */
export function ServiceForm({
  service,
  nextOrder,
  action,
}: {
  service: Service | null;
  nextOrder: number;
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
}) {
  const s = service;
  const [icon, setIcon] = useState<string>(isServiceIcon(s?.icon) ? s.icon : DEFAULT_SERVICE_ICON);

  return (
    <ActionForm action={action} className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      {s && <input type="hidden" name="id" value={s.id} />}

      <div className="min-w-0 space-y-6">
        <Card>
          <CardHeader title="Details" />
          <CardBody className="space-y-4">
            <TitleSlugFields defaultTitle={s?.title} defaultSlug={s?.slug} slugHint="Internal identifier (lowercase, hyphens)." />
            <Field label="Summary" htmlFor="service-summary" hint="Optional one-liner for compact listings.">
              <Input id="service-summary" name="summary" defaultValue={s?.summary ?? ""} maxLength={300} />
              <FieldError name="summary" />
            </Field>
            <Field label="Description" htmlFor="service-description" required hint="Paragraph shown on the service card.">
              <Textarea id="service-description" name="description" rows={4} defaultValue={s?.description ?? ""} maxLength={2000} required />
              <FieldError name="description" />
            </Field>
            <div className="space-y-1.5">
              <p className="text-[13px] font-medium text-zinc-800">Key deliverables</p>
              <ListInput name="outcomes" defaultValue={s?.outcomes ?? []} placeholder="e.g. Sub-second page rendering" addLabel="Add deliverable" />
              <FieldError name="outcomes" />
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Pricing & call to action" />
          <CardBody className="space-y-4">
            <FormGrid>
              <Field label="Price label" htmlFor="service-price" hint="e.g. “From $2,500”.">
                <Input id="service-price" name="price_label" defaultValue={s?.price_label ?? ""} maxLength={80} />
                <FieldError name="price_label" />
              </Field>
              <div className="flex items-end pb-1">
                <Checkbox name="show_pricing" defaultChecked={s?.show_pricing ?? false} label="Show pricing on the site" />
              </div>
              <Field label="Button label" htmlFor="service-cta-label" hint="Blank = “Inquire About Service”.">
                <Input id="service-cta-label" name="cta_label" defaultValue={s?.cta_label ?? ""} maxLength={60} />
                <FieldError name="cta_label" />
              </Field>
              <Field label="Button link" htmlFor="service-cta-href" hint="Blank or /contact = contact form with this service named.">
                <Input id="service-cta-href" name="cta_href" defaultValue={s?.cta_href ?? ""} placeholder="/contact" />
                <FieldError name="cta_href" />
              </Field>
            </FormGrid>
          </CardBody>
        </Card>
      </div>

      <div className="min-w-0 space-y-6">
        <Card>
          <CardHeader title="Publishing" />
          <CardBody className="space-y-4">
            <Field label="Status" htmlFor="service-status">
              <Select id="service-status" name="status" defaultValue={s?.status ?? "draft"}>
                <option value="draft">Draft (hidden)</option>
                <option value="published">Published</option>
              </Select>
              <FieldError name="status" />
            </Field>
            <Checkbox name="is_featured" defaultChecked={s?.is_featured ?? false} label="Featured service" />
            <Field label="Display order" htmlFor="service-order" hint="Lower numbers appear first.">
              <Input id="service-order" name="display_order" type="number" min={0} step={1} defaultValue={s?.display_order ?? nextOrder} className="tabular-nums" />
              <FieldError name="display_order" />
            </Field>
            <SubmitButton className="w-full" pendingLabel="Saving…">
              {s ? "Save changes" : "Create service"}
            </SubmitButton>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Appearance" />
          <CardBody className="space-y-4">
            <Field label="Icon" htmlFor="service-icon">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-[#e40a2d] bg-zinc-900 text-[#e40a2d]" aria-hidden>
                  <ServiceIcon name={icon} className="h-5 w-5" />
                </span>
                <Select id="service-icon" name="icon" value={icon} onChange={(e) => setIcon(e.target.value)}>
                  {SERVICE_ICON_NAMES.map((name) => (
                    <option key={name} value={name}>
                      {iconLabel(name)}
                    </option>
                  ))}
                </Select>
              </div>
              <FieldError name="icon" />
            </Field>
            <Field label="Badge" htmlFor="service-badge" hint="Small label such as “Flagship”.">
              <Input id="service-badge" name="badge" defaultValue={s?.badge ?? ""} maxLength={60} />
              <FieldError name="badge" />
            </Field>
          </CardBody>
        </Card>
      </div>
    </ActionForm>
  );
}
