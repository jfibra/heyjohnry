"use client";

import type { ToolChromeProps } from "../ToolChrome";
import React, { useRef, useState } from "react";
import {
  FileJson,
  Copy,
  Check,
  Download,
  Trash2,
  CheckCircle2,
  AlertCircle,
  FileCode,
  Wand2,
  Info,
} from "lucide-react";
import { JsonSyntaxError, analyzeJson, lineAt, parseJson, printJson, type JsonStats } from "@/lib/tools/json/lossless";

/** Inputs up to this size get the error line highlighted behind the textarea. */
const HIGHLIGHT_LIMIT = 200_000;

type Status =
  | { kind: "idle" }
  | { kind: "ok"; stats: JsonStats & { bytes: number; lines: number }; fixes: string[] }
  | { kind: "error"; error: JsonSyntaxError };

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

export default function JsonFormatterTool({ breadcrumb, heading }: ToolChromeProps) {
  const [inputJson, setInputJson] = useState<string>(
    JSON.stringify(
      {
        studio: "HeyJohnry",
        developer: "Johnry Fibra",
        status: "available",
        rating: 5.0,
        services: ["Web Apps", "SaaS", "APIs", "Design Systems"],
        metrics: {
          uptime: "99.9%",
          lighthouseScore: 98,
        },
      },
      null,
      2
    )
  );

  const [outputJson, setOutputJson] = useState<string>("");
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [sortKeys, setSortKeys] = useState(false);
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);

  /** Parses the input (lenient for Auto-fix) and prints it; numbers are never changed. */
  const run = (indent: number, lenient = false) => {
    if (!inputJson.trim()) {
      setOutputJson("");
      setStatus({ kind: "idle" });
      return;
    }
    try {
      const { node, fixes } = parseJson(inputJson, { lenient });
      const text = printJson(node, { indent, sortKeys });
      setOutputJson(text);
      const stats = analyzeJson(node);
      setStatus({
        kind: "ok",
        stats: { ...stats, bytes: new TextEncoder().encode(text).length, lines: indent ? text.split("\n").length : 1 },
        fixes,
      });
    } catch (err) {
      setOutputJson("");
      if (err instanceof JsonSyntaxError) setStatus({ kind: "error", error: err });
      else throw err;
    }
  };

  const handleFormat = (indent: number = 2) => run(indent);
  const handleMinify = () => run(0);
  const handleAutoFix = () => run(2, true);

  /** Puts the caret at the error and scrolls the input to it. */
  const goToError = () => {
    if (status.kind !== "error" || !inputRef.current) return;
    const at = Math.min(status.error.offset, inputJson.length);
    inputRef.current.focus();
    inputRef.current.setSelectionRange(at, Math.min(at + 1, inputJson.length));
  };

  const handleCopy = () => {
    const textToCopy = outputJson || inputJson;
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const textToDownload = outputJson || inputJson;
    const blob = new Blob([textToDownload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `heyjohnry-data-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleClear = () => {
    setInputJson("");
    setOutputJson("");
    setStatus({ kind: "idle" });
  };

  const error = status.kind === "error" ? status.error : null;
  const errorLine = error ? lineAt(inputJson, error.line) : null;
  const highlight = error && errorLine && inputJson.length <= HIGHLIGHT_LIMIT;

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
              <button
                type="button"
                onClick={() => handleFormat(2)}
                className="py-2 px-4 rounded-xl bg-[#e40a2d] hover:bg-[#ff1e42] text-white text-xs font-bold transition-colors cursor-pointer shadow-sm"
              >
                Beautify (2 Spaces)
              </button>
              <button
                type="button"
                onClick={() => handleFormat(4)}
                className="py-2 px-4 rounded-xl bg-[#222222] hover:bg-slate-700 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                Beautify (4 Spaces)
              </button>
              <button
                type="button"
                onClick={handleMinify}
                className="py-2 px-4 rounded-xl bg-[#222222] hover:bg-slate-700 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                Minify (1 Line)
              </button>
              <button
                type="button"
                onClick={handleAutoFix}
                className="py-2 px-4 rounded-xl bg-[#222222] hover:bg-slate-700 text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5"
                title="Removes comments and trailing commas, converts single quotes and quotes property names"
              >
                <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
                Auto-fix
              </button>
              <label className="flex items-center gap-2 px-2 text-xs font-semibold text-slate-200 cursor-pointer">
                <input type="checkbox" checked={sortKeys} onChange={(e) => setSortKeys(e.target.checked)} className="accent-[#e40a2d] w-4 h-4" />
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
                <span>Export .json</span>
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="py-2 px-3 rounded-xl bg-[#191919] border border-white/12 hover:border-rose-900 text-xs font-semibold text-rose-400 flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Clear input"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Status */}
          <div aria-live="polite" className="space-y-3">
            {status.kind === "ok" && (
              <div className="p-4 rounded-xl border flex flex-wrap items-center gap-3 text-xs font-semibold bg-emerald-950/60 border-emerald-800 text-emerald-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                <span>Valid JSON</span>
                <span className="ml-auto text-[11px] font-mono opacity-80">
                  {plural(status.stats.lines, "line")} • {plural(status.stats.bytes, "byte")} • {plural(status.stats.keys, "key")} • depth {status.stats.depth}
                </span>
              </div>
            )}
            {status.kind === "ok" && status.fixes.length > 0 && (
              <div className="p-4 rounded-xl border flex items-start gap-3 text-xs bg-sky-950/50 border-sky-800 text-sky-200">
                <Wand2 className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  <strong className="font-semibold">Auto-fix:</strong> {status.fixes.join("; ")}.
                </span>
              </div>
            )}
            {status.kind === "ok" && status.stats.lossyCount > 0 && (
              <div className="p-4 rounded-xl border flex items-start gap-3 text-xs bg-amber-950/50 border-amber-800 text-amber-200" data-testid="lossy-notice">
                <Info className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {status.stats.lossyCount === 1 ? "1 number" : `${status.stats.lossyCount.toLocaleString()} numbers`} (
                  <code className="font-mono">{status.stats.lossyNumbers[0]}</code>
                  {status.stats.lossyCount > 1 ? " and others" : ""}) {status.stats.lossyCount === 1 ? "is" : "are"} too big or too precise for JavaScript.
                  They&apos;re kept exactly as written here, but <code className="font-mono">JSON.parse</code> in your own code would round{" "}
                  {status.stats.lossyCount === 1 ? "it" : "them"}.
                </span>
              </div>
            )}
            {status.kind === "ok" && status.stats.duplicateKeys > 0 && (
              <div className="p-4 rounded-xl border flex items-start gap-3 text-xs bg-amber-950/50 border-amber-800 text-amber-200">
                <Info className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {plural(status.stats.duplicateKeys, "duplicate key")} kept as written. Most JSON readers keep only the last value of a repeated key.
                </span>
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
                  {error.hint?.startsWith("Auto-fix") && (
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
            <div className="workshop-panel rounded-2xl border border-white/10 overflow-hidden flex flex-col">
              <div className="px-4 py-3 bg-[#191919] border-b border-white/10 flex items-center justify-between text-xs text-[#878c8f]">
                <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
                  <FileCode className="w-3.5 h-3.5 text-[#e40a2d]" /> Input JSON
                </span>
                <span className="font-mono text-[11px] text-[#878c8f]">Raw Paste</span>
              </div>
              <div className="relative bg-[#0d0d0d]">
                {highlight && (
                  <div
                    ref={backdropRef}
                    aria-hidden="true"
                    className="absolute inset-0 p-4 font-mono text-xs leading-relaxed whitespace-pre overflow-hidden text-transparent pointer-events-none"
                  >
                    {inputJson.slice(0, errorLine.start)}
                    <mark className="bg-rose-900/70 text-transparent rounded-sm">{errorLine.text || " "}</mark>
                  </div>
                )}
                <textarea
                  ref={inputRef}
                  value={inputJson}
                  onChange={(e) => {
                    setInputJson(e.target.value);
                    setStatus({ kind: "idle" });
                  }}
                  onScroll={(e) => {
                    if (backdropRef.current) {
                      backdropRef.current.scrollTop = e.currentTarget.scrollTop;
                      backdropRef.current.scrollLeft = e.currentTarget.scrollLeft;
                    }
                  }}
                  aria-label="Input JSON"
                  aria-invalid={error ? true : undefined}
                  placeholder="Paste your JSON payload here..."
                  rows={18}
                  wrap="off"
                  className="relative block w-full p-4 bg-transparent text-slate-200 font-mono text-xs focus:outline-none resize-none leading-relaxed border-0 whitespace-pre"
                  spellCheck={false}
                />
              </div>
            </div>

            {/* Output Pane */}
            <div className="workshop-panel rounded-2xl border border-white/10 overflow-hidden flex flex-col">
              <div className="px-4 py-3 bg-[#191919] border-b border-white/10 flex items-center justify-between text-xs text-[#878c8f]">
                <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Formatted Output
                </span>
                <span className="font-mono text-[11px] text-[#878c8f]">Beautified Result</span>
              </div>
              <textarea
                value={outputJson}
                readOnly
                aria-label="Formatted output"
                placeholder={error ? "Fix the error to see the formatted JSON." : "Formatted output will appear here..."}
                rows={18}
                className="w-full p-4 bg-[#0d0d0d] text-emerald-300 font-mono text-xs focus:outline-none resize-none leading-relaxed border-0 select-all"
                spellCheck={false}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
