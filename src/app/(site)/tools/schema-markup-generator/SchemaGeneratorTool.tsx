"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, Check, Copy, Download, ExternalLink, Info, Lightbulb, Plus, RotateCcw, Trash2, XCircle } from "lucide-react";
import type { ToolChromeProps } from "../ToolChrome";
import { ToolFrame, ghostBtn, hint, panel, segment, smallInput } from "@/components/seo-tools/ui";
import { downloadText } from "@/lib/seo-tools/client";
import { useActionGate } from "@/components/tools/ActionGate";
import type { ToolGateClientConfig } from "@/lib/gate/config";
import {
  RICH_RESULTS_TEST,
  SCHEMA_FORMS,
  SCHEMA_VALIDATOR,
  FORM_BY_TYPE,
  buildSchema,
  checkSchema,
  defaultsFor,
  toScriptTag,
  type Field,
  type FormValues,
  type Group,
  type Issue,
  type SchemaType,
} from "@/lib/seo-tools/schema-builder";
import { toolUse } from "@/lib/analytics/toolUse";

const TOOL = "schema-markup-generator";

const INPUT_TYPE: Partial<Record<Field["kind"], string>> = { url: "url", email: "email", tel: "tel", date: "date", datetime: "datetime-local", time: "time" };

function NeedChip({ need }: { need?: Field["need"] }) {
  if (!need) return null;
  return need === "required" ? (
    <span className="ml-2 rounded-full bg-[#e40a2d]/20 px-2 py-0.5 text-[11px] font-bold text-red-100">Required</span>
  ) : (
    <span className="ml-2 rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-[#d2d5d7]">Recommended</span>
  );
}

function FieldInput({ id, field, value, onChange }: { id: string; field: Field; value: string; onChange: (value: string) => void }) {
  const hintId = field.hint ? `${id}-hint` : undefined;
  const common = { id, value, "aria-describedby": hintId, onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => onChange(e.target.value) };
  let control: React.ReactNode;
  if (field.kind === "select") {
    control = (
      <select {...common} className={smallInput}>
        {field.options!.map((o) => (
          <option key={o.value} value={o.value} className="bg-[#111]">
            {o.label}
          </option>
        ))}
      </select>
    );
  } else if (field.kind === "textarea" || field.kind === "urls") {
    control = <textarea {...common} rows={3} placeholder={field.placeholder} spellCheck={field.kind !== "urls"} className={`${smallInput} py-2 min-h-24`} />;
  } else {
    control = (
      <input
        {...common}
        type={INPUT_TYPE[field.kind] ?? "text"}
        inputMode={field.kind === "number" ? "decimal" : undefined}
        autoCapitalize={field.kind === "url" || field.kind === "email" || field.kind === "currency" ? "none" : undefined}
        spellCheck={field.kind === "text"}
        placeholder={field.placeholder}
        className={`${smallInput} [color-scheme:dark]`}
      />
    );
  }
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 flex flex-wrap items-center text-sm font-semibold text-white">
        {field.label}
        <NeedChip need={field.need} />
      </label>
      {control}
      {field.hint && (
        <p id={hintId} className="mt-1 text-xs text-[#878c8f]">
          {field.hint}
        </p>
      )}
    </div>
  );
}

