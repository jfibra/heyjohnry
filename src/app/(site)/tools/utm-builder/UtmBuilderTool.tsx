"use client";

import type { ToolChromeProps } from "../ToolChrome";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionGate } from "@/components/tools/ActionGate";
import type { ToolGateClientConfig } from "@/lib/gate/config";
import { Target, Copy, Check, Link2, Info, AlertCircle, QrCode, Download, Bookmark, History, X, RotateCcw } from "lucide-react";
import {
  UTM_KEYS,
  addToHistory,
  buildBulk,
  buildUtmUrl,
  bulkCsv,
  missingRequired,
  mixedCaseKeys,
  normalizeUtmValue,
  parseStored,
  savePreset,
  type UtmHistoryEntry,
  type UtmKey,
  type UtmPreset,
  type UtmValues,
} from "@/lib/tools/utm";
import { MEDIUM_SUGGESTIONS, SOURCE_SUGGESTIONS, predictChannel } from "@/lib/tools/ga4-channels";

const FIELD_NAMES: Record<UtmKey, string> = {
  source: "Campaign Source",
  medium: "Campaign Medium",
  campaign: "Campaign Name",
  term: "Campaign Term",
  content: "Campaign Content",
};

const FIELDS: { key: UtmKey; label: string; placeholder: string; required?: boolean; list?: string }[] = [
  { key: "source", label: "Campaign Source (utm_source)", placeholder: "google, newsletter, linkedin", required: true, list: "utm-source-suggestions" },
  { key: "medium", label: "Campaign Medium (utm_medium)", placeholder: "cpc, email, social, display", required: true, list: "utm-medium-suggestions" },
  { key: "campaign", label: "Campaign Name (utm_campaign)", placeholder: "summer_sale, launch_2026", required: true },
  { key: "term", label: "Campaign Term (utm_term)", placeholder: "paid keyword" },
  { key: "content", label: "Campaign Content (utm_content)", placeholder: "sidebar_cta, video_ad" },
];

const STORE = { presets: "hj_utm_presets", history: "hj_utm_history" } as const;

const EMPTY_VALUES: UtmValues = { source: "", medium: "", campaign: "", term: "", content: "" };
const DEFAULT_VALUES: UtmValues = { source: "linkedin", medium: "social", campaign: "q3_launch", term: "", content: "hero_cta" };

function store(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private mode or storage full: presets and history just won't persist.
  }
}

const joinNames = (keys: UtmKey[]) => keys.map((k) => FIELD_NAMES[k]).join(", ").replace(/, ([^,]*)$/, " and $1");

