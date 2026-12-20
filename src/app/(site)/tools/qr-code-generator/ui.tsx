"use client";

/**
 * Accessible building blocks for the QR code generator: radio-group
 * pickers (arrow keys, roving focus, a check mark on the chosen option so
 * color is never the only cue), tabs, color fields with a validated hex
 * input, sliders and switches.
 */
import React, { useId, useRef, useState } from "react";
import { Check } from "lucide-react";
import { normalizeHex } from "@/lib/qr/style";

const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f52b47] focus-visible:ring-offset-2 focus-visible:ring-offset-[#141414]";

export const labelClass = "block text-xs font-semibold text-[#b4b8bb] mb-1.5";
export const inputClass =
  "w-full px-3.5 py-2.5 rounded-xl bg-[#191919] border border-white/12 text-sm text-white placeholder-slate-500 focus:border-[#e40a2d] focus:outline-none";
export const groupTitle = "text-[11px] font-bold text-[#b4b8bb] uppercase tracking-wider mb-2";

/** Moves focus and selection with the arrow keys, Home and End. */
function useRoving<T extends string>(values: readonly T[], value: T | null, onChange: (v: T) => void) {
  const refs = useRef(new Map<T, HTMLButtonElement>());
  const onKeyDown = (e: React.KeyboardEvent, current: T) => {
    const i = values.indexOf(current);
    let next = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (i + 1) % values.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (i - 1 + values.length) % values.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = values.length - 1;
    if (next < 0) return;
    e.preventDefault();
    onChange(values[next]);
    refs.current.get(values[next])?.focus();
  };
  const tabIndex = (v: T) => (v === (value ?? values[0]) ? 0 : -1);
  const ref = (v: T) => (el: HTMLButtonElement | null) => {
    if (el) refs.current.set(v, el);
    else refs.current.delete(v);
  };
  return { onKeyDown, tabIndex, ref };
}

export interface PickerOption<T extends string> {
  value: T;
  label: string;
  /** A drawn sample of the option (an <svg>), or an icon. */
  sample?: React.ReactNode;
}

export function RadioCards<T extends string>({
  label,
  name,
  options,
  value,
  onChange,
  columns = "grid-cols-3 sm:grid-cols-6",
  size = "md",
  hideLabels = false,
  disabled = false,
}: {
  /** Visible group title, also the start of each option's accessible name ("Dots: rounded"). */
  label: string;
  /** Prefix for each option's aria-label; defaults to label. */
  name?: string;
  options: readonly PickerOption<T>[];
  value: T | null;
  onChange: (v: T) => void;
  columns?: string;
  size?: "sm" | "md";
  hideLabels?: boolean;
  disabled?: boolean;
}) {
  const id = useId();
  const roving = useRoving(
    options.map((o) => o.value),
    value,
    onChange,
  );
  return (
    <div>
      <div id={id} className={groupTitle}>
        {label}
      </div>
      <div role="radiogroup" aria-labelledby={id} aria-disabled={disabled || undefined} className={`grid ${columns} gap-2`}>
        {options.map((o) => {
          const checked = o.value === value;
          return (
            <button
              key={o.value}
              ref={roving.ref(o.value)}
              type="button"
              role="radio"
              aria-checked={checked}
              aria-label={`${name ?? label}: ${o.label.toLowerCase()}`}
              tabIndex={roving.tabIndex(o.value)}
              disabled={disabled}
              onClick={() => onChange(o.value)}
              onKeyDown={(e) => roving.onKeyDown(e, o.value)}
              className={`relative flex flex-col items-center justify-center gap-1.5 rounded-xl border text-[11px] font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${size === "sm" ? "p-2" : "p-2.5"} ${focusRing} ${
                checked ? "border-[#e40a2d] bg-[#e40a2d]/12 text-white" : "border-white/10 bg-[#191919] text-[#b4b8bb] hover:border-white/25 hover:text-white"
              }`}
            >
              {checked && (
                <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#e40a2d] text-white" aria-hidden="true">
                  <Check className="h-3 w-3" strokeWidth={3} />
                </span>
              )}
              {o.sample}
              {!hideLabels && <span className="leading-tight text-center">{o.label}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export interface TabItem<T extends string> {
  id: T;
  label: string;
}

export function Tabs<T extends string>({
  label,
  tabs,
  value,
  onChange,
  idPrefix,
  columns = "grid-cols-3 sm:grid-cols-6",
}: {
  label: string;
  tabs: readonly TabItem<T>[];
  value: T;
  onChange: (v: T) => void;
  idPrefix: string;
  columns?: string;
}) {
  const roving = useRoving(
    tabs.map((t) => t.id),
    value,
    onChange,
  );
  return (
    <div role="tablist" aria-label={label} className={`grid ${columns} gap-1.5 rounded-2xl bg-[#111111] p-1.5 border border-white/10`}>
      {tabs.map((t) => {
        const selected = t.id === value;
        return (
          <button
            key={t.id}
            ref={roving.ref(t.id)}
            type="button"
            role="tab"
            id={`${idPrefix}-tab-${t.id}`}
            aria-selected={selected}
            aria-controls={`${idPrefix}-panel-${t.id}`}
            tabIndex={roving.tabIndex(t.id)}
            onClick={() => onChange(t.id)}
            onKeyDown={(e) => roving.onKeyDown(e, t.id)}
            className={`rounded-xl px-2 py-2.5 text-xs font-bold transition-colors cursor-pointer ${focusRing} ${
              selected ? "bg-[#e40a2d] text-white shadow-md shadow-[#e40a2d]/25 underline decoration-2 underline-offset-4" : "text-[#b4b8bb] hover:bg-white/5 hover:text-white"
            }`}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

/** A color swatch picker with a hex field next to it (#RGB or #RRGGBB, checked as you type). */
export function ColorField({ label, value, onChange, disabled = false }: { label: string; value: string; onChange: (hex: string) => void; disabled?: boolean }) {
  const id = useId();
  const [draft, setDraft] = useState<{ for: string; text: string } | null>(null);
  const text = draft && draft.for === value ? draft.text : value;
  const valid = normalizeHex(text) !== null;
  return (
    <div>
      <label htmlFor={`${id}-hex`} className={labelClass}>
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={`${label}: color picker`}
          value={value}
          disabled={disabled}
          onChange={(e) => {
            setDraft(null);
            onChange(e.target.value);
          }}
          className={`h-10 w-12 shrink-0 cursor-pointer rounded-lg border border-white/12 bg-[#191919] p-1 disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
        />
        <input
          id={`${id}-hex`}
          type="text"
          inputMode="text"
          spellCheck={false}
          autoComplete="off"
          maxLength={7}
          value={text}
          disabled={disabled}
          aria-invalid={!valid}
          aria-describedby={valid ? undefined : `${id}-err`}
          onChange={(e) => {
            const next = e.target.value.trim();
            setDraft({ for: value, text: next });
            const hex = normalizeHex(next.startsWith("#") ? next : `#${next}`);
            if (hex) onChange(hex);
          }}
          onBlur={() => setDraft(null)}
          className={`${inputClass} font-mono uppercase ${valid ? "" : "border-rose-400 focus:border-rose-400"}`}
        />
      </div>
      {!valid && (
        <p id={`${id}-err`} className="mt-1 text-[11px] text-rose-300">
          Use #RGB or #RRGGBB, for example #000 or #1a2b3c.
        </p>
      )}
    </div>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = "",
  onChange,
  hint,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
  hint?: React.ReactNode;
}) {
  const id = useId();
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className={labelClass}>
          {label}
        </label>
        <span className="text-xs font-mono text-white" aria-hidden="true">
          {value}
          {unit}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={`${value}${unit}`}
        onChange={(e) => onChange(Number(e.target.value))}
        className={`w-full accent-[#e40a2d] cursor-pointer ${focusRing}`}
      />
      {hint}
    </div>
  );
}

export function Toggle({ label, checked, onChange, disabled = false, description }: { label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; description?: string }) {
  const id = useId();
  return (
    <div className="flex items-start gap-3">
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        aria-describedby={description ? `${id}-d` : undefined}
        className={`mt-0.5 relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${focusRing} ${
          checked ? "border-[#e40a2d] bg-[#e40a2d]" : "border-white/20 bg-[#262626]"
        }`}
      >
        <span className={`inline-flex h-4 w-4 items-center justify-center rounded-full bg-white text-[#e40a2d] transition-transform ${checked ? "translate-x-6" : "translate-x-1"}`}>
          {checked && <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />}
        </span>
      </button>
      <div>
        <label htmlFor={id} className="text-xs font-semibold text-white cursor-pointer">
          {label}
        </label>
        {description && (
          <p id={`${id}-d`} className="text-[11px] text-[#878c8f] leading-relaxed">
            {description}
          </p>
        )}
      </div>
    </div>
  );
}

export function ResetLink({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <div className="pt-2 border-t border-white/10">
      <button type="button" onClick={onClick} className={`text-xs font-semibold text-[#b4b8bb] underline underline-offset-4 hover:text-white cursor-pointer rounded ${focusRing}`}>
        {children}
      </button>
    </div>
  );
}

export { focusRing };
