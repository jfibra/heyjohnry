"use client";

import { useId } from "react";
import type { Proposal } from "@/lib/studio/types";
import { ActionForm, FieldError, Modal, SubmitButton } from "@/components/studio/ui/forms";
import { Field, FormGrid, Input, Select, Textarea, toDateTimeLocal } from "@/components/studio/ui/fields";
import { Button, type ButtonVariant } from "@/components/studio/ui/primitives";
import { StudioIcon } from "@/components/studio/icons";
import { PROPOSAL_STATUSES, PROPOSAL_STATUS_LABELS, currencyOptions } from "./constants";
import { dateInput } from "./dates";
import type { FormAction } from "./ClientForm";
import type { SelectOption } from "./ProjectForm";

export interface ProposalDefaults {
  clientId?: string | null;
  opportunityId?: string | null;
  title?: string;
  amount?: number | string | null;
  currency?: string;
}

export function ProposalForm({
  action,
  proposal,
  clients,
  opportunities,
  defaults,
  defaultCurrency = "USD",
  submitLabel,
  onCancel,
}: {
  action: FormAction;
  proposal?: Proposal | null;
  clients: SelectOption[];
  opportunities: SelectOption[];
  defaults?: ProposalDefaults;
  defaultCurrency?: string;
  submitLabel: string;
  onCancel?: () => void;
}) {
  const id = useId();
  const currency = proposal?.currency ?? defaults?.currency ?? defaultCurrency;
  return (
    <ActionForm action={action} className="space-y-4">
      <FormGrid>
        <Field label="Title" htmlFor={`${id}-title`} required className="sm:col-span-2">
          <Input id={`${id}-title`} name="title" required maxLength={200} defaultValue={proposal?.title ?? defaults?.title ?? ""} />
          <FieldError name="title" />
        </Field>
        <Field label="Client" htmlFor={`${id}-client`}>
          <Select id={`${id}-client`} name="client_id" defaultValue={proposal?.client_id ?? defaults?.clientId ?? ""}>
            <option value="">No client</option>
            {clients.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </Select>
          <FieldError name="client_id" />
        </Field>
        <Field label="Opportunity" htmlFor={`${id}-opportunity`}>
          <Select id={`${id}-opportunity`} name="opportunity_id" defaultValue={proposal?.opportunity_id ?? defaults?.opportunityId ?? ""}>
            <option value="">None</option>
            {opportunities.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
          <FieldError name="opportunity_id" />
        </Field>
        <Field label="Amount" htmlFor={`${id}-amount`}>
          <Input
            id={`${id}-amount`}
            name="amount"
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            defaultValue={proposal?.amount ?? defaults?.amount ?? ""}
            className="tabular-nums"
          />
          <FieldError name="amount" />
        </Field>
        <Field label="Currency" htmlFor={`${id}-currency`}>
          <Select id={`${id}-currency`} name="currency" defaultValue={currency}>
            {currencyOptions(currency).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
          <FieldError name="currency" />
        </Field>
        <Field label="Status" htmlFor={`${id}-status`}>
          <Select id={`${id}-status`} name="status" defaultValue={proposal?.status ?? "draft"}>
            {PROPOSAL_STATUSES.map((s) => (
              <option key={s} value={s}>
                {PROPOSAL_STATUS_LABELS[s]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Valid until" htmlFor={`${id}-valid`}>
          <Input id={`${id}-valid`} name="valid_until" type="date" defaultValue={dateInput(proposal?.valid_until)} />
          <FieldError name="valid_until" />
        </Field>
        <Field label="Sent at" htmlFor={`${id}-sent`} hint="Filled in automatically when marked as sent.">
          <Input id={`${id}-sent`} name="sent_at" type="datetime-local" defaultValue={toDateTimeLocal(proposal?.sent_at)} />
          <FieldError name="sent_at" />
        </Field>
        <Field label="Document URL" htmlFor={`${id}-doc`} hint="Link to the PDF or shared doc (http/https).">
          <Input id={`${id}-doc`} name="document_url" maxLength={500} defaultValue={proposal?.document_url ?? ""} placeholder="https://" />
          <FieldError name="document_url" />
        </Field>
      </FormGrid>
      <Field label="Summary" htmlFor={`${id}-summary`}>
        <Textarea id={`${id}-summary`} name="summary" rows={3} maxLength={10000} defaultValue={proposal?.summary ?? ""} />
        <FieldError name="summary" />
      </Field>
      <Field label="Internal notes" htmlFor={`${id}-notes`}>
        <Textarea id={`${id}-notes`} name="notes" rows={2} maxLength={10000} defaultValue={proposal?.notes ?? ""} />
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

export function NewProposalButton({
  action,
  clients,
  opportunities,
  defaults,
  defaultCurrency,
  label = "New proposal",
  variant = "primary",
  size = "md",
}: {
  action: FormAction;
  clients: SelectOption[];
  opportunities: SelectOption[];
  defaults?: ProposalDefaults;
  defaultCurrency?: string;
  label?: string;
  variant?: ButtonVariant;
  size?: "sm" | "md";
}) {
  return (
    <Modal
      size="lg"
      title="New proposal"
      trigger={(open) => (
        <Button variant={variant} size={size} onClick={open}>
          <StudioIcon name="Plus" className="h-4 w-4" /> {label}
        </Button>
      )}
    >
      {(close) => (
        <ProposalForm
          action={action}
          clients={clients}
          opportunities={opportunities}
          defaults={defaults}
          defaultCurrency={defaultCurrency}
          submitLabel="Create proposal"
          onCancel={close}
        />
      )}
    </Modal>
  );
}
