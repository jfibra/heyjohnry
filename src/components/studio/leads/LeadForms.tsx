"use client";

import { useId, useState, useTransition } from "react";
import type { FormState } from "@/lib/studio/form-state";
import type { ActionResult } from "@/lib/studio/form-state";
import { LEAD_SOURCES, LEAD_STATUSES } from "@/lib/studio/types";
import { StudioIcon } from "@/components/studio/icons";
import { Button } from "@/components/studio/ui/primitives";
import { Checkbox, Field, FormGrid, Input, Select, Textarea } from "@/components/studio/ui/fields";
import { ActionForm, FieldError, Modal, SubmitButton } from "@/components/studio/ui/forms";
import { toast } from "@/components/studio/ui/toast";
import { COMMON_CURRENCIES, LEAD_SOURCE_LABELS, LEAD_STATUS_LABELS } from "./labels";

type FormAction = (prev: FormState, formData: FormData) => Promise<FormState>;

export interface LeadFormOptions {
  projectTypes: string[];
  budgetOptions: string[];
  timelineOptions: string[];
  defaultCurrency: string;
}

export interface LeadFormDefaults {
  full_name: string;
  email: string;
  phone: string | null;
  company: string | null;
  project_type: string | null;
  description: string;
  budget_range: string | null;
  budget_amount: number | string | null;
  currency: string;
  timeline: string | null;
  reference_url: string | null;
  source: string;
}

function Datalist({ id, values }: { id: string; values: readonly string[] }) {
  return (
    <datalist id={id}>
      {values.map((v) => (
        <option key={v} value={v} />
      ))}
    </datalist>
  );
}

