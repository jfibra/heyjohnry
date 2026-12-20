"use client";

import type { ToolChromeProps } from "../ToolChrome";
import React, { useState } from "react";
import Link from "next/link";
import {
  Target,
  Copy,
  Check,
  Link2,
  Info,
  AlertCircle,
} from "lucide-react";
import { buildUtmUrl, missingRequired, type UtmKey } from "@/lib/tools/utm";

const FIELD_NAMES: Record<UtmKey, string> = {
  source: "Campaign Source",
  medium: "Campaign Medium",
  campaign: "Campaign Name",
  term: "Campaign Term",
  content: "Campaign Content",
};

export default function UtmBuilderTool({ breadcrumb, heading }: ToolChromeProps) {
  const [baseUrl, setBaseUrl] = useState("https://heyjohnry.com");
  const [source, setSource] = useState("linkedin");
  const [medium, setMedium] = useState("social");
  const [campaign, setCampaign] = useState("q3_launch");
  const [term, setTerm] = useState("");
  const [content, setContent] = useState("hero_cta");
  const [copied, setCopied] = useState(false);

  const values = { source, medium, campaign, term, content };
  const result = buildUtmUrl(baseUrl, values);
  const missing = missingRequired(values);
  const ready = result.ok && missing.length === 0;
  const finalUrl = result.ok ? result.url : "";
  const urlError = baseUrl.trim() && !result.ok ? result.error : "";

  const handleCopy = () => {
    if (!ready) return;
    navigator.clipboard.writeText(finalUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const inputClass = (invalid: boolean) =>
    `w-full px-3 py-2 rounded-xl bg-[#191919] border text-sm text-white focus:border-[#e40a2d] focus:outline-none font-mono ${
      invalid ? "border-rose-700" : "border-white/12"
    }`;

  return (
    <div className="relative py-12 sm:py-20 bg-[#0d0d0d] min-h-screen overflow-hidden">
      <div className="ambient-glow-mesh" />
      <div className="ambient-orb-blue" />
      <div className="ambient-orb-purple" />
      <div className="absolute inset-0 bg-grid-dark opacity-40 pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {breadcrumb}

        {/* Header */}
        <div className="max-w-3xl mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-lime-950/60 border border-lime-800/80 text-lime-400 text-xs font-semibold mb-3">
            <Target className="w-3.5 h-3.5" />
            <span>Marketing Analytics URL Suite</span>
          </div>
          {heading}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Form */}
          <div className="lg:col-span-6 workshop-panel p-6 sm:p-8 rounded-2xl border border-white/10 space-y-4">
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

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="utm-source" className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                  Campaign Source (utm_source) <span className="text-rose-400" aria-hidden="true">*</span>
                </label>
                <input
                  type="text"
                  id="utm-source"
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  aria-required="true"
                  aria-invalid={missing.includes("source") ? true : undefined}
                  placeholder="google, newsletter, linkedin"
                  className={inputClass(missing.includes("source"))}
                />
              </div>

              <div>
                <label htmlFor="utm-medium" className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                  Campaign Medium (utm_medium) <span className="text-rose-400" aria-hidden="true">*</span>
                </label>
                <input
                  type="text"
                  id="utm-medium"
                  value={medium}
                  onChange={(e) => setMedium(e.target.value)}
                  aria-required="true"
                  aria-invalid={missing.includes("medium") ? true : undefined}
                  placeholder="cpc, email, social, banner"
                  className={inputClass(missing.includes("medium"))}
                />
              </div>
            </div>

            <div>
              <label htmlFor="utm-campaign" className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                Campaign Name (utm_campaign) <span className="text-rose-400" aria-hidden="true">*</span>
              </label>
              <input
                type="text"
                id="utm-campaign"
                value={campaign}
                onChange={(e) => setCampaign(e.target.value)}
                aria-required="true"
                aria-invalid={missing.includes("campaign") ? true : undefined}
                placeholder="summer_sale, launch_2025"
                className={inputClass(missing.includes("campaign"))}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="utm-term" className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                  Campaign Term (utm_term)
                </label>
                <input
                  type="text"
                  id="utm-term"
                  value={term}
                  onChange={(e) => setTerm(e.target.value)}
                  placeholder="keyword search"
                  className="w-full px-3 py-2 rounded-xl bg-[#191919] border border-white/12 text-sm text-white focus:border-[#e40a2d] focus:outline-none font-mono"
                />
              </div>

              <div>
                <label htmlFor="utm-content" className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                  Campaign Content (utm_content)
                </label>
                <input
                  type="text"
                  id="utm-content"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="sidebar_cta, video_ad"
                  className="w-full px-3 py-2 rounded-xl bg-[#191919] border border-white/12 text-sm text-white focus:border-[#e40a2d] focus:outline-none font-mono"
                />
              </div>
            </div>
          </div>

          {/* Result Box & Shortener Integration */}
          <div className="lg:col-span-6 workshop-panel p-6 sm:p-8 rounded-2xl border border-white/10 space-y-6">
            <div className="text-xs font-bold text-[#878c8f] uppercase tracking-wider">
              Generated Campaign Tracking URL
            </div>

            <div className="p-4 rounded-xl bg-[#0d0d0d] border border-white/12 space-y-3">
              <div className="text-xs text-lime-400 font-mono break-all leading-relaxed" data-testid="utm-result">
                {ready ? finalUrl : <span className="text-[#878c8f]">Your tagged link appears here.</span>}
              </div>
              <p id="utm-required-note" aria-live="polite" className="text-xs text-amber-300 empty:hidden">
                {result.ok && missing.length > 0
                  ? `Fill in ${missing.map((k) => FIELD_NAMES[k]).join(", ").replace(/, ([^,]*)$/, " and $1")} to copy or shorten the link.`
                  : ""}
              </p>
              <button
                type="button"
                onClick={handleCopy}
                disabled={!ready}
                aria-describedby="utm-required-note"
                className="w-full py-2.5 px-4 rounded-xl bg-[#e40a2d] hover:bg-[#ff1e42] disabled:bg-[#3a1a20] disabled:text-[#b4b8bb] disabled:cursor-not-allowed text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400" />
                    <span>Copied Tracking URL!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Copy Full Campaign URL</span>
                  </>
                )}
              </button>
            </div>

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

            {/* Shortener Shortcut */}
            <div className="p-4 rounded-xl bg-[#191919] border border-white/10 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-slate-200">Want a cleaner link?</div>
                <div className="text-[11px] text-[#878c8f]">Shorten this tracking link with a custom name</div>
              </div>
              {ready ? (
                <Link
                  href={`/tools/link-shortener`}
                  className="px-3 py-1.5 rounded-lg bg-[#222222] hover:bg-slate-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
                >
                  <Link2 className="w-3.5 h-3.5 text-[#e40a2d]" />
                  <span>Shorten</span>
                </Link>
              ) : (
                <button
                  type="button"
                  disabled
                  aria-describedby="utm-required-note"
                  className="px-3 py-1.5 rounded-lg bg-[#222222] text-[#b4b8bb] text-xs font-bold flex items-center gap-1.5 cursor-not-allowed"
                >
                  <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Shorten</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
