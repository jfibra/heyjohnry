"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  FileJson,
  Copy,
  Check,
  Download,
  Trash2,
  CheckCircle2,
  AlertCircle,
  FileCode,
} from "lucide-react";

export default function JsonFormatterPage() {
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
  const [isValid, setIsValid] = useState<boolean | null>(null);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [stats, setStats] = useState<{ size: number; lines: number; keys: number } | null>(null);
  const [copied, setCopied] = useState(false);

  // Format / Validate Action
  const handleFormat = (indent: number = 2) => {
    if (!inputJson.trim()) {
      setOutputJson("");
      setIsValid(null);
      setStats(null);
      return;
    }

    try {
      const parsed = JSON.parse(inputJson);
      const formatted = JSON.stringify(parsed, null, indent);
      setOutputJson(formatted);
      setIsValid(true);
      setErrorMessage("");

      // Calculate stats
      const lineCount = formatted.split("\n").length;
      const byteSize = new Blob([formatted]).size;
      const keyCount = typeof parsed === "object" && parsed !== null ? Object.keys(parsed).length : 0;
      setStats({ size: byteSize, lines: lineCount, keys: keyCount });
    } catch (err: unknown) {
      setIsValid(false);
      const msg = err instanceof Error ? err.message : "Invalid JSON syntax";
      setErrorMessage(msg);
      setOutputJson("");
    }
  };

  // Minify Action
  const handleMinify = () => {
    if (!inputJson.trim()) return;
    try {
      const parsed = JSON.parse(inputJson);
      const minified = JSON.stringify(parsed);
      setOutputJson(minified);
      setIsValid(true);
      setErrorMessage("");
      const byteSize = new Blob([minified]).size;
      setStats({ size: byteSize, lines: 1, keys: typeof parsed === "object" && parsed !== null ? Object.keys(parsed).length : 0 });
    } catch (err: unknown) {
      setIsValid(false);
      const msg = err instanceof Error ? err.message : "Invalid JSON syntax";
      setErrorMessage(msg);
    }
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
    setIsValid(null);
    setStats(null);
    setErrorMessage("");
  };

  return (
    <div className="relative py-12 sm:py-20 bg-[#0d0d0d] min-h-screen overflow-hidden">
      <div className="ambient-glow-mesh" />
      <div className="ambient-orb-blue" />
      <div className="ambient-orb-purple" />
      <div className="absolute inset-0 bg-grid-dark opacity-40 pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-[#878c8f] mb-6 font-mono">
          <Link href="/tools" className="hover:text-[#e40a2d] transition-colors">
            Tools
          </Link>
          <span>/</span>
          <span className="text-slate-200">JSON Formatter &amp; Validator</span>
        </div>

        {/* Page Header */}
        <div className="max-w-3xl mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#e40a2d]/15 border border-amber-800/80 text-amber-400 text-xs font-semibold mb-3">
            <FileJson className="w-3.5 h-3.5" />
            <span>Developer Code Inspector</span>
          </div>
          <h1 className="font-heavy text-4xl sm:text-5xl font-extrabold tracking-tight text-white mb-3 leading-tight">
            Free <span className="text-gradient-neon">JSON Formatter &amp; Validator</span>
          </h1>
          <p className="text-base text-[#b4b8bb] leading-relaxed">
            Beautify, minify, validate syntax, and inspect JSON payloads with real-time error detection.
          </p>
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

          {/* Status Alert Banner */}
          {isValid !== null && (
            <div
              className={`p-4 rounded-xl border flex items-center gap-3 text-xs font-semibold transition-all ${
                isValid
                  ? "bg-emerald-950/60 border-emerald-800 text-emerald-300"
                  : "bg-rose-950/60 border-rose-800 text-rose-300"
              }`}
            >
              {isValid ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Valid JSON Schema • Clean structure confirmed</span>
                  {stats && (
                    <span className="ml-auto text-[11px] font-mono opacity-80">
                      {stats.lines} lines • {stats.size} bytes
                    </span>
                  )}
                </>
              ) : (
                <>
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>Syntax Error: {errorMessage}</span>
                </>
              )}
            </div>
          )}

          {/* Split Panes: Input vs Output */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Input Pane */}
            <div className="workshop-panel rounded-2xl border border-white/10 overflow-hidden flex flex-col">
              <div className="px-4 py-3 bg-[#191919] border-b border-white/10 flex items-center justify-between text-xs text-[#878c8f]">
                <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
                  <FileCode className="w-3.5 h-3.5 text-[#e40a2d]" /> Input JSON
                </span>
                <span className="font-mono text-[11px] text-slate-500">Raw Paste</span>
              </div>
              <textarea
                value={inputJson}
                onChange={(e) => {
                  setInputJson(e.target.value);
                  setIsValid(null);
                }}
                placeholder="Paste your JSON payload here..."
                rows={18}
                className="w-full p-4 bg-[#0d0d0d] text-slate-200 font-mono text-xs focus:outline-none resize-none leading-relaxed border-0"
                spellCheck={false}
              />
            </div>

            {/* Output Pane */}
            <div className="workshop-panel rounded-2xl border border-white/10 overflow-hidden flex flex-col">
              <div className="px-4 py-3 bg-[#191919] border-b border-white/10 flex items-center justify-between text-xs text-[#878c8f]">
                <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Formatted Output
                </span>
                <span className="font-mono text-[11px] text-slate-500">Beautified Result</span>
              </div>
              <textarea
                value={outputJson || inputJson}
                readOnly
                placeholder="Formatted output will appear here..."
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
