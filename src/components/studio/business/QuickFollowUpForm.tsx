"use client";

import { useId } from "react";
import { ActionForm, FieldError, SubmitButton } from "@/components/studio/ui/forms";
import { Field, Input, Select } from "@/components/studio/ui/fields";
import { createFollowUp } from "@/app/studio/(app)/business/follow-ups/actions";

export function QuickFollowUpForm({ link }: { link: { client_id?: string | null; opportunity_id?: string | null; project_id?: string | null } }) {
  const id = useId();
  return (
    <ActionForm action={createFollowUp} resetOnSuccess className="space-y-3">
      {link.client_id && <input type="hidden" name="client_id" value={link.client_id} />}
      {link.opportunity_id && <input type="hidden" name="opportunity_id" value={link.opportunity_id} />}
      {link.project_id && <input type="hidden" name="project_id" value={link.project_id} />}
      <Field label="New follow-up" htmlFor={`${id}-title`}>
        <Input id={`${id}-title`} name="title" required maxLength={200} placeholder="e.g. Send revised estimate" />
        <FieldError name="title" />
      </Field>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_120px]">
        <Field label="Due" htmlFor={`${id}-due`}>
          <Input id={`${id}-due`} name="due_at" type="datetime-local" required />
          <FieldError name="due_at" />
        </Field>
        <Field label="Priority" htmlFor={`${id}-priority`}>
          <Select id={`${id}-priority`} name="priority" defaultValue="normal">
            <option value="low">Low</option>
            <option value="normal">Normal</option>
            <option value="high">High</option>
          </Select>
        </Field>
      </div>
      <SubmitButton size="sm" variant="secondary" pendingLabel="Adding…">
        Add follow-up
      </SubmitButton>
    </ActionForm>
  );
}