/** Create / edit form for every lead field. */
function LeadForm({
  action,
  mode,
  defaults,
  options,
  onDone,
}: {
  action: FormAction;
  mode: "create" | "edit";
  defaults?: LeadFormDefaults;
  options: LeadFormOptions;
  onDone: () => void;
}) {
  const uid = useId();
  const f = (name: string) => `${uid}-${name}`;
  const sources = mode === "create" ? LEAD_SOURCES.filter((s) => s !== "website_form" && s !== "audit_tool") : LEAD_SOURCES;

  return (
    <ActionForm action={action} onSuccess={onDone} className="space-y-4">
      <FormGrid>
        <Field label="Full name" htmlFor={f("name")} required>
          <Input id={f("name")} name="full_name" required maxLength={160} defaultValue={defaults?.full_name} autoComplete="off" />
          <FieldError name="full_name" />
        </Field>
        <Field label="Email" htmlFor={f("email")} required>
          <Input id={f("email")} name="email" type="email" required maxLength={254} defaultValue={defaults?.email} autoComplete="off" />
          <FieldError name="email" />
        </Field>
        <Field label="Phone / WhatsApp" htmlFor={f("phone")}>
          <Input id={f("phone")} name="phone" type="tel" maxLength={40} defaultValue={defaults?.phone ?? ""} />
          <FieldError name="phone" />
        </Field>
        <Field label="Company" htmlFor={f("company")}>
          <Input id={f("company")} name="company" maxLength={160} defaultValue={defaults?.company ?? ""} />
          <FieldError name="company" />
        </Field>
        <Field label="Project type" htmlFor={f("type")}>
          <Input id={f("type")} name="project_type" maxLength={80} list={f("types")} defaultValue={defaults?.project_type ?? ""} />
          <Datalist id={f("types")} values={options.projectTypes} />
          <FieldError name="project_type" />
        </Field>
        <Field label="Source" htmlFor={f("source")}>
          <Select id={f("source")} name="source" defaultValue={defaults?.source ?? "manual"}>
            {sources.map((s) => (
              <option key={s} value={s}>
                {LEAD_SOURCE_LABELS[s]}
              </option>
            ))}
          </Select>
          <FieldError name="source" />
        </Field>
        <Field label="Budget range" htmlFor={f("range")} hint="As the client described it.">
          <Input id={f("range")} name="budget_range" maxLength={80} list={f("ranges")} defaultValue={defaults?.budget_range ?? ""} />
          <Datalist id={f("ranges")} values={options.budgetOptions} />
          <FieldError name="budget_range" />
        </Field>
        <div className="grid grid-cols-[1fr_96px] gap-2">
          <Field label="Budget amount" htmlFor={f("amount")}>
            <Input id={f("amount")} name="budget_amount" inputMode="decimal" className="tabular-nums" defaultValue={defaults?.budget_amount ?? ""} />
            <FieldError name="budget_amount" />
          </Field>
          <Field label="Currency" htmlFor={f("currency")}>
            <Input
              id={f("currency")}
              name="currency"
              maxLength={3}
              list={f("currencies")}
              className="uppercase"
              defaultValue={defaults?.currency ?? options.defaultCurrency}
            />
            <Datalist id={f("currencies")} values={COMMON_CURRENCIES} />
            <FieldError name="currency" />
          </Field>
        </div>
        <Field label="Timeline" htmlFor={f("timeline")}>
          <Input id={f("timeline")} name="timeline" maxLength={80} list={f("timelines")} defaultValue={defaults?.timeline ?? ""} />
          <Datalist id={f("timelines")} values={options.timelineOptions} />
          <FieldError name="timeline" />
        </Field>
        <Field label="Reference link" htmlFor={f("ref")} hint="http(s) links only.">
          <Input id={f("ref")} name="reference_url" type="text" inputMode="url" maxLength={500} defaultValue={defaults?.reference_url ?? ""} placeholder="https://" />
          <FieldError name="reference_url" />
        </Field>
        {mode === "create" && (
          <>
            <Field label="Status" htmlFor={f("status")}>
              <Select id={f("status")} name="status" defaultValue="new">
                {LEAD_STATUSES.filter((s) => s !== "archived").map((s) => (
                  <option key={s} value={s}>
                    {LEAD_STATUS_LABELS[s]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Follow up on" htmlFor={f("follow")} hint="Manila time (PHT).">
              <Input id={f("follow")} name="follow_up_at" type="datetime-local" />
              <FieldError name="follow_up_at" />
            </Field>
          </>
        )}
      </FormGrid>
      <Field label="Inquiry / project details" htmlFor={f("desc")}>
        <Textarea id={f("desc")} name="description" rows={6} maxLength={10000} defaultValue={defaults?.description ?? ""} />
        <FieldError name="description" />
      </Field>
      {mode === "create" && <Checkbox name="is_priority" label="Priority lead" description="Pinned to the top of the board and highlighted in lists." />}
      <div className="flex flex-wrap justify-end gap-2 border-t border-zinc-100 pt-4">
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <SubmitButton pendingLabel={mode === "create" ? "Adding…" : "Saving…"}>{mode === "create" ? "Add lead" : "Save changes"}</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function NewLeadButton({ action, options }: { action: FormAction; options: LeadFormOptions }) {
  return (
    <Modal
      size="lg"
      title="New lead"
      description="Add an inquiry that arrived by email, referral, social media or phone."
      trigger={(open) => (
        <Button variant="primary" size="sm" onClick={open}>
          <StudioIcon name="Plus" className="h-4 w-4" /> New lead
        </Button>
      )}
    >
      {(close) => <LeadForm action={action} mode="create" options={options} onDone={close} />}
    </Modal>
  );
}

export function EditLeadButton({ action, defaults, options }: { action: FormAction; defaults: LeadFormDefaults; options: LeadFormOptions }) {
  return (
    <Modal
      size="lg"
      title="Edit lead"
      trigger={(open) => (
        <Button size="sm" onClick={open}>
          <StudioIcon name="Pencil" className="h-4 w-4" /> Edit
        </Button>
      )}
    >
      {(close) => <LeadForm action={action} mode="edit" defaults={defaults} options={options} onDone={close} />}
    </Modal>
  );
}

/* -------------------------------------------------------------------------- */
/* Convert to client                                                          */
/* -------------------------------------------------------------------------- */
export function ConvertLeadButton({
  action,
  defaultTitle,
  defaultValue,
  currency,
  isWon,
}: {
  action: FormAction;
  defaultTitle: string;
  defaultValue: number | string | null;
  currency: string;
  isWon: boolean;
}) {
  return (
    <Modal
      title="Convert to client"
      description="Creates a client record with this lead's name, email, phone and company, and links it to the lead."
      trigger={(open) => (
        <Button variant="primary" size="sm" onClick={open}>
          <StudioIcon name="Users" className="h-4 w-4" /> Convert to client
        </Button>
      )}
    >
      {(close) => <ConvertForm action={action} onDone={close} defaultTitle={defaultTitle} defaultValue={defaultValue} currency={currency} isWon={isWon} />}
    </Modal>
  );
}

function ConvertForm({
  action,
  onDone,
  defaultTitle,
  defaultValue,
  currency,
  isWon,
}: {
  action: FormAction;
  onDone: () => void;
  defaultTitle: string;
  defaultValue: number | string | null;
  currency: string;
  isWon: boolean;
}) {
  const uid = useId();
  const [withOpportunity, setWithOpportunity] = useState(false);
  return (
    <ActionForm action={action} onSuccess={onDone} className="space-y-4">
      <Field label="Client status" htmlFor={`${uid}-status`}>
        <Select id={`${uid}-status`} name="client_status" defaultValue="active">
          <option value="active">Active</option>
          <option value="prospect">Prospect</option>
        </Select>
      </Field>
      {!isWon && <Checkbox name="mark_won" label="Mark this lead as won" description="Leave unticked to keep the current status." />}
      <Checkbox
        name="create_opportunity"
        label="Also create an opportunity"
        description="Tracks the deal on the Opportunities board, linked to the new client."
        checked={withOpportunity}
        onChange={(e) => setWithOpportunity(e.target.checked)}
      />
      {withOpportunity && (
        <FormGrid className="rounded-lg border border-zinc-200 bg-zinc-50/60 p-3">
          <Field label="Opportunity title" htmlFor={`${uid}-title`} required>
            <Input id={`${uid}-title`} name="opportunity_title" required maxLength={200} defaultValue={defaultTitle} />
            <FieldError name="opportunity_title" />
          </Field>
          <Field label={`Estimated value (${currency})`} htmlFor={`${uid}-value`}>
            <Input id={`${uid}-value`} name="estimated_value" inputMode="decimal" className="tabular-nums" defaultValue={defaultValue ?? ""} />
            <FieldError name="estimated_value" />
          </Field>
        </FormGrid>
      )}
      <div className="flex flex-wrap justify-end gap-2 border-t border-zinc-100 pt-4">
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <SubmitButton pendingLabel="Converting…">Create client</SubmitButton>
      </div>
    </ActionForm>
  );
}

/* -------------------------------------------------------------------------- */
/* Status select (saves on change)                                            */
/* -------------------------------------------------------------------------- */
export function LeadStatusSelect({ id, value, action }: { id?: string; value: string; action: (status: string) => Promise<ActionResult> }) {
  const [current, setCurrent] = useState(value);
  const [pending, startTransition] = useTransition();
  return (
    <div className="relative">
      <Select
        id={id}
        value={current}
        disabled={pending}
        aria-busy={pending}
        onChange={(e) => {
          const next = e.target.value;
          const previous = current;
          setCurrent(next);
          startTransition(async () => {
            const result = await action(next);
            if (result.ok) {
              if (result.message) toast.success(result.message);
            } else {
              setCurrent(previous);
              toast.error(result.error);
            }
          });
        }}
      >
        {LEAD_STATUSES.map((s) => (
          <option key={s} value={s}>
            {LEAD_STATUS_LABELS[s]}
          </option>
        ))}
      </Select>
      {pending && <StudioIcon name="Loader2" className="pointer-events-none absolute right-8 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-zinc-400" />}
    </div>
  );
}