function GroupEditor({ type, group, values, onChange }: { type: SchemaType; group: Group; values: FormValues; onChange: (rows: FormValues["groups"][string]) => void }) {
  const rows = values.groups[group.key] ?? [];
  const blank = () => Object.fromEntries(group.fields.map((f) => [f.key, f.kind === "select" ? f.options![0].value : ""]));
  return (
    <div>
      {group.hint && <p className="mb-3 text-xs text-[#878c8f]">{group.hint}</p>}
      <ol className="space-y-4">
        {rows.map((row, i) => (
          <li key={i}>
            <fieldset className="rounded-xl border border-white/10 p-4">
              <legend className="px-1 text-xs font-bold uppercase tracking-wide text-[#878c8f]">
                {group.itemLabel} {i + 1}
              </legend>
              <div className={`grid gap-3 ${group.fields.length >= 3 ? "sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)]" : "grid-cols-1"}`}>
                {group.fields.map((field) => (
                  <FieldInput
                    key={field.key}
                    id={`${type}-${group.key}-${i}-${field.key}`}
                    field={field}
                    value={row[field.key] ?? ""}
                    onChange={(value) => onChange(rows.map((r, j) => (j === i ? { ...r, [field.key]: value } : r)))}
                  />
                ))}
              </div>
              {rows.length > group.min && (
                <button type="button" className={`${ghostBtn} mt-3`} onClick={() => onChange(rows.filter((_, j) => j !== i))}>
                  <Trash2 className="w-4 h-4" aria-hidden="true" /> Remove {group.itemLabel.toLowerCase()} {i + 1}
                </button>
              )}
            </fieldset>
          </li>
        ))}
      </ol>
      {rows.length < group.max && (
        <button type="button" className={`${ghostBtn} mt-3`} onClick={() => onChange([...rows, blank()])}>
          <Plus className="w-4 h-4" aria-hidden="true" /> Add {group.itemLabel.toLowerCase()}
        </button>
      )}
    </div>
  );
}

const ISSUE_ICON: Record<Issue["level"], React.ReactNode> = {
  error: <XCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-400" aria-hidden="true" />,
  warning: <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-300" aria-hidden="true" />,
  tip: <Lightbulb className="w-4 h-4 mt-0.5 shrink-0 text-sky-300" aria-hidden="true" />,
};
const ISSUE_PREFIX: Record<Issue["level"], string> = { error: "Fix: ", warning: "Check: ", tip: "Tip: " };

