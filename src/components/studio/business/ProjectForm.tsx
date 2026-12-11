"use client";

import { useId } from "react";
import type { ClientProject } from "@/lib/studio/types";
import { ActionForm, FieldError, Modal, SubmitButton, TagInput } from "@/components/studio/ui/forms";
import { Field, FormGrid, Input, Select, Textarea } from "@/components/studio/ui/fields";
import { Button, type ButtonVariant } from "@/components/studio/ui/primitives";
import { StudioIcon } from "@/components/studio/icons";
import { PAYMENT_STATUSES, PAYMENT_STATUS_LABELS, PROJECT_STATUSES, PROJECT_STATUS_LABELS, currencyOptions } from "./constants";
import { dateInput } from "./dates";
import type { FormAction } from "./ClientForm";

export interface SelectOption {
  value: string;
  label: string;
}

export interface ProjectDefaults {
  clientId?: string | null;
  name?: string;
  description?: string | null;
  budget?: number | string | null;
  currency?: string;
}

export function ProjectForm({
  action,
  project,
  clients,
  defaults,
  defaultCurrency = "USD",
  submitLabel,
  onCancel,
  full = false,
}: {
  action: FormAction;
  project?: ClientProject | null;
  clients: SelectOption[];
  defaults?: ProjectDefaults;
  defaultCurrency?: string;
  submitLabel: string;
  onCancel?: () => void;
  /** Show the secondary fields (payment status, links, notes) used on the detail page. */
  full?: boolean;
}) {
  const id = useId();
  const currency = project?.currency ?? defaults?.currency ?? defaultCurrency;
  return (
    <ActionForm action={action} className="space-y-4">
      <FormGrid>
        <Field label="Project title" htmlFor={`${id}-name`} required className="sm:col-span-2">
          <Input id={`${id}-name`} name="name" required maxLength={200} defaultValue={project?.name ?? defaults?.name ?? ""} />
          <FieldError name="name" />
        </Field>
        <Field label="Client" htmlFor={`${id}-client`}>
          <Select id={`${id}-client`} name="client_id" defaultValue={project?.client_id ?? defaults?.clientId ?? ""}>
            <option value="">No client</option>
            {clients.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </Select>
          <FieldError name="client_id" />
        </Field>
        <Field label="Status" htmlFor={`${id}-status`}>
          <Select id={`${id}-status`} name="status" defaultValue={project?.status ?? "planning"}>
            {PROJECT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {PROJECT_STATUS_LABELS[s]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Budget" htmlFor={`${id}-budget`} hint="Total contract value. Leave empty if not agreed yet.">
          <Input
            id={`${id}-budget`}
            name="budget"
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            defaultValue={project?.budget ?? defaults?.budget ?? ""}
            className="tabular-nums"
          />
          <FieldError name="budget" />
        </Field>
        <Field
          label="Currency"
          htmlFor={`${id}-currency`}
          hint={project ? "Changing it relabels this project's payments (amounts are not converted)." : undefined}
        >
          <Select id={`${id}-currency`} name="currency" defaultValue={currency}>
            {currencyOptions(currency).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
          <FieldError name="currency" />
        </Field>
        <Field label="Start date" htmlFor={`${id}-start`}>
          <Input id={`${id}-start`} name="start_date" type="date" defaultValue={dateInput(project?.start_date)} />
          <FieldError name="start_date" />
        </Field>
        <Field label="Deadline" htmlFor={`${id}-deadline`}>
          <Input id={`${id}-deadline`} name="deadline" type="date" defaultValue={dateInput(project?.deadline)} />
          <FieldError name="deadline" />
        </Field>
        {full && (
          <>
            <Field label="Payment status" htmlFor={`${id}-payment`} hint="Updated automatically when payments change, unless “Not applicable”.">
              <Select id={`${id}-payment`} name="payment_status" defaultValue={project?.payment_status ?? "unpaid"}>
                {PAYMENT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {PAYMENT_STATUS_LABELS[s]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Category" htmlFor={`${id}-category`}>
              <Input id={`${id}-category`} name="category" maxLength={80} defaultValue={project?.category ?? ""} placeholder="e.g. Website, Web app" />
              <FieldError name="category" />
            </Field>
            <Field label="Repository URL" htmlFor={`${id}-repo`}>
              <Input id={`${id}-repo`} name="repository_url" maxLength={500} defaultValue={project?.repository_url ?? ""} placeholder="https://" />
              <FieldError name="repository_url" />
            </Field>
            <Field label="Production URL" htmlFor={`${id}-prod`}>
              <Input id={`${id}-prod`} name="production_url" maxLength={500} defaultValue={project?.production_url ?? ""} placeholder="https://" />
              <FieldError name="production_url" />
            </Field>
          </>
        )}
      </FormGrid>
      <Field label="Technologies" htmlFor={`${id}-tech`} hint="Press Enter or comma to add.">
        <TagInput id={`${id}-tech`} name="technologies" defaultValue={project?.technologies ?? []} placeholder="e.g. Next.js, Supabase" />
        <FieldError name="technologies" />
      </Field>
      <Field label="Description" htmlFor={`${id}-description`}>
        <Textarea id={`${id}-description`} name="description" rows={3} maxLength={5000} defaultValue={project?.description ?? defaults?.description ?? ""} />
        <FieldError name="description" />
      </Field>
      {full && (
        <Field label="Internal notes" htmlFor={`${id}-notes`} hint="Private to Studio admins.">
          <Textarea id={`${id}-notes`} name="internal_notes" rows={3} maxLength={10000} defaultValue={project?.internal_notes ?? ""} />
          <FieldError name="internal_notes" />
        </Field>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        {onCancel && (
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <SubmitButton pendingLabel="Saving…">{submitLabel}</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function NewProjectButton({
  action,
  clients,
  defaults,
  defaultCurrency,
  label = "New project",
  variant = "primary",
  size = "md",
}: {
  action: FormAction;
  clients: SelectOption[];
  defaults?: ProjectDefaults;
  defaultCurrency?: string;
  label?: string;
  variant?: ButtonVariant;
  size?: "sm" | "md";
}) {
  return (
    <Modal
      size="lg"
      title="New project"
      description="Track a client engagement: status, deadline, budget and payments."
      trigger={(open) => (
        <Button variant={variant} size={size} onClick={open}>
          <StudioIcon name="Plus" className="h-4 w-4" /> {label}
        </Button>
      )}
    >
      {(close) => <ProjectForm action={action} clients={clients} defaults={defaults} defaultCurrency={defaultCurrency} submitLabel="Create project" onCancel={close} />}
    </Modal>
  );
}
