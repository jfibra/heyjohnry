"use client";

import { useId } from "react";
import type { ProjectMilestone } from "@/lib/studio/types";
import { ActionForm, FieldError, Modal, SubmitButton } from "@/components/studio/ui/forms";
import { Field, Input } from "@/components/studio/ui/fields";
import { Button } from "@/components/studio/ui/primitives";
import { StudioIcon } from "@/components/studio/icons";
import { dateInput } from "@/components/studio/business/dates";
import type { FormAction } from "@/components/studio/business/ClientForm";

function MilestoneFields({ milestone }: { milestone?: ProjectMilestone }) {
  const id = useId();
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_170px]">
      <Field label="Milestone" htmlFor={`${id}-title`}>
        <Input id={`${id}-title`} name="title" required maxLength={200} defaultValue={milestone?.title ?? ""} placeholder="e.g. Design approved" />
        <FieldError name="title" />
      </Field>
      <Field label="Due date" htmlFor={`${id}-due`}>
        <Input id={`${id}-due`} name="due_date" type="date" defaultValue={dateInput(milestone?.due_date)} />
        <FieldError name="due_date" />
      </Field>
    </div>
  );
}

export function AddMilestoneForm({ action }: { action: FormAction }) {
  return (
    <ActionForm action={action} resetOnSuccess className="space-y-3">
      <MilestoneFields />
      <SubmitButton size="sm" variant="secondary" pendingLabel="Adding…">
        <StudioIcon name="Plus" className="h-4 w-4" /> Add milestone
      </SubmitButton>
    </ActionForm>
  );
}

export function EditMilestoneButton({ action, milestone }: { action: FormAction; milestone: ProjectMilestone }) {
  return (
    <Modal
      size="md"
      title="Edit milestone"
      trigger={(open) => (
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={open} aria-label={`Edit milestone ${milestone.title}`} title="Edit">
          <StudioIcon name="Pencil" className="h-3.5 w-3.5" />
        </Button>
      )}
    >
      {(close) => (
        <ActionForm action={action} onSuccess={close} className="space-y-4">
          <MilestoneFields milestone={milestone} />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={close}>
              Cancel
            </Button>
            <SubmitButton pendingLabel="Saving…">Save milestone</SubmitButton>
          </div>
        </ActionForm>
      )}
    </Modal>
  );
}
