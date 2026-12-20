"use client";

import React, { useState } from "react";
import { CheckCircle2, AlertCircle, ShieldCheck, Info } from "lucide-react";
import type { SchemaResponse } from "@/lib/tools/json/jobs";

/** Fits the sample order in the formatter. */
const EXAMPLE_SCHEMA = `{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "required": ["order", "customer", "items"],
  "properties": {
    "order": { "type": "integer" },
    "customer": {
      "type": "object",
      "required": ["name"],
      "properties": {
        "name": { "type": "string" },
        "city": { "type": "string" }
      }
    },
    "items": {
      "type": "array",
      "minItems": 1,
      "items": {
        "type": "object",
        "required": ["sku", "qty", "price"],
        "properties": {
          "sku": { "type": "string", "pattern": "^[A-Z]+-[0-9]+$" },
          "qty": { "type": "integer", "minimum": 1 },
          "price": { "type": "number", "minimum": 0 }
        }
      }
    },
    "paid": { "type": "boolean" }
  }
}`;

export default function SchemaPanel({ check }: { check: (schema: string) => Promise<SchemaResponse | null> }) {
  const [schema, setSchema] = useState("");
  const [result, setResult] = useState<SchemaResponse | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    if (!schema.trim()) return;
    setBusy(true);
    try {
      setResult(await check(schema));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="h-[27rem] overflow-auto p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor="json-schema" className="text-xs font-bold uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[#e40a2d]" aria-hidden="true" /> JSON Schema
        </label>
        <button type="button" onClick={() => { setSchema(EXAMPLE_SCHEMA); setResult(null); }} className="text-[11px] font-semibold text-slate-300 underline underline-offset-2 hover:text-white cursor-pointer">
          Use an example schema
        </button>
      </div>
      <textarea
        id="json-schema"
        value={schema}
        onChange={(e) => {
          setSchema(e.target.value);
          setResult(null);
        }}
        aria-describedby="json-schema-help"
        placeholder={'{\n  "type": "object",\n  "required": ["id"]\n}'}
        rows={9}
        wrap="off"
        spellCheck={false}
        className="w-full p-3 rounded-xl bg-[#0d0d0d] border border-white/12 text-slate-200 font-mono text-xs leading-relaxed focus:outline-none focus:border-[#e40a2d] resize-y whitespace-pre"
      />
      <p id="json-schema-help" className="text-[11px] text-[#a1a6a9]">
        Drafts 4, 6, 7, 2019-09 and 2020-12, read from the schema&apos;s <code className="font-mono">$schema</code>. Checked in your browser; a{" "}
        <code className="font-mono">$ref</code> to another file isn&apos;t fetched.
      </p>
      <button
        type="button"
        onClick={run}
        disabled={!schema.trim() || busy}
        className="py-2 px-4 rounded-xl bg-[#e40a2d] hover:bg-[#ff1e42] disabled:opacity-50 disabled:cursor-default text-white text-xs font-bold cursor-pointer"
      >
        {busy ? "Checking…" : "Check against schema"}
      </button>

      <div aria-live="polite" data-testid="schema-result">
        {result?.ok === true && result.valid && (
          <p className="p-3 rounded-xl border bg-emerald-950/60 border-emerald-800 text-emerald-300 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" /> Matches the schema ({result.draft}).
          </p>
        )}
        {result?.ok === true && !result.valid && (
          <div className="p-3 rounded-xl border bg-rose-950/60 border-rose-800 text-rose-200 text-xs space-y-2">
            <p className="font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" aria-hidden="true" />
              {result.total === 1 ? "1 problem" : `${result.total.toLocaleString()} problems`} ({result.draft})
              {result.total > result.errors.length ? `, first ${result.errors.length} shown` : ""}
            </p>
            <ul className="space-y-1.5">
              {result.errors.map((e, i) => (
                <li key={i} className="flex flex-wrap gap-x-2">
                  <code className="font-mono text-rose-100 bg-black/40 rounded px-1.5">{e.path}</code>
                  <span>{e.message}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {result?.ok === true && result.rounded > 0 && (
          <p className="mt-2 p-3 rounded-xl border bg-amber-950/50 border-amber-800 text-amber-200 text-xs flex items-start gap-2">
            <Info className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            {result.rounded === 1 ? "1 number is" : `${result.rounded.toLocaleString()} numbers are`} too big or too precise for JavaScript, so the schema check compares{" "}
            {result.rounded === 1 ? "it" : "them"} rounded. The formatted output keeps them exact.
          </p>
        )}
        {result?.ok === false && (
          <p role="alert" className="p-3 rounded-xl border bg-rose-950/60 border-rose-800 text-rose-200 text-xs">
            {result.where === "schema" ? `Schema problem${result.error.line > 1 || result.error.column > 1 ? `, line ${result.error.line}, column ${result.error.column}` : ""}: ` : ""}
            {result.error.message}
          </p>
        )}
      </div>
    </div>
  );
}