export default function UtmBuilderTool({ breadcrumb, heading, gate }: ToolChromeProps & { gate?: ToolGateClientConfig }) {
  const router = useRouter();
  const actionGate = useActionGate(gate);
  const [mode, setMode] = useState<"single" | "bulk">("single");
  const [baseUrl, setBaseUrl] = useState("https://heyjohnry.com");
  const [bulkText, setBulkText] = useState("");
  const [values, setValues] = useState<UtmValues>(DEFAULT_VALUES);
  const [normalize, setNormalize] = useState(true);
  const [copied, setCopied] = useState<string | null>(null);
  const [presets, setPresets] = useState<UtmPreset[]>([]);
  const [history, setHistory] = useState<UtmHistoryEntry[]>([]);
  const [presetName, setPresetName] = useState("");
  const [naming, setNaming] = useState(false);

  // Presets and history live in this browser only; read them after hydration.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setPresets(parseStored<UtmPreset>(localStorage.getItem(STORE.presets), "presets"));
      setHistory(parseStored<UtmHistoryEntry>(localStorage.getItem(STORE.history), "history"));
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const options = { normalize };
  const result = buildUtmUrl(baseUrl, values, options);
  const missing = missingRequired(values);
  const ready = result.ok && missing.length === 0;
  const finalUrl = result.ok ? result.url : "";
  const urlError = mode === "single" && baseUrl.trim() && !result.ok ? result.error : "";
  const sent = (k: UtmKey) => (normalize ? normalizeUtmValue(values[k]) : values[k].trim());
  const changedByNormalizing = normalize ? UTM_KEYS.filter((k) => values[k].trim() && sent(k) !== values[k].trim()) : [];
  const mixed = normalize ? [] : mixedCaseKeys(values);
  const channel = values.source.trim() && values.medium.trim() ? predictChannel({ source: sent("source"), medium: sent("medium"), campaign: sent("campaign") }) : null;

  const bulk = mode === "bulk" ? buildBulk(bulkText, values, options) : null;
  const bulkOk = bulk ? bulk.rows.filter((r) => r.result.ok) : [];
  const bulkReady = !!bulk && bulkOk.length > 0 && missing.length === 0;

  const setValue = (key: UtmKey, value: string) => setValues((v) => ({ ...v, [key]: value }));

  const remember = (url: string) => {
    const next = addToHistory(history, { url, values, at: new Date().toISOString() });
    setHistory(next);
    store(STORE.history, next);
  };

  const copyText = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied((c) => (c === id ? null : c)), 2000);
  };

  const handleCopy = () => {
    if (!ready) return;
    void actionGate.runGated(
      () => {
        copyText(finalUrl, "main");
        remember(finalUrl);
      },
      () => ({
        summaryNote: `Here is your UTM-tagged campaign URL${channel ? ` (GA4 channel: ${channel})` : ""}.`,
        resultText: finalUrl,
        resultFingerprint: `utm:${finalUrl}`,
      }),
      ["Copy your tagged campaign URL", "Email copy for your campaign notes"]
    );
  };

  const handleSavePreset = () => {
    const next = savePreset(presets, { name: presetName, values });
    setPresets(next);
    store(STORE.presets, next);
    setPresetName("");
    setNaming(false);
  };

  const deletePreset = (name: string) => {
    const next = presets.filter((p) => p.name !== name);
    setPresets(next);
    store(STORE.presets, next);
  };

  const clearHistory = () => {
    setHistory([]);
    store(STORE.history, []);
  };

  const downloadCsv = () => {
    if (!bulk || !bulkReady) return;
    const csvText = bulkCsv(bulk.rows, values, options);
    const filename = `utm-links-${sent("campaign") || "campaign"}.csv`.replace(/[^\w.-]+/g, "_");
    void actionGate.runGated(
      () => {
        const blob = new Blob([csvText], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
      },
      () => ({
        summaryNote: `Here are your ${bulkOk.length} bulk UTM-tagged campaign links.`,
        resultText: bulkOk.slice(0, 20).map((r) => (r.result.ok ? r.result.url : "")).join("\n"),
        attachments: [{ filename, contentType: "text/csv; charset=utf-8", text: csvText }],
        resultFingerprint: `utm-bulk:${bulkOk.length}:${sent("campaign")}`,
      }),
      ["Download bulk UTM CSV", "Email copy with CSV attached"]
    );
  };

  const inputClass = (invalid: boolean) =>
    `w-full px-3 py-2 rounded-xl bg-[#191919] border text-sm text-white focus:border-[#e40a2d] focus:outline-none font-mono ${
      invalid ? "border-rose-700" : "border-white/12"
    }`;
  const segment = (active: boolean) =>
    `flex-1 py-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
      active ? "bg-[#e40a2d] text-white border-[#e40a2d]" : "bg-[#191919] text-[#b4b8bb] border-white/10 hover:text-white"
    }`;
  const smallButton = "px-3 py-1.5 rounded-lg bg-[#222222] hover:bg-slate-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer";
  const disabledButton = "px-3 py-1.5 rounded-lg bg-[#222222] text-[#b4b8bb] text-xs font-bold flex items-center gap-1.5 cursor-not-allowed";

  return (
    <div className="relative py-12 sm:py-20 bg-[#0d0d0d] min-h-screen overflow-hidden">
      <div className="ambient-glow-mesh" />
      <div className="ambient-orb-blue" />
      <div className="ambient-orb-purple" />
      <div className="absolute inset-0 bg-grid-dark opacity-40 pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {actionGate.modal}
        {breadcrumb}

        {/* Header */}
        <div className="max-w-3xl mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-lime-950/60 border border-lime-800/80 text-lime-400 text-xs font-semibold mb-3">
            <Target className="w-3.5 h-3.5" />
            <span>Marketing Analytics URL Suite</span>
          </div>
          {heading}
        </div>

        <datalist id="utm-source-suggestions">
          {SOURCE_SUGGESTIONS.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
        <datalist id="utm-medium-suggestions">
          {MEDIUM_SUGGESTIONS.map((m) => (
            <option key={m.value} value={m.value} label={m.hint} />
          ))}
        </datalist>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Form */}
          <div className="lg:col-span-6 workshop-panel p-6 sm:p-8 rounded-2xl border border-white/10 space-y-4">
            <div role="group" aria-label="How many links" className="flex gap-2">
              <button type="button" aria-pressed={mode === "single"} onClick={() => setMode("single")} className={segment(mode === "single")}>
                One link
              </button>
              <button type="button" aria-pressed={mode === "bulk"} onClick={() => setMode("bulk")} className={segment(mode === "bulk")}>
                Many links (bulk)
              </button>
            </div>

            {mode === "single" ? (
              <div>
                <label htmlFor="utm-url" className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                  Target Website URL <span className="text-rose-400" aria-hidden="true">*</span>
                </label>
                <input
                  type="text"
                  id="utm-url"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  aria-required="true"
                  aria-invalid={urlError ? true : undefined}
                  aria-describedby={urlError ? "utm-url-error" : undefined}
                  placeholder="https://example.com/landing"
                  className={`w-full px-3 py-2.5 rounded-xl bg-[#191919] border text-sm text-white font-mono focus:border-[#e40a2d] focus:outline-none ${urlError ? "border-rose-700" : "border-white/12"}`}
                />
                {urlError && (
                  <p id="utm-url-error" className="mt-1.5 text-xs text-rose-300 flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> {urlError}
                  </p>
                )}
              </div>
            ) : (
              <div>
                <label htmlFor="utm-bulk" className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                  Links, one per line <span className="text-rose-400" aria-hidden="true">*</span>
                </label>
                <textarea
                  id="utm-bulk"
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  rows={6}
                  spellCheck={false}
                  aria-describedby="utm-bulk-help"
                  placeholder={"https://example.com/pricing\nhttps://example.com/blog/post, header_banner"}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#191919] border border-white/12 text-sm text-white font-mono focus:border-[#e40a2d] focus:outline-none"
                />
                <p id="utm-bulk-help" className="mt-1 text-xs text-[#878c8f]">
                  Up to 500 links. The values below apply to every link; add a comma and a value after a link to give it its own utm_content.
                </p>
              </div>
            )}

            {/* Presets */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                {presets.length > 0 && <span className="text-xs text-[#878c8f]">Presets:</span>}
                {presets.map((p) => (
                  <span key={p.name} className="inline-flex items-center rounded-lg border border-white/12 bg-[#191919] text-xs">
                    <button type="button" onClick={() => setValues(p.values)} className="px-2.5 py-1 text-slate-200 hover:text-white cursor-pointer" aria-label={`Use preset ${p.name}`}>
                      {p.name}
                    </button>
                    <button type="button" onClick={() => deletePreset(p.name)} className="px-1.5 py-1 text-[#878c8f] hover:text-rose-300 cursor-pointer" aria-label={`Delete preset ${p.name}`}>
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </span>
                ))}
                {!naming && (
                  <button type="button" onClick={() => setNaming(true)} className="text-xs text-[#ff4d6a] hover:text-white font-semibold flex items-center gap-1 cursor-pointer">
                    <Bookmark className="w-3.5 h-3.5" aria-hidden="true" /> Save these values as a preset
                  </button>
                )}
              </div>
              {naming && (
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSavePreset();
                  }}
                >
                  <label htmlFor="utm-preset-name" className="sr-only">
                    Preset name
                  </label>
                  <input
                    id="utm-preset-name"
                    autoFocus
                    value={presetName}
                    maxLength={40}
                    onChange={(e) => setPresetName(e.target.value)}
                    placeholder="Preset name, e.g. Monthly newsletter"
                    className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-[#191919] border border-white/12 text-xs text-white focus:border-[#e40a2d] focus:outline-none"
                  />
                  <button type="submit" disabled={!presetName.trim()} className={`${smallButton} disabled:opacity-50`}>
                    Save
                  </button>
                  <button type="button" onClick={() => setNaming(false)} className="px-2 text-xs text-[#b4b8bb] hover:text-white cursor-pointer">
                    Cancel
                  </button>
                </form>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              {FIELDS.map((f) => (
                <div key={f.key} className={f.key === "campaign" ? "col-span-2" : ""}>
                  <label htmlFor={`utm-${f.key}`} className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                    {f.label} {f.required && <span className="text-rose-400" aria-hidden="true">*</span>}
                  </label>
                  <input
                    type="text"
                    id={`utm-${f.key}`}
                    value={values[f.key]}
                    onChange={(e) => setValue(f.key, e.target.value)}
                    list={f.list}
                    autoComplete="off"
                    spellCheck={false}
                    aria-required={f.required ? true : undefined}
                    aria-invalid={f.required && missing.includes(f.key) ? true : undefined}
                    aria-describedby={f.key === "medium" ? "utm-channel" : undefined}
                    placeholder={f.placeholder}
                    className={inputClass(!!f.required && missing.includes(f.key))}
                  />
                </div>
              ))}
            </div>

            <p id="utm-channel" aria-live="polite" className={`text-xs ${channel === "Unassigned" ? "text-amber-300" : "text-[#b4b8bb]"}`}>
              {channel === null
                ? "Pick a source and medium to see which GA4 channel the visits will count under."
                : channel === "Unassigned"
                  ? `GA4 will likely file these visits under Unassigned. Use a medium it recognises, such as email, social, cpc, display, referral or affiliate.`
                  : (
                    <>
                      Likely GA4 channel: <strong className="text-white">{channel}</strong> (GA4&apos;s default channel rules)
                    </>
                  )}
            </p>

            <label className="flex items-start gap-2 text-xs text-[#b4b8bb] cursor-pointer">
              <input type="checkbox" checked={normalize} onChange={(e) => setNormalize(e.target.checked)} className="mt-0.5 rounded" />
              <span>Lowercase, and replace spaces with underscores (recommended: GA4 reports Facebook and facebook as two sources)</span>
            </label>
            {mixed.length > 0 && (
              <p className="text-xs text-amber-300 flex items-start gap-1.5" data-testid="utm-mixed-case">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                {joinNames(mixed)} {mixed.length === 1 ? "has" : "have"} capital letters. GA4 is case-sensitive, so &quot;{values[mixed[0]].trim()}&quot; and &quot;
                {values[mixed[0]].trim().toLowerCase()}&quot; would show as separate rows.
              </p>
            )}
          </div>

          {/* Results */}
          <div className="lg:col-span-6 workshop-panel p-6 sm:p-8 rounded-2xl border border-white/10 space-y-6">
            {mode === "single" ? (
              <>
                <div className="text-xs font-bold text-[#878c8f] uppercase tracking-wider">Generated Campaign Tracking URL</div>
                <div className="p-4 rounded-xl bg-[#0d0d0d] border border-white/12 space-y-3">
                  <div className="text-xs text-lime-400 font-mono break-all leading-relaxed" data-testid="utm-result">
                    {ready ? finalUrl : <span className="text-[#878c8f]">Your tagged link appears here.</span>}
                  </div>
                  <p id="utm-required-note" aria-live="polite" className="text-xs text-amber-300 empty:hidden">
                    {result.ok && missing.length > 0 ? `Fill in ${joinNames(missing)} to copy or shorten the link.` : ""}
                  </p>
                  <button
                    type="button"
                    onClick={handleCopy}
                    disabled={!ready}
                    aria-describedby="utm-required-note"
                    className="w-full py-2.5 px-4 rounded-xl bg-[#e40a2d] hover:bg-[#ff1e42] disabled:bg-[#3a1a20] disabled:text-[#b4b8bb] disabled:cursor-not-allowed text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    {copied === "main" ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                    <span>{copied === "main" ? "Copied Tracking URL!" : "Copy Full Campaign URL"}</span>
                  </button>
                </div>

                {ready && changedByNormalizing.length > 0 && (
                  <p className="text-xs text-[#b4b8bb]" data-testid="utm-normalized">
                    Cleaned up for GA4:{" "}
                    {changedByNormalizing.map((k, i) => (
                      <span key={k} className="font-mono">
                        {i > 0 && ", "}
                        {values[k].trim()} → {sent(k)}
                      </span>
                    ))}
                  </p>
                )}

                {result.ok && result.replaced.length > 0 && (
                  <div className="p-4 rounded-xl bg-sky-950/40 border border-sky-800 text-xs text-sky-200 flex items-start gap-2.5" role="status">
                    <Info className="w-4 h-4 shrink-0 mt-0.5 text-sky-300" aria-hidden="true" />
                    <div>
                      <p className="font-semibold mb-1">Your link already had UTM tags. They&apos;re replaced so each visit counts once:</p>
                      <ul className="space-y-0.5 font-mono">
                        {result.replaced.map((r, i) => (
                          <li key={`${r.name}-${i}`}>
                            {r.name}={r.oldValue || "(empty)"} → {r.newValue === null ? "removed" : r.newValue}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}

                {/* Shorten and QR */}
                <div className="p-4 rounded-xl bg-[#191919] border border-white/10 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-slate-200">Share it</div>
                    <div className="text-[11px] text-[#878c8f]">Shorten the tagged link, or put it in a QR code</div>
                  </div>
                  <div className="flex gap-2">
                    {ready ? (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            void actionGate.runGated(
                              () => {
                                remember(finalUrl);
                                router.push(`/tools/link-shortener?url=${encodeURIComponent(finalUrl)}`);
                              },
                              () => ({
                                summaryNote: "Here is your UTM-tagged campaign URL ready for shortening.",
                                resultText: finalUrl,
                                resultFingerprint: `utm:${finalUrl}`,
                              }),
                              ["Shorten your tagged campaign URL", "Email copy for your campaign notes"]
                            )
                          }
                          className={smallButton}
                        >
                          <Link2 className="w-3.5 h-3.5 text-[#e40a2d]" aria-hidden="true" />
                          <span>Shorten</span>
                        </button>
                        <Link href={`/tools/qr-code-generator?url=${encodeURIComponent(finalUrl)}`} onClick={() => remember(finalUrl)} className={smallButton}>
                          <QrCode className="w-3.5 h-3.5 text-[#e40a2d]" aria-hidden="true" />
                          <span>Make QR</span>
                        </Link>
                      </>
                    ) : (
                      <>
                        <button type="button" disabled aria-describedby="utm-required-note" className={disabledButton}>
                          <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Shorten</span>
                        </button>
                        <button type="button" disabled aria-describedby="utm-required-note" className={disabledButton}>
                          <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Make QR</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between gap-3">
                  <div className="text-xs font-bold text-[#878c8f] uppercase tracking-wider">Tagged links</div>
                  <span className="text-xs text-[#878c8f]">
                    {bulk && bulk.rows.length > 0 ? `${bulkOk.length} of ${bulk.rows.length} ready` : ""}
                  </span>
                </div>
                <p id="utm-bulk-note" aria-live="polite" className="text-xs text-amber-300 empty:hidden">
                  {missing.length > 0
                    ? `Fill in ${joinNames(missing)} to tag the links.`
                    : bulk && bulk.skipped > 0
                      ? `Only the first 500 links are tagged; ${bulk.skipped} more were left out.`
                      : ""}
                </p>
                {!bulk || bulk.rows.length === 0 ? (
                  <p className="text-xs text-[#878c8f]">Paste links on the left, one per line.</p>
                ) : (
                  <ol className="space-y-1.5 max-h-96 overflow-auto pr-1" data-testid="utm-bulk-results">
                    {bulk.rows.map((r) => (
                      <li key={r.line} className="p-2.5 rounded-lg bg-[#0d0d0d] border border-white/10 text-xs font-mono break-all">
                        <span className="text-[#878c8f] mr-2">{r.line}.</span>
                        {r.result.ok ? (
                          <span className={missing.length ? "text-[#878c8f]" : "text-lime-400"}>{r.result.url}</span>
                        ) : (
                          <span className="text-rose-300">
                            {r.input}: {r.result.error}
                          </span>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={!bulkReady}
                    aria-describedby="utm-bulk-note"
                    onClick={() => {
                      const joined = bulkOk.map((r) => (r.result.ok ? r.result.url : "")).join("\n");
                      void actionGate.runGated(
                        () => copyText(joined, "bulk"),
                        () => ({
                          summaryNote: `Here are your ${bulkOk.length} bulk UTM-tagged campaign links.`,
                          resultText: joined.slice(0, 4000),
                          resultFingerprint: `utm-bulk-copy:${bulkOk.length}:${sent("campaign")}`,
                        }),
                        ["Copy all tagged campaign URLs", "Email copy for your campaign notes"]
                      );
                    }}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-[#e40a2d] hover:bg-[#ff1e42] disabled:bg-[#3a1a20] disabled:text-[#b4b8bb] disabled:cursor-not-allowed text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {copied === "bulk" ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {copied === "bulk" ? "Copied" : "Copy all links"}
                  </button>
                  <button
                    type="button"
                    disabled={!bulkReady}
                    aria-describedby="utm-bulk-note"
                    onClick={downloadCsv}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-[#222222] hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    Download CSV
                  </button>
                </div>
              </>
            )}

            {/* History */}
            {history.length > 0 && (
              <div className="space-y-2" data-testid="utm-history">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold text-[#878c8f] uppercase tracking-wider flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5" aria-hidden="true" /> Recent links
                  </div>
                  <button type="button" onClick={clearHistory} className="text-xs text-[#b4b8bb] hover:text-white cursor-pointer">
                    Clear
                  </button>
                </div>
                <ul className="space-y-1.5 max-h-64 overflow-auto pr-1">
                  {history.map((h) => (
                    <li key={h.url} className="flex items-center gap-2 p-2 rounded-lg bg-[#0d0d0d] border border-white/10">
                      <span className="flex-1 min-w-0 text-[11px] font-mono text-[#b4b8bb] break-all">{h.url}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setMode("single");
                          setValues(h.values);
                          const untagged = buildUtmUrl(h.url, EMPTY_VALUES);
                          setBaseUrl(untagged.ok ? untagged.url : h.url);
                        }}
                        aria-label="Use this link's values again"
                        title="Use again"
                        className="p-1.5 rounded-md text-[#b4b8bb] hover:text-white hover:bg-white/10 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText(h.url, h.url)}
                        aria-label="Copy this link"
                        className="p-1.5 rounded-md text-[#b4b8bb] hover:text-white hover:bg-white/10 cursor-pointer"
                      >
                        {copied === h.url ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </li>
                  ))}
                </ul>
                <p className="text-[11px] text-[#878c8f]">Presets and recent links are saved in this browser only.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
