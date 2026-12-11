"use client";

import { useId } from "react";
import type { Client } from "@/lib/studio/types";
import type { FormState } from "@/lib/studio/form-state";
import { ActionForm, FieldError, SubmitButton } from "@/components/studio/ui/forms";
import { Field, FormGrid, Input, Select, Textarea } from "@/components/studio/ui/fields";
import { Button } from "@/components/studio/ui/primitives";
import { CLIENT_STATUSES, CLIENT_STATUS_LABELS } from "./constants";

export type FormAction = (prev: FormState, formData: FormData) => Promise<FormState>;

export function ClientForm({
  action,
  client,
  submitLabel,
  onSuccess,
  onCancel,
}: {
  action: FormAction;
  client?: Client | null;
  submitLabel: string;
  onSuccess?: () => void;
  onCancel?: () => void;
}) {
  const id = useId();
  return (
    <ActionForm action={action} onSuccess={onSuccess} className="space-y-4">
      <FormGrid>
        <Field label="Contact name" htmlFor={`${id}-name`} required>
          <Input id={`${id}-name`} name="name" required maxLength={160} defaultValue={client?.name ?? ""} autoComplete="off" />
          <FieldError name="name" />
        </Field>
        <Field label="Company" htmlFor={`${id}-company`}>
          <Input id={`${id}-company`} name="company" maxLength={160} defaultValue={client?.company ?? ""} autoComplete="off" />
          <FieldError name="company" />
        </Field>
        <Field label="Email" htmlFor={`${id}-email`}>
          <Input id={`${id}-email`} name="email" type="email" maxLength={254} defaultValue={client?.email ?? ""} autoComplete="off" />
          <FieldError name="email" />
        </Field>
        <Field label="Phone" htmlFor={`${id}-phone`}>
          <Input id={`${id}-phone`} name="phone" type="tel" maxLength={40} defaultValue={client?.phone ?? ""} autoComplete="off" />
          <FieldError name="phone" />
        </Field>
        <Field label="Website" htmlFor={`${id}-website`} hint="http(s) only, e.g. example.com">
          <Input id={`${id}-website`} name="website" maxLength={500} defaultValue={client?.website ?? ""} placeholder="https://" autoComplete="off" />
          <FieldError name="website" />
        </Field>
        <Field label="Country" htmlFor={`${id}-country`}>
          <Input id={`${id}-country`} name="country" maxLength={80} defaultValue={client?.country ?? ""} autoComplete="off" />
          <FieldError name="country" />
        </Field>
        <Field label="Status" htmlFor={`${id}-status`}>
          <Select id={`${id}-status`} name="status" defaultValue={client?.status ?? "active"}>
            {CLIENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {CLIENT_STATUS_LABELS[s]}
              </option>
            ))}
          </Select>
        </Field>
      </FormGrid>
      <Field label="Notes" htmlFor={`${id}-notes`} hint="Private to Studio admins.">
        <Textarea id={`${id}-notes`} name="notes" rows={4} maxLength={10000} defaultValue={client?.notes ?? ""} />
        <FieldError name="notes" />
      </Field>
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
