"use client";

import { useId, useState } from "react";
import type { Opportunity, OpportunityStage } from "@/lib/studio/types";
import { ActionForm, FieldError, Modal, SubmitButton } from "@/components/studio/ui/forms";
import { Field, FormGrid, Input, Select, Textarea } from "@/components/studio/ui/fields";
import { Button, type ButtonVariant } from "@/components/studio/ui/primitives";
import { StudioIcon } from "@/components/studio/icons";
import { OPPORTUNITY_STAGES, STAGE_DEFAULT_PROBABILITY, STAGE_LABELS, currencyOptions } from "./constants";
import { dateInput } from "./dates";
import type { FormAction } from "./ClientForm";
import type { SelectOption } from "./ProjectForm";

export interface OpportunityDefaults {
  clientId?: string | null;
  leadId?: string | null;
  stage?: OpportunityStage;
}

export function OpportunityForm({
  action,
  opportunity,
  clients,
  leads,
  defaults,
  defaultCurrency = "USD",
  submitLabel,
  onCancel,
}: {
  action: FormAction;
  opportunity?: Opportunity | null;
  clients: SelectOption[];
  leads: SelectOption[];
  defaults?: OpportunityDefaults;
  defaultCurrency?: string;
  submitLabel: string;
  onCancel?: () => void;
}) {
  const id = useId();
  const [stage, setStage] = useState<OpportunityStage>(opportunity?.stage ?? defaults?.stage ?? "new");
  const closed = stage === "won" || stage === "lost";
  const currency = opportunity?.currency ?? defaultCurrency;
  return (
    <ActionForm action={action} className="space-y-4">
      <FormGrid>
        <Field label="Title" htmlFor={`${id}-title`} required className="sm:col-span-2">
          <Input id={`${id}-title`} name="title" required maxLength={200} defaultValue={opportunity?.title ?? ""} placeholder="e.g. E-commerce redesign" />
          <FieldError name="title" />
        </Field>
        <Field label="Client" htmlFor={`${id}-client`}>
          <Select id={`${id}-client`} name="client_id" defaultValue={opportunity?.client_id ?? defaults?.clientId ?? ""}>
            <option value="">No client yet</option>
            {clients.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </Select>
          <FieldError name="client_id" />
        </Field>
        <Field label="Lead" htmlFor={`${id}-lead`} hint="Optional: the inquiry this came from.">
          <Select id={`${id}-lead`} name="lead_id" defaultValue={opportunity?.lead_id ?? defaults?.leadId ?? ""}>
            <option value="">None</option>
            {leads.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </Select>
          <FieldError name="lead_id" />
        </Field>
        <Field label="Stage" htmlFor={`${id}-stage`}>
          <Select id={`${id}-stage`} name="stage" value={stage} onChange={(e) => setStage(e.target.value as OpportunityStage)}>
            {OPPORTUNITY_STAGES.map((s) => (
              <option key={s} value={s}>
                {STAGE_LABELS[s]}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label="Probability (%)"
          htmlFor={`${id}-probability`}
          hint={closed ? `Set automatically to ${stage === "won" ? "100" : "0"}% for ${stage} deals.` : "Chance of winning, used for the weighted pipeline."}
        >
          <Input
            key={stage}
            id={`${id}-probability`}
            name="probability"
            type="number"
            min={0}
            max={100}
            step={1}
            disabled={closed}
            defaultValue={opportunity && opportunity.stage === stage ? opportunity.probability : STAGE_DEFAULT_PROBABILITY[stage]}
            className="tabular-nums"
          />
          <FieldError name="probability" />
        </Field>
        <Field label="Estimated value" htmlFor={`${id}-value`}>
          <Input id={`${id}-value`} name="estimated_value" type="number" inputMode="decimal" min={0} step="0.01" defaultValue={opportunity?.estimated_value ?? ""} className="tabular-nums" />
          <FieldError name="estimated_value" />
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
        <Field label="Expected close" htmlFor={`${id}-close`}>
          <Input id={`${id}-close`} name="expected_close_date" type="date" defaultValue={dateInput(opportunity?.expected_close_date)} />
          <FieldError name="expected_close_date" />
        </Field>
      </FormGrid>
      <Field label="Requirements" htmlFor={`${id}-req`}>
        <Textarea id={`${id}-req`} name="requirements" rows={3} maxLength={10000} defaultValue={opportunity?.requirements ?? ""} />
        <FieldError name="requirements" />
      </Field>
      {stage === "lost" && (
        <Field label="Lost reason" htmlFor={`${id}-lost`}>
          <Input id={`${id}-lost`} name="lost_reason" maxLength={500} defaultValue={opportunity?.lost_reason ?? ""} placeholder="e.g. Budget, timing, chose another vendor" />
          <FieldError name="lost_reason" />
        </Field>
      )}
      <Field label="Notes" htmlFor={`${id}-notes`}>
        <Textarea id={`${id}-notes`} name="notes" rows={3} maxLength={10000} defaultValue={opportunity?.notes ?? ""} />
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

export function NewOpportunityButton({
  action,
  clients,
  leads,
  defaults,
  defaultCurrency,
  label = "New opportunity",
  variant = "primary",
  size = "md",
}: {
  action: FormAction;
  clients: SelectOption[];
  leads: SelectOption[];
  defaults?: OpportunityDefaults;
  defaultCurrency?: string;
  label?: string;
  variant?: ButtonVariant;
  size?: "sm" | "md";
}) {
  return (
    <Modal
      size="lg"
      title="New opportunity"
      description="A potential deal in your pipeline. Link it to a client and, optionally, the lead it came from."
      trigger={(open) => (
        <Button variant={variant} size={size} onClick={open}>
          <StudioIcon name="Plus" className="h-4 w-4" /> {label}
        </Button>
      )}
    >
      {(close) => (
        <OpportunityForm
          action={action}
          clients={clients}
          leads={leads}
          defaults={defaults}
          defaultCurrency={defaultCurrency}
          submitLabel="Create opportunity"
          onCancel={close}
        />
      )}
    </Modal>
  );
}
