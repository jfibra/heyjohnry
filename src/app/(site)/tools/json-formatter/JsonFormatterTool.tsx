"use client";

import type { ToolChromeProps } from "../ToolChrome";
import React, { useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  FileJson,
  Copy,
  Check,
  Download,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Wand2,
  Info,
  Upload,
  Loader2,
  ArrowLeftRight,
} from "lucide-react";
import { lineAt } from "@/lib/tools/json/lossless";
import { MAX_BYTES, runJob } from "@/lib/tools/json/client";
import type { InputFormat, Problem, RunResponse, SchemaResponse, View } from "@/lib/tools/json/jobs";
import { OptionalEmailResult } from "@/components/tools/OptionalEmailResult";
import type { ToolGateClientConfig } from "@/lib/gate/config";

const PANEL_FALLBACK = () => <div className="h-[27rem]" />;
const JsonTree = dynamic(() => import("./JsonTree"), { ssr: false, loading: PANEL_FALLBACK });
const SchemaPanel = dynamic(() => import("./SchemaPanel"), { ssr: false, loading: PANEL_FALLBACK });

/** Inputs up to this size get the error line highlighted behind the textarea. */
const HIGHLIGHT_LIMIT = 200_000;
/** Bigger inputs aren't put in the textarea unless asked: laying out megabytes of text freezes the page. */
const EDIT_LIMIT = 1_000_000;
/** The output box shows this much of a bigger result; Copy and Export give all of it. */
const PREVIEW_LIMIT = 200_000;

const SAMPLES: Record<InputFormat, string> = {
  json: `{
  "order": 10234,
  "customer": {
    "name": "Juan Dela Cruz",
    "city": "Cebu"
  },
  "items": [
    { "sku": "MUG-01", "qty": 2, "price": 7.50 },
    { "sku": "TEE-02", "qty": 1, "price": 19.00 }
  ],
  "paid": true
}`,
  yaml: `order: 10234
customer:
  name: Juan Dela Cruz
  city: Cebu
items:
  - sku: MUG-01
    qty: 2
    price: 7.50
  - sku: TEE-02
    qty: 1
    price: 19.00
paid: true
`,
  csv: `sku,qty,price
MUG-01,2,7.50
TEE-02,1,19.00
`,
};

const FORMAT_LABEL: Record<InputFormat, string> = { json: "JSON", yaml: "YAML", csv: "CSV" };
const VIEWS: { id: View; label: string }[] = [
  { id: "json", label: "JSON" },
  { id: "tree", label: "Tree" },
  { id: "yaml", label: "YAML" },
  { id: "csv", label: "CSV" },
  { id: "schema", label: "Schema" },
];
type TextFormat = "json" | "yaml" | "csv";
const EXT: Record<View, TextFormat> = { json: "json", tree: "json", schema: "json", yaml: "yaml", csv: "csv" };
const MIME: Record<TextFormat, string> = { json: "application/json", yaml: "application/yaml", csv: "text/csv;charset=utf-8" };
const OUTPUT_LABEL: Record<TextFormat, string> = { json: "Formatted output", yaml: "YAML output", csv: "CSV output" };

type Ok = Extract<RunResponse, { ok: true }>;
type Result = { kind: "idle" } | { kind: "ok"; res: Ok; input: InputFormat; view: View } | { kind: "error"; error: Problem; input: InputFormat };

