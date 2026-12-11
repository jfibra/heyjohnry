"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/studio/cn";
import type { FormState } from "@/lib/studio/form-state";
import { StudioIcon } from "@/components/studio/icons";
import { ActionForm, Modal, SubmitButton } from "@/components/studio/ui/forms";
import { buttonClass, type ButtonSize, type ButtonVariant } from "@/components/studio/ui/primitives";

const control =
  "block w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900 shadow-sm placeholder:text-zinc-400 " +
  "focus:border-[#e40a2d] focus:outline-none focus:ring-2 focus:ring-[#e40a2d]/20";

/* -------------------------------------------------------------------------- */
/* RepeaterInput: editable list of small objects, submitted as one JSON field */
/* -------------------------------------------------------------------------- */
export interface RepeaterField {
  key: string;
  label: string;
  type?: "text" | "textarea" | "number" | "select";
  options?: readonly { value: string; label: string }[];
  placeholder?: string;
  /** Spans both grid columns */
  wide?: boolean;
}

type Row = { id: number; values: Record<string, string> };

export function RepeaterInput({
  name,
  fields,
  defaultValue = [],
  addLabel = "Add item",
  itemLabel = "Item",
  max = 20,
  min = 0,
}: {
  name: string;
  fields: RepeaterField[];
  defaultValue?: Record<string, unknown>[];
  addLabel?: string;
  itemLabel?: string;
  max?: number;
  min?: number;
}) {
  const baseId = useId();
  const toValues = (source: Record<string, unknown>) =>
    Object.fromEntries(fields.map((f) => [f.key, source[f.key] === undefined || source[f.key] === null ? "" : String(source[f.key])]));
  const [rows, setRows] = useState<Row[]>(() => defaultValue.map((r, id) => ({ id, values: toValues(r) })));
  const nextId = useRef(defaultValue.length);

  const update = (id: number, key: string, value: string) =>
    setRows((list) => list.map((r) => (r.id === id ? { ...r, values: { ...r.values, [key]: value } } : r)));
  const move = (index: number, delta: -1 | 1) =>
    setRows((list) => {
      const target = index + delta;
      if (target < 0 || target >= list.length) return list;
      const next = [...list];
      [next[index], next[target]] = [next[target]!, next[index]!];
      return next;
    });

  return (
    <div className="space-y-3">
      <input type="hidden" name={name} value={JSON.stringify(rows.map((r) => r.values))} />
      {rows.length === 0 && <p className="rounded-lg border border-dashed border-zinc-200 px-3 py-4 text-center text-xs text-zinc-500">Nothing added yet.</p>}
      {rows.map((row, index) => (
        <fieldset key={row.id} aria-label={`${itemLabel} ${index + 1}`} className="rounded-lg border border-zinc-200 bg-zinc-50/50 p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-zinc-600">
              {itemLabel} {index + 1}
            </span>
            <div className="flex gap-1">
              <button type="button" aria-label={`Move ${itemLabel} ${index + 1} up`} disabled={index === 0} className={buttonClass("ghost", "icon", "h-7 w-7")} onClick={() => move(index, -1)}>
                <StudioIcon name="ArrowUp" className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label={`Move ${itemLabel} ${index + 1} down`}
                disabled={index === rows.length - 1}
                className={buttonClass("ghost", "icon", "h-7 w-7")}
                onClick={() => move(index, 1)}
              >
                <StudioIcon name="ArrowDown" className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label={`Remove ${itemLabel} ${index + 1}`}
                disabled={rows.length <= min}
                className={buttonClass("ghost", "icon", "h-7 w-7 text-zinc-400 hover:text-red-600")}
                onClick={() => setRows((list) => list.filter((r) => r.id !== row.id))}
              >
                <StudioIcon name="Trash2" className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {fields.map((field) => {
              const id = `${baseId}-${row.id}-${field.key}`;
              const value = row.values[field.key] ?? "";
              return (
                <div key={field.key} className={cn("space-y-1", (field.wide || field.type === "textarea") && "sm:col-span-2")}>
                  <label htmlFor={id} className="block text-xs font-medium text-zinc-700">
                    {field.label}
                  </label>
                  {field.type === "textarea" ? (
                    <textarea id={id} rows={3} value={value} placeholder={field.placeholder} onChange={(e) => update(row.id, field.key, e.target.value)} className={cn(control, "py-2 leading-relaxed")} />
                  ) : field.type === "select" ? (
                    <select id={id} value={value} onChange={(e) => update(row.id, field.key, e.target.value)} className={cn(control, "h-9 pr-8")}>
                      {(field.options ?? []).map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id={id}
                      type={field.type === "number" ? "number" : "text"}
                      inputMode={field.type === "number" ? "decimal" : undefined}
                      value={value}
                      placeholder={field.placeholder}
                      onChange={(e) => update(row.id, field.key, e.target.value)}
                      className={cn(control, "h-9")}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </fieldset>
      ))}
      {rows.length < max && (
        <button
          type="button"
          className={buttonClass("ghost", "sm", "text-[#e40a2d] hover:text-[#c50826]")}
          onClick={() =>
            setRows((list) => [
              ...list,
              { id: nextId.current++, values: Object.fromEntries(fields.map((f) => [f.key, f.type === "select" ? (f.options?.[0]?.value ?? "") : ""])) },
            ])
          }
        >
          <StudioIcon name="Plus" className="h-4 w-4" />
          {addLabel}
        </button>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* OrderedPicker: choose several options and order them                      */
/* -------------------------------------------------------------------------- */
export function OrderedPicker({
  name,
  options,
  defaultValue = [],
  addLabel = "Add…",
  emptyLabel = "Nothing selected.",
  id,
}: {
  name: string;
  options: { value: string; label: string; hint?: string }[];
  defaultValue?: string[];
  addLabel?: string;
  emptyLabel?: string;
  id?: string;
}) {
  const [selected, setSelected] = useState<string[]>(defaultValue);
  const byValue = new Map(options.map((o) => [o.value, o]));
  const available = options.filter((o) => !selected.includes(o.value));

  return (
    <div className="space-y-2">
      {selected.length === 0 ? (
        <p className="rounded-lg border border-dashed border-zinc-200 px-3 py-3 text-xs text-zinc-500">{emptyLabel}</p>
      ) : (
        <ol className="divide-y divide-zinc-100 rounded-lg border border-zinc-200">
          {selected.map((value, index) => {
            const option = byValue.get(value);
            return (
              <li key={value} className="flex items-center gap-2 px-3 py-2">
                <input type="hidden" name={name} value={value} />
                <span className="w-5 text-xs tabular-nums text-zinc-400">{index + 1}.</span>
                <span className="min-w-0 flex-1 truncate text-sm text-zinc-800">
                  {option?.label ?? value}
                  {option?.hint && <span className="ml-2 text-xs text-amber-700">{option.hint}</span>}
                  {!option && <span className="ml-2 text-xs text-red-600">(no longer exists)</span>}
                </span>
                <button
                  type="button"
                  aria-label={`Move ${option?.label ?? value} up`}
                  disabled={index === 0}
                  className={buttonClass("ghost", "icon", "h-7 w-7")}
                  onClick={() =>
                    setSelected((list) => {
                      const next = [...list];
                      [next[index - 1], next[index]] = [next[index]!, next[index - 1]!];
                      return next;
                    })
                  }
                >
                  <StudioIcon name="ArrowUp" className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${option?.label ?? value}`}
                  className={buttonClass("ghost", "icon", "h-7 w-7 text-zinc-400 hover:text-red-600")}
                  onClick={() => setSelected((list) => list.filter((v) => v !== value))}
                >
                  <StudioIcon name="X" className="h-3.5 w-3.5" />
                </button>
              </li>
            );
          })}
        </ol>
      )}
      {available.length > 0 && (
        <select
          id={id}
          aria-label={addLabel}
          value=""
          onChange={(e) => {
            const value = e.target.value;
            if (value) setSelected((list) => [...list, value]);
          }}
          className={cn(control, "h-9 pr-8 sm:w-80")}
        >
          <option value="">{addLabel}</option>
          {available.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
              {o.hint ? ` (${o.hint})` : ""}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* CountedInput: text input / textarea with a live character counter          */
/* -------------------------------------------------------------------------- */
export function CountedInput({
  name,
  id,
  defaultValue = "",
  max,
  min,
  multiline = false,
  placeholder,
  required,
}: {
  name: string;
  id?: string;
  defaultValue?: string | null;
  /** Recommended maximum (soft limit, shown in amber when exceeded) */
  max: number;
  /** Recommended minimum when filled in */
  min?: number;
  multiline?: boolean;
  placeholder?: string;
  required?: boolean;
}) {
  const [value, setValue] = useState(defaultValue ?? "");
  const length = value.trim().length;
  const outOfRange = length > 0 && (length > max || (min !== undefined && length < min));
  return (
    <div className="space-y-1">
      {multiline ? (
        <textarea
          id={id}
          name={name}
          rows={3}
          value={value}
          required={required}
          placeholder={placeholder}
          onChange={(e) => setValue(e.target.value)}
          className={cn(control, "py-2 leading-relaxed")}
        />
      ) : (
        <input id={id} name={name} value={value} required={required} placeholder={placeholder} onChange={(e) => setValue(e.target.value)} className={cn(control, "h-9")} />
      )}
      <p className={cn("text-right text-[11px] tabular-nums", outOfRange ? "text-amber-700" : "text-zinc-500")}>
        {length} / {min !== undefined ? `${min}–${max}` : max} characters
        {outOfRange && (length > max ? " · too long for search snippets" : " · short")}
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* FormModal: trigger button + dialog + ActionForm that closes on success      */
/* -------------------------------------------------------------------------- */
export function FormModal({
  title,
  description,
  action,
  triggerLabel,
  triggerIcon,
  triggerVariant = "secondary",
  triggerSize = "sm",
  triggerClassName,
  triggerTitle,
  submitLabel = "Save",
  size = "lg",
  children,
}: {
  title: ReactNode;
  description?: ReactNode;
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  triggerLabel?: ReactNode;
  triggerIcon?: string;
  triggerVariant?: ButtonVariant;
  triggerSize?: ButtonSize;
  triggerClassName?: string;
  /** Accessible name when the trigger shows only an icon */
  triggerTitle?: string;
  submitLabel?: string;
  size?: "sm" | "md" | "lg" | "xl";
  children: ReactNode;
}) {
  return (
    <Modal
      title={title}
      description={description}
      size={size}
      trigger={(open) => (
        <button type="button" onClick={open} title={triggerTitle} aria-label={triggerTitle} className={buttonClass(triggerVariant, triggerSize, triggerClassName)}>
          {triggerIcon && <StudioIcon name={triggerIcon} className="h-4 w-4" />}
          {triggerLabel}
        </button>
      )}
    >
      {(close) => (
        <ActionForm action={action} onSuccess={close} className="space-y-4">
          {children}
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-zinc-100 pt-4">
            <button type="button" onClick={close} className={buttonClass("ghost", "md")}>
              Cancel
            </button>
            <SubmitButton pendingLabel="Saving…">{submitLabel}</SubmitButton>
          </div>
        </ActionForm>
      )}
    </Modal>
  );
}
