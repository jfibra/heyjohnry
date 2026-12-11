"use client";

import { useId } from "react";
import type { FormState } from "@/lib/studio/form-state";
import { StudioIcon, type StudioIconName } from "@/components/studio/icons";
import { Button, type ButtonSize, type ButtonVariant } from "@/components/studio/ui/primitives";
import { Field, FormGrid, Input, Select, Textarea } from "@/components/studio/ui/fields";
import { ActionForm, FieldError, Modal, SubmitButton } from "@/components/studio/ui/forms";
import { FOLLOW_UP_PRIORITIES, FOLLOW_UP_PRIORITY_META } from "./labels";

type FormAction = (prev: FormState, formData: FormData) => Promise<FormState>;

export interface FollowUpDefaults {
  title?: string;
  notes?: string | null;
  /** datetime-local value (Manila time) */
  due?: string;
  priority?: "low" | "normal" | "high";
  lead_id?: string | null;
}

export interface LeadChoice {
  id: string;
  label: string;
}

export function FollowUpFields({
  defaults,
  leadOptions,
  linkedLabel,
}: {
  defaults?: FollowUpDefaults;
  /** Omit to keep the current link (follow-ups tied to a client, opportunity or project). */
  leadOptions?: LeadChoice[];
  linkedLabel?: string;
}) {
  const uid = useId();
  return (
    <div className="space-y-4">
      <Field label="Title" htmlFor={`${uid}-title`} required>
        <Input id={`${uid}-title`} name="title" required maxLength={200} defaultValue={defaults?.title} placeholder="e.g. Send revised quote" />
        <FieldError name="title" />
      </Field>
      <FormGrid>
        <Field label="Due" htmlFor={`${uid}-due`} required hint="Manila time (PHT).">
          <Input id={`${uid}-due`} name="due_at" type="datetime-local" required defaultValue={defaults?.due} />
          <FieldError name="due_at" />
        </Field>
        <Field label="Priority" htmlFor={`${uid}-priority`}>
          <Select id={`${uid}-priority`} name="priority" defaultValue={defaults?.priority ?? "normal"}>
            {FOLLOW_UP_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {FOLLOW_UP_PRIORITY_META[p].label}
              </option>
            ))}
          </Select>
        </Field>
      </FormGrid>
      {leadOptions ? (
        <Field label="Related lead" htmlFor={`${uid}-lead`} hint="Recent leads that are still in the pipeline.">
          <Select id={`${uid}-lead`} name="lead_id" defaultValue={defaults?.lead_id ?? ""}>
            <option value="">Not linked to a lead</option>
            {leadOptions.map((lead) => (
              <option key={lead.id} value={lead.id}>
                {lead.label}
              </option>
            ))}
          </Select>
          <FieldError name="lead_id" />
        </Field>
      ) : linkedLabel ? (
        <p className="flex items-center gap-2 text-xs text-zinc-500">
          <StudioIcon name="Link2" className="h-3.5 w-3.5" /> {linkedLabel}
        </p>
      ) : null}
      <Field label="Notes" htmlFor={`${uid}-notes`}>
        <Textarea id={`${uid}-notes`} name="notes" rows={3} maxLength={5000} defaultValue={defaults?.notes ?? ""} />
        <FieldError name="notes" />
      </Field>
    </div>
  );
}

export function FollowUpDialog({
  action,
  title,
  triggerLabel,
  triggerIcon = "Plus",
  triggerVariant = "secondary",
  triggerSize = "sm",
  iconOnly = false,
  submitLabel = "Save",
  defaults,
  leadOptions,
  linkedLabel,
  leadId,
}: {
  action: FormAction;
  title: string;
  triggerLabel: string;
  triggerIcon?: StudioIconName;
  triggerVariant?: ButtonVariant;
  triggerSize?: ButtonSize;
  iconOnly?: boolean;
  submitLabel?: string;
  defaults?: FollowUpDefaults;
  leadOptions?: LeadChoice[];
  linkedLabel?: string;
  /** Fixed lead link (quick-add from a lead's page). */
  leadId?: string;
}) {
  return (
    <Modal
      title={title}
      trigger={(open) => (
        <Button
          variant={triggerVariant}
          size={triggerSize}
          onClick={open}
          aria-label={iconOnly ? triggerLabel : undefined}
          title={iconOnly ? triggerLabel : undefined}
          className={iconOnly ? "h-8 w-8 px-0" : undefined}
        >
          <StudioIcon name={triggerIcon} className="h-4 w-4" />
          {!iconOnly && triggerLabel}
        </Button>
      )}
    >
      {(close) => (
        <ActionForm action={action} onSuccess={close} className="space-y-4">
          {leadId && <input type="hidden" name="lead_id" value={leadId} />}
          <FollowUpFields defaults={defaults} leadOptions={leadOptions} linkedLabel={linkedLabel} />
          <div className="flex flex-wrap justify-end gap-2 border-t border-zinc-100 pt-4">
            <Button variant="ghost" onClick={close}>
              Cancel
            </Button>
            <SubmitButton pendingLabel="Saving…">{submitLabel}</SubmitButton>
          </div>
        </ActionForm>
      )}
    </Modal>
  );
}