interface Settings {
  text: string;
  input: InputFormat;
  view: View;
  indent: number;
  sortKeys: boolean;
  lenient: boolean;
  detectTypes: boolean;
  excelSafe: boolean;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;
const size = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

function formatOf(name: string, type: string): InputFormat {
  const n = name.toLowerCase();
  if (/\.ya?ml$/.test(n) || /yaml/.test(type)) return "yaml";
  if (/\.(csv|tsv)$/.test(n) || /csv|tab-separated/.test(type)) return "csv";
  return "json";
}

let jobId = 0;

export default function JsonFormatterTool({ breadcrumb, heading, gate }: ToolChromeProps & { gate?: ToolGateClientConfig }) {
  const [input, setInput] = useState(SAMPLES.json);
  const [inputFormat, setInputFormat] = useState<InputFormat>("json");
  const [view, setView] = useState<View>("json");
  const [indent, setIndent] = useState(2);
  const [sortKeys, setSortKeys] = useState(false);
  const [lenient, setLenient] = useState(false);
  const [detectTypes, setDetectTypes] = useState(true);
  const [excelSafe, setExcelSafe] = useState(true);
  const [result, setResult] = useState<Result>({ kind: "idle" });
  const [busy, setBusy] = useState(false);
  const [fileMessage, setFileMessage] = useState<{ tone: "info" | "error"; text: string } | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [editLarge, setEditLarge] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const latestRun = useRef(0);
  const busyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const settings: Settings = { text: input, input: inputFormat, view, indent, sortKeys, lenient, detectTypes, excelSafe };

  /** Formats or converts in the worker. `over` carries values just chosen (state updates land later). */
  const run = async (over: Partial<Settings> = {}): Promise<RunResponse | null> => {
    const s = { ...settings, ...over };
    if (!s.text.trim()) {
      setResult({ kind: "idle" });
      return null;
    }
    const id = ++jobId;
    latestRun.current = id;
    if (busyTimer.current) clearTimeout(busyTimer.current);
    busyTimer.current = setTimeout(() => setBusy(true), 150);
    const res = await runJob({
      kind: "run",
      id,
      text: s.text,
      input: s.input,
      lenient: s.lenient && s.input === "json",
      detectTypes: s.detectTypes,
      view: s.view,
      indent: s.indent,
      sortKeys: s.sortKeys,
      excelSafe: s.excelSafe,
    });
    if (res.kind !== "run") return null;
    if (id !== latestRun.current) return res;
    if (busyTimer.current) clearTimeout(busyTimer.current);
    setBusy(false);
    setResult(res.ok ? { kind: "ok", res, input: s.input, view: s.view } : { kind: "error", error: res.error, input: s.input });
    return res;
  };

  const handleFormat = (n: number) => {
    setIndent(n);
    setView("json");
    void run({ indent: n, view: "json" });
  };
  const handleAutoFix = () => {
    setLenient(true);
    void run({ lenient: true });
  };

  const chooseView = (v: View) => {
    setView(v);
    if (input.trim()) void run({ view: v });
  };

  /** Re-runs with a changed option when there's already a result to update. */
  const rerun = (over: Partial<Settings>) => {
    if (result.kind !== "idle") void run(over);
  };

  const chooseFormat = (f: InputFormat) => {
    if (f === inputFormat) return;
    // The untouched sample switches to the same data in the new format.
    const text = input === SAMPLES[inputFormat] ? SAMPLES[f] : input;
    setInput(text);
    setInputFormat(f);
    setLenient(false);
    setFileMessage(null);
    if (result.kind !== "idle") void run({ text, input: f, lenient: false });
    else setResult({ kind: "idle" });
  };

  const checkSchema = async (schema: string): Promise<SchemaResponse | null> => {
    const data = await run({ view: "schema" });
    if (!data) return { kind: "schema", id: 0, ok: false, where: "data", error: { message: "Paste or open some data first.", line: 1, column: 1, offset: 0 } };
    if (!data.ok) return { kind: "schema", id: 0, ok: false, where: "data", error: { message: `Fix the data first: ${data.error.message}`, line: 1, column: 1, offset: 0 } };
    const res = await runJob({ kind: "schema", id: ++jobId, schema });
    return res.kind === "schema" ? res : null;
  };

  const openFile = async (file: File) => {
    if (file.size > MAX_BYTES) {
      setFileMessage({ tone: "error", text: `${file.name} is ${size(file.size)}. The formatter takes files up to 10 MB.` });
      return;
    }
    const text = await file.text();
    const f = formatOf(file.name, file.type);
    setEditLarge(false);
    setFileName(file.name);
    setInput(text);
    setInputFormat(f);
    setLenient(false);
    setFileMessage({ tone: "info", text: `Opened ${file.name} (${size(file.size)}) as ${FORMAT_LABEL[f]}.` });
    await run({ text, input: f, lenient: false });
  };

  /** Puts the caret at the error and scrolls the input to it. */
  const goToError = () => {
    if (result.kind !== "error") return;
    const at = Math.min(result.error.offset, input.length);
    const select = () => {
      inputRef.current?.focus();
      inputRef.current?.setSelectionRange(at, Math.min(at + 1, input.length));
    };
    if (inputRef.current) select();
    else {
      // A large input is shown as a summary: open the editor first.
      setEditLarge(true);
      setTimeout(select, 0);
    }
  };

  const outputText = result.kind === "ok" ? result.res.text : "";
  const outputExt = result.kind === "ok" ? EXT[result.view] : inputFormat;

  const handleCopy = () => {
    navigator.clipboard.writeText(outputText || input);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const ext = outputText ? outputExt : inputFormat;
    const text = outputText || input;
    // A byte-order mark so Excel opens UTF-8 CSV correctly.
    const blob = new Blob([ext === "csv" ? `\uFEFF${text}` : text], { type: MIME[ext] });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `heyjohnry-data-${Date.now()}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleClear = () => {
    latestRun.current = ++jobId;
    setInput("");
    setFileName(null);
    setEditLarge(false);
    setResult({ kind: "idle" });
    setFileMessage(null);
    setLenient(false);
  };

  const onTabKey = (e: React.KeyboardEvent, i: number) => {
    const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    const to = e.key === "Home" ? 0 : e.key === "End" ? VIEWS.length - 1 : by ? (i + by + VIEWS.length) % VIEWS.length : -1;
    if (to < 0) return;
    e.preventDefault();
    tabRefs.current[to]?.focus();
    chooseView(VIEWS[to].id);
  };

  const error = result.kind === "error" ? result.error : null;
  const errorLine = error ? lineAt(input, error.line) : null;
  const highlight = error && errorLine && input.length <= HIGHLIGHT_LIMIT;
  const ok = result.kind === "ok" ? result.res : null;
  const textView = view === "json" || view === "yaml" || view === "csv";
  const shownText = result.kind === "ok" && result.view === view ? outputText : "";
  const preview = shownText.length > PREVIEW_LIMIT ? shownText.slice(0, PREVIEW_LIMIT) : shownText;
  const largeInput = input.length > EDIT_LIMIT && !editLarge;
  const btn = "py-2 px-4 rounded-xl bg-[#222222] hover:bg-slate-700 text-white text-xs font-bold transition-colors cursor-pointer";

  return (
    <div className="relative py-12 sm:py-20 bg-[#0d0d0d] min-h-screen overflow-hidden">
      <div className="ambient-glow-mesh" />
      <div className="ambient-orb-blue" />
      <div className="ambient-orb-purple" />
      <div className="absolute inset-0 bg-grid-dark opacity-40 pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {breadcrumb}

        {/* Page Header */}
        <div className="max-w-3xl mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#e40a2d]/15 border border-amber-800/80 text-amber-400 text-xs font-semibold mb-3">
            <FileJson className="w-3.5 h-3.5" />
            <span>Developer Code Inspector</span>
          </div>
          {heading}
        </div>

        {/* Main Work Area */}
        <div className="space-y-6">
          {/* Action Bar */}
          <div className="workshop-panel p-4 rounded-2xl border border-white/10 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => handleFormat(2)} className="py-2 px-4 rounded-xl bg-[#e40a2d] hover:bg-[#ff1e42] text-white text-xs font-bold transition-colors cursor-pointer shadow-sm">
                Beautify (2 Spaces)
              </button>
              <button type="button" onClick={() => handleFormat(4)} className={btn}>
                Beautify (4 Spaces)
              </button>
              <button type="button" onClick={() => handleFormat(0)} className={btn}>
                Minify (1 Line)
              </button>
              {inputFormat === "json" && (
                <button
                  type="button"
                  onClick={handleAutoFix}
                  className={`${btn} flex items-center gap-1.5`}
                  title="Removes comments and trailing commas, converts single quotes and quotes property names"
                >
                  <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Auto-fix
                </button>
              )}
              <label className="flex items-center gap-2 px-2 text-xs font-semibold text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sortKeys}
                  onChange={(e) => {
                    setSortKeys(e.target.checked);
                    rerun({ sortKeys: e.target.checked });
                  }}
                  className="accent-[#e40a2d] w-4 h-4"
                />
                Sort keys A–Z
              </label>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="py-2 px-3 rounded-xl bg-[#191919] border border-white/12 hover:border-slate-600 text-xs font-semibold text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="py-2 px-3 rounded-xl bg-[#191919] border border-white/12 hover:border-slate-600 text-xs font-semibold text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export .{outputText ? outputExt : inputFormat}</span>
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="py-2 px-3 rounded-xl bg-[#191919] border border-white/12 hover:border-rose-900 text-xs font-semibold text-rose-400 flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Clear input"
                aria-label="Clear input"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Status */}
          <div aria-live="polite" className="space-y-3">
            {busy && (
              <div className="p-4 rounded-xl border flex items-center gap-3 text-xs font-semibold bg-[#191919] border-white/12 text-slate-200" data-testid="json-busy">
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                Working on {size(input.length)}… the page stays usable meanwhile.
              </div>
            )}
            {fileMessage && (
              <div
                role={fileMessage.tone === "error" ? "alert" : undefined}
                className={`p-4 rounded-xl border flex items-start gap-3 text-xs ${fileMessage.tone === "error" ? "bg-rose-950/60 border-rose-800 text-rose-200" : "bg-[#191919] border-white/12 text-slate-200"}`}
                data-testid="json-file-message"
              >
                {fileMessage.tone === "error" ? <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" /> : <Upload className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />}
                <span>{fileMessage.text}</span>
              </div>
            )}
            {ok && result.kind === "ok" && (
              <div className="p-4 rounded-xl border flex flex-wrap items-center gap-3 text-xs font-semibold bg-emerald-950/60 border-emerald-800 text-emerald-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                <span>Valid {FORMAT_LABEL[result.input]}</span>
                <span className="ml-auto text-[11px] font-mono opacity-80">
                  {plural(ok.stats.lines, "line")} • {plural(ok.stats.bytes, "byte")} • {plural(ok.stats.keys, "key")} • depth {ok.stats.depth}
                </span>
              </div>
            )}
            {ok && ok.notes.length > 0 && (
              <div className="p-4 rounded-xl border flex items-start gap-3 text-xs bg-sky-950/50 border-sky-800 text-sky-200" data-testid="json-notes">
                <ArrowLeftRight className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{ok.notes.join(". ")}.</span>
              </div>
            )}
            {ok && ok.fixes.length > 0 && (
              <div className="p-4 rounded-xl border flex items-start gap-3 text-xs bg-sky-950/50 border-sky-800 text-sky-200">
                <Wand2 className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  <strong className="font-semibold">Auto-fix:</strong> {ok.fixes.join("; ")}.
                </span>
              </div>
            )}
            {ok && ok.stats.lossyCount > 0 && (
              <div className="p-4 rounded-xl border flex items-start gap-3 text-xs bg-amber-950/50 border-amber-800 text-amber-200" data-testid="lossy-notice">
                <Info className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {ok.stats.lossyCount === 1 ? "1 number" : `${ok.stats.lossyCount.toLocaleString()} numbers`} (<code className="font-mono">{ok.stats.lossyNumbers[0]}</code>
                  {ok.stats.lossyCount > 1 ? " and others" : ""}) {ok.stats.lossyCount === 1 ? "is" : "are"} too big or too precise for JavaScript. They&apos;re kept exactly as written here,
                  but <code className="font-mono">JSON.parse</code> in your own code would round {ok.stats.lossyCount === 1 ? "it" : "them"}.
                </span>
              </div>
            )}
            {ok && ok.stats.duplicateKeys > 0 && (
              <div className="p-4 rounded-xl border flex items-start gap-3 text-xs bg-amber-950/50 border-amber-800 text-amber-200">
                <Info className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{plural(ok.stats.duplicateKeys, "duplicate key")} kept as written. Most JSON readers keep only the last value of a repeated key.</span>
              </div>
            )}
            {error && errorLine && (
              <div role="alert" className="p-4 rounded-xl border text-xs bg-rose-950/60 border-rose-800 text-rose-200 space-y-3">
                <div className="flex items-start gap-3 font-semibold">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Line {error.line}, column {error.column}: {error.message}
                  </span>
                </div>
                <pre className="font-mono text-[11px] leading-relaxed bg-black/40 rounded-lg p-3 overflow-x-auto text-rose-100" aria-label={`Line ${error.line} with the problem marked`}>
                  {`${error.line} | ${errorLine.text}\n${" ".repeat(String(error.line).length)} | ${" ".repeat(Math.max(0, error.column - 1))}^`}
                </pre>
                <div className="flex flex-wrap items-center gap-2">
                  {error.hint && <span className="text-rose-300">{error.hint}</span>}
                  <button type="button" onClick={goToError} className="py-1.5 px-3 rounded-lg bg-rose-900/60 hover:bg-rose-800 text-white font-semibold cursor-pointer">
                    Go to error
                  </button>
                  {error.hint?.startsWith("Auto-fix") && inputFormat === "json" && (
                    <button type="button" onClick={handleAutoFix} className="py-1.5 px-3 rounded-lg bg-[#e40a2d] hover:bg-[#ff1e42] text-white font-semibold cursor-pointer flex items-center gap-1.5">
                      <Wand2 className="w-3.5 h-3.5" aria-hidden="true" /> Auto-fix
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Split Panes: Input vs Output */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Input Pane */}
            <div
              className="workshop-panel rounded-2xl border border-white/10 overflow-hidden flex flex-col relative"
              onDragOver={(e) => {
                if (!e.dataTransfer.types.includes("Files")) return;
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
              }}
              onDrop={(e) => {
                if (!e.dataTransfer.files.length) return;
                e.preventDefault();
                setDragging(false);
                void openFile(e.dataTransfer.files[0]);
              }}
            >
              <div className="px-4 py-2.5 bg-[#191919] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-[#a1a6a9]">
                <div role="group" aria-label="Input format" className="flex items-center gap-1">
                  <span className="font-bold uppercase tracking-wider mr-1">Input</span>
                  {(["json", "yaml", "csv"] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      aria-pressed={inputFormat === f}
                      onClick={() => chooseFormat(f)}
                      className={`py-1 px-2.5 rounded-lg font-bold text-[11px] cursor-pointer transition-colors ${inputFormat === f ? "bg-[#e40a2d] text-white" : "bg-[#222222] text-slate-200 hover:bg-slate-700"}`}
                    >
                      {FORMAT_LABEL[f]}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="py-1 px-2.5 rounded-lg bg-[#222222] hover:bg-slate-700 text-[11px] font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" /> Open file
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".json,.yaml,.yml,.csv,.tsv,.txt,.geojson,application/json,application/yaml,text/yaml,text/csv"
                  className="hidden"
                  aria-label="Open a JSON, YAML or CSV file"
                  data-testid="json-file-input"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (f) void openFile(f);
                  }}
                />
              </div>
              {inputFormat === "csv" && (
                <label className="px-4 py-2 border-b border-white/10 flex items-center gap-2 text-[11px] font-semibold text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={detectTypes}
                    onChange={(e) => {
                      setDetectTypes(e.target.checked);
                      rerun({ detectTypes: e.target.checked });
                    }}
                    className="accent-[#e40a2d] w-4 h-4"
                  />
                  Read numbers, true/false and JSON lists as values (dotted headers become nested objects)
                </label>
              )}
              <div className="relative bg-[#0d0d0d] flex-1">
                {highlight && !largeInput && (
                  <div
                    ref={backdropRef}
                    aria-hidden="true"
                    className="absolute inset-0 p-4 font-mono text-xs leading-relaxed whitespace-pre overflow-hidden text-transparent pointer-events-none"
                  >
                    {input.slice(0, errorLine.start)}
                    <mark className="bg-rose-900/70 text-transparent rounded-sm">{errorLine.text || " "}</mark>
                  </div>
                )}
                {largeInput ? (
                  <div className="h-[27rem] p-6 flex flex-col items-center justify-center text-center gap-3 text-sm text-slate-200" data-testid="json-large-input">
                    <FileJson className="w-8 h-8 text-[#e40a2d]" aria-hidden="true" />
                    <p className="font-semibold">
                      {fileName ?? "Your input"} ({size(input.length)}) is loaded.
                    </p>
                    <p className="text-xs text-[#a1a6a9] max-w-sm">
                      Editing is off for inputs over 1 MB so the page stays fast. Formatting, converting, the tree, the schema check, Copy and Export all work as usual.
                    </p>
                    <button type="button" onClick={() => setEditLarge(true)} className="py-1.5 px-3 rounded-lg bg-[#222222] hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer">
                      Edit anyway
                    </button>
                  </div>
                ) : (
                  <textarea
                    ref={inputRef}
                    value={input}
                    onChange={(e) => {
                      setInput(e.target.value);
                      setResult({ kind: "idle" });
                      setLenient(false);
                      setFileMessage(null);
                    }}
                    onScroll={(e) => {
                      if (backdropRef.current) {
                        backdropRef.current.scrollTop = e.currentTarget.scrollTop;
                        backdropRef.current.scrollLeft = e.currentTarget.scrollLeft;
                      }
                    }}
                    aria-label={`Input ${FORMAT_LABEL[inputFormat]}`}
                    aria-invalid={error ? true : undefined}
                    placeholder={`Paste ${FORMAT_LABEL[inputFormat]} here, or drop a file (up to 10 MB)...`}
                    wrap="off"
                    className="relative block w-full h-[27rem] p-4 bg-transparent text-slate-200 font-mono text-xs focus:outline-none resize-none leading-relaxed border-0 whitespace-pre"
                    spellCheck={false}
                  />
                )}
                {dragging && (
                  <div className="absolute inset-0 flex items-center justify-center bg-[#0d0d0d]/90 border-2 border-dashed border-[#e40a2d] rounded-b-2xl text-sm font-semibold text-white pointer-events-none">
                    Drop a JSON, YAML or CSV file (up to 10 MB)
                  </div>
                )}
              </div>
            </div>

            {/* Output Pane */}
            <div className="workshop-panel rounded-2xl border border-white/10 overflow-hidden flex flex-col">
              <div className="px-2 sm:px-4 py-2.5 bg-[#191919] border-b border-white/10 flex items-center gap-1 text-xs" role="tablist" aria-label="Output view">
                {VIEWS.map((v, i) => (
                  <button
                    key={v.id}
                    ref={(el) => {
                      tabRefs.current[i] = el;
                    }}
                    type="button"
                    role="tab"
                    id={`json-tab-${v.id}`}
                    aria-selected={view === v.id}
                    aria-controls="json-output-panel"
                    tabIndex={view === v.id ? 0 : -1}
                    onClick={() => chooseView(v.id)}
                    onKeyDown={(e) => onTabKey(e, i)}
                    className={`py-1 px-2.5 rounded-lg font-bold text-[11px] cursor-pointer transition-colors ${view === v.id ? "bg-[#e40a2d] text-white" : "text-slate-200 hover:bg-slate-700"}`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
              <div role="tabpanel" id="json-output-panel" aria-labelledby={`json-tab-${view}`} className="flex-1 flex flex-col bg-[#0d0d0d]">
                {view === "csv" && (
                  <label className="px-4 py-2 border-b border-white/10 flex items-center gap-2 text-[11px] font-semibold text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={excelSafe}
                      onChange={(e) => {
                        setExcelSafe(e.target.checked);
                        rerun({ excelSafe: e.target.checked });
                      }}
                      className="accent-[#e40a2d] w-4 h-4"
                    />
                    Protect against spreadsheet formulas (adds &apos; before cells starting with = + - @)
                  </label>
                )}
                {textView && preview.length < shownText.length && (
                  <p className="px-4 py-2 border-b border-white/10 text-[11px] text-amber-200" data-testid="json-output-truncated">
                    Showing the first {size(PREVIEW_LIMIT)} of {size(shownText.length)}. Copy and Export include all of it.
                  </p>
                )}
                {textView && (
                  <textarea
                    value={preview}
                    readOnly
                    aria-label={OUTPUT_LABEL[view as TextFormat]}
                    placeholder={error ? "Fix the error to see the result." : `${FORMAT_LABEL[view as TextFormat]} output will appear here...`}
                    wrap="off"
                    className="w-full flex-1 min-h-[27rem] p-4 bg-[#0d0d0d] text-emerald-300 font-mono text-xs focus:outline-none resize-none leading-relaxed border-0 whitespace-pre"
                    spellCheck={false}
                  />
                )}
                {view === "tree" &&
                  (result.kind === "ok" && result.view === "tree" && result.res.root && result.res.version !== undefined ? (
                    <JsonTree key={result.res.id} root={result.res.root} version={result.res.version} sortKeys={sortKeys} />
                  ) : (
                    <p className="h-[27rem] p-4 text-xs text-[#a1a6a9]">{error ? "Fix the error to see the tree." : "Your data will appear here as a tree you can open, search and copy paths from."}</p>
                  ))}
                {view === "schema" && <SchemaPanel check={checkSchema} />}
              </div>
            </div>
          </div>
          {(shownText || input.trim()) && (
            <OptionalEmailResult
              gate={gate}
              getPayload={() => {
                const payloadText = (shownText || input).slice(0, 12000);
                return {
                  summaryNote: `Here is your formatted ${view.toUpperCase()} output.`,
                  resultText: payloadText,
                  resultFingerprint: `json:${view}:${payloadText.length}:${payloadText.slice(0, 64)}`,
                };
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
