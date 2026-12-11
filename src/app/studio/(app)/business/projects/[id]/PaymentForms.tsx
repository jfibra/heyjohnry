"use client";

import { useId, useState } from "react";
import type { PaymentRecordStatus, ProjectPayment } from "@/lib/studio/types";
import { ActionForm, FieldError, Modal, SubmitButton } from "@/components/studio/ui/forms";
import { Field, FormGrid, Input, Select, Textarea, toDateTimeLocal } from "@/components/studio/ui/fields";
import { Button, type ButtonVariant } from "@/components/studio/ui/primitives";
import { StudioIcon } from "@/components/studio/icons";
import { PAYMENT_RECORD_LABELS, PAYMENT_RECORD_STATUSES } from "@/components/studio/business/constants";
import { dateInput } from "@/components/studio/business/dates";
import type { FormAction } from "@/components/studio/business/ClientForm";

function PaymentForm({
  action,
  payment,
  currency,
  submitLabel,
  onCancel,
  onSuccess,
}: {
  action: FormAction;
  payment?: ProjectPayment;
  currency: string;
  submitLabel: string;
  onCancel: () => void;
  onSuccess: () => void;
}) {
  const id = useId();
  const [status, setStatus] = useState<PaymentRecordStatus>(payment?.status ?? "pending");
  return (
    <ActionForm action={action} onSuccess={onSuccess} className="space-y-4">
      <FormGrid>
        <Field label={`Amount (${currency})`} htmlFor={`${id}-amount`} required hint="Recorded in the project's currency.">
          <Input
            id={`${id}-amount`}
            name="amount"
            type="number"
            inputMode="decimal"
            min={0.01}
            step="0.01"
            required
            defaultValue={payment?.amount ?? ""}
            className="tabular-nums"
          />
          <FieldError name="amount" />
        </Field>
        <Field label="Status" htmlFor={`${id}-status`} hint="Pending payments past their due date become Overdue.">
          <Select id={`${id}-status`} name="status" value={status} onChange={(e) => setStatus(e.target.value as PaymentRecordStatus)}>
            {PAYMENT_RECORD_STATUSES.map((s) => (
              <option key={s} value={s}>
                {PAYMENT_RECORD_LABELS[s]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Due date" htmlFor={`${id}-due`}>
          <Input id={`${id}-due`} name="due_date" type="date" defaultValue={dateInput(payment?.due_date)} />
          <FieldError name="due_date" />
        </Field>
        {status === "paid" && (
          <Field label="Paid on" htmlFor={`${id}-paid`} hint="Defaults to today.">
            <Input id={`${id}-paid`} name="paid_date" type="date" defaultValue={payment?.paid_at ? toDateTimeLocal(payment.paid_at).slice(0, 10) : ""} />
            <FieldError name="paid_date" />
          </Field>
        )}
        <Field label="Method" htmlFor={`${id}-method`}>
          <Input id={`${id}-method`} name="method" maxLength={80} defaultValue={payment?.method ?? ""} placeholder="e.g. Bank transfer, PayPal" />
          <FieldError name="method" />
        </Field>
        <Field label="Reference" htmlFor={`${id}-ref`}>
          <Input id={`${id}-ref`} name="reference" maxLength={120} defaultValue={payment?.reference ?? ""} placeholder="Invoice or transaction no." />
          <FieldError name="reference" />
        </Field>
      </FormGrid>
      <Field label="Notes" htmlFor={`${id}-notes`}>
        <Textarea id={`${id}-notes`} name="notes" rows={2} maxLength={2000} defaultValue={payment?.notes ?? ""} />
        <FieldError name="notes" />
      </Field>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <SubmitButton pendingLabel="Saving…">{submitLabel}</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function NewPaymentButton({ action, currency, variant = "secondary" }: { action: FormAction; currency: string; variant?: ButtonVariant }) {
  return (
    <Modal
      size="lg"
      title="Add payment"
      description="A scheduled instalment or a payment you already received."
      trigger={(open) => (
        <Button variant={variant} size="sm" onClick={open}>
          <StudioIcon name="Plus" className="h-4 w-4" /> Add payment
        </Button>
      )}
    >
      {(close) => <PaymentForm action={action} currency={currency} submitLabel="Add payment" onCancel={close} onSuccess={close} />}
    </Modal>
  );
}

export function EditPaymentButton({ action, payment }: { action: FormAction; payment: ProjectPayment }) {
  return (
    <Modal
      size="lg"
      title="Edit payment"
      trigger={(open) => (
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={open} aria-label="Edit payment" title="Edit">
          <StudioIcon name="Pencil" className="h-3.5 w-3.5" />
        </Button>
      )}
    >
      {(close) => <PaymentForm action={action} payment={payment} currency={payment.currency} submitLabel="Save payment" onCancel={close} onSuccess={close} />}
    </Modal>
  );
}