export default function SchemaGeneratorTool({ breadcrumb, heading, gate }: ToolChromeProps & { gate?: ToolGateClientConfig }) {
  const [type, setType] = useState<SchemaType>("LocalBusiness");
  const [all, setAll] = useState<Partial<Record<SchemaType, FormValues>>>({});
  const [copied, setCopied] = useState(false);
  const actionGate = useActionGate(gate);
  const values = all[type] ?? defaultsFor(type);
  const form = FORM_BY_TYPE.get(type)!;
  const setValues = (next: FormValues) => setAll((a) => ({ ...a, [type]: next }));
  const setField = (key: string, value: string) => setValues({ ...values, fields: { ...values.fields, [key]: value } });

  const code = useMemo(() => toScriptTag(buildSchema(type, values)), [type, values]);
  const issues = useMemo(() => checkSchema(type, values), [type, values]);
  const errors = issues.filter((i) => i.level === "error").length;

  return (
    <ToolFrame breadcrumb={breadcrumb} heading={heading}>
      <div className={panel}>
        <h2 id="schema-type-label" className="text-sm font-semibold text-white mb-3">
          What is the page about?
        </h2>
        <div className="flex flex-wrap gap-2" role="group" aria-labelledby="schema-type-label">
          {SCHEMA_FORMS.map((f) => (
            <button key={f.type} type="button" aria-pressed={type === f.type} className={segment(type === f.type)} onClick={() => setType(f.type)}>
              {f.label}
            </button>
          ))}
        </div>
        <p className="mt-4 text-sm text-[#b4b8bb]">
          {form.summary}{" "}
          <a href={form.docs} target="_blank" rel="noopener noreferrer" className="underline hover:text-white">
            {form.docs.includes("schema.org") ? "schema.org reference" : "Google's guide"}
          </a>
        </p>
        {form.notice && (
          <p className="mt-3 flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-100" data-testid="schema-notice">
            <Info className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
            {form.notice}
          </p>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
        <form className="space-y-6" onSubmit={(e) => e.preventDefault()} aria-label={`${form.label} details`} data-testid="schema-form">
          {form.sections.map((section) => {
            const fields = (section.fields ?? []).filter((f) => !f.when || f.when(values));
            if (!fields.length && !section.group) return null;
            return (
              <section key={section.title} className={panel} aria-labelledby={`${type}-${section.title}`}>
                <h3 id={`${type}-${section.title}`} className="text-base font-bold text-white mb-4">
                  {section.title}
                </h3>
                {fields.length > 0 && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {fields.map((field) => (
                      <div key={field.key} className={field.kind === "textarea" || field.kind === "urls" ? "sm:col-span-2" : ""}>
                        <FieldInput id={`${type}-${field.key}`} field={field} value={values.fields[field.key] ?? ""} onChange={(v) => setField(field.key, v)} />
                      </div>
                    ))}
                  </div>
                )}
                {section.group && (
                  <GroupEditor type={type} group={section.group} values={values} onChange={(rows) => setValues({ ...values, groups: { ...values.groups, [section.group!.key]: rows } })} />
                )}
              </section>
            );
          })}
          <button type="button" className={ghostBtn} onClick={() => setValues(defaultsFor(type))}>
            <RotateCcw className="w-4 h-4" aria-hidden="true" /> Clear this form
          </button>
        </form>

        <div className="space-y-6 lg:sticky lg:top-24">
          <div className={panel}>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <h2 className="text-lg font-bold text-white">JSON-LD code</h2>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className={ghostBtn}
                  onClick={() =>
                    actionGate.runGated(
                      () => {
                        navigator.clipboard.writeText(code);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 2000);
                        toolUse(TOOL, `${type}:copy`);
                      },
                      () => ({
                        summaryNote: `Here is your generated ${form.label} JSON-LD structured data markup.`,
                        resultText: code,
                        attachments: [{ filename: `schema-${type.toLowerCase()}.html`, contentType: "text/html; charset=utf-8", text: code }],
                        resultFingerprint: `schema:${type}:${code.length}:${code.slice(0, 80)}`,
                      }),
                      ["Copy or download JSON-LD markup", "Email copy for your developer or CMS"]
                    )
                  }
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-400" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
                  {copied ? "Copied" : "Copy code"}
                </button>
                <button
                  type="button"
                  className={ghostBtn}
                  onClick={() =>
                    actionGate.runGated(
                      () => {
                        downloadText(`schema-${type.toLowerCase()}.html`, code, "text/html;charset=utf-8");
                        toolUse(TOOL, `${type}:download`);
                      },
                      () => ({
                        summaryNote: `Here is your generated ${form.label} JSON-LD structured data markup.`,
                        resultText: code,
                        attachments: [{ filename: `schema-${type.toLowerCase()}.html`, contentType: "text/html; charset=utf-8", text: code }],
                        resultFingerprint: `schema:${type}:${code.length}:${code.slice(0, 80)}`,
                      }),
                      ["Copy or download JSON-LD markup", "Email copy for your developer or CMS"]
                    )
                  }
                >
                  <Download className="w-4 h-4" aria-hidden="true" /> Download
                </button>
              </div>
            </div>
            {actionGate.modal}
            <pre data-testid="schema-output" className="max-h-[28rem] overflow-auto rounded-xl bg-black/50 border border-white/10 p-4 text-xs text-emerald-200 font-mono whitespace-pre">
              {code}
            </pre>
            <p className={hint}>Paste it into the page&apos;s HTML, in the head or the body. Only describe what visitors can see on that page.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <a href={RICH_RESULTS_TEST} target="_blank" rel="noopener noreferrer" className={ghostBtn} onClick={() => toolUse(TOOL, `${type}:test`)}>
                <ExternalLink className="w-4 h-4" aria-hidden="true" /> Test in Google&apos;s Rich Results Test
              </a>
              <a href={SCHEMA_VALIDATOR} target="_blank" rel="noopener noreferrer" className={ghostBtn}>
                <ExternalLink className="w-4 h-4" aria-hidden="true" /> Schema.org validator
              </a>
            </div>
            <p className={hint}>In the test, choose Code, paste the code and press Test code. Or publish the page and test its address.</p>
          </div>

          <div className={panel} aria-live="polite" data-testid="schema-issues">
            <h2 className="text-lg font-bold text-white">{errors ? `${errors} thing${errors === 1 ? "" : "s"} to fix` : "Checks"}</h2>
            {issues.length === 0 ? (
              <p className="mt-2 text-sm text-emerald-300">Every required and recommended field is filled in.</p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {issues.map((issue, i) => (
                  <li key={`${issue.message}-${i}`} className="flex items-start gap-2 text-[#d2d5d7]">
                    {ISSUE_ICON[issue.level]}
                    <span>
                      <span className="sr-only">{ISSUE_PREFIX[issue.level]}</span>
                      {issue.message}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </ToolFrame>
  );
}
