"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Target,
  Copy,
  Check,
  Link2,
} from "lucide-react";

export default function UtmBuilderPage() {
  const [baseUrl, setBaseUrl] = useState("https://heyjohnry.com");
  const [source, setSource] = useState("linkedin");
  const [medium, setMedium] = useState("social");
  const [campaign, setCampaign] = useState("q3_launch");
  const [term, setTerm] = useState("");
  const [content, setContent] = useState("hero_cta");
  const [copied, setCopied] = useState(false);

  const buildUrl = () => {
    if (!baseUrl.trim()) return "";
    try {
      const url = new URL(baseUrl.startsWith("http") ? baseUrl : `https://${baseUrl}`);
      if (source) url.searchParams.set("utm_source", source);
      if (medium) url.searchParams.set("utm_medium", medium);
      if (campaign) url.searchParams.set("utm_campaign", campaign);
      if (term) url.searchParams.set("utm_term", term);
      if (content) url.searchParams.set("utm_content", content);
      return url.toString();
    } catch {
      return baseUrl;
    }
  };

  const finalUrl = buildUrl();

  const handleCopy = () => {
    navigator.clipboard.writeText(finalUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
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
          <span className="text-slate-200">UTM Campaign Builder</span>
        </div>

        {/* Header */}
        <div className="max-w-3xl mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-lime-950/60 border border-lime-800/80 text-lime-400 text-xs font-semibold mb-3">
            <Target className="w-3.5 h-3.5" />
            <span>Marketing Analytics URL Suite</span>
          </div>
          <h1 className="font-heavy text-4xl sm:text-5xl font-extrabold tracking-tight text-white mb-3 leading-tight">
            Free <span className="text-gradient-neon">UTM Campaign Builder</span>
          </h1>
          <p className="text-base text-[#b4b8bb] leading-relaxed">
            Generate clean, error-free Google Analytics and marketing campaign tracking links with parameter presets.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Form */}
          <div className="lg:col-span-6 workshop-panel p-6 sm:p-8 rounded-2xl border border-white/10 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                Target Website URL <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="https://example.com/landing"
                className="w-full px-3 py-2.5 rounded-xl bg-[#191919] border border-white/12 text-sm text-white font-mono focus:border-[#e40a2d] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                  Campaign Source (utm_source) <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  placeholder="google, newsletter, linkedin"
                  className="w-full px-3 py-2 rounded-xl bg-[#191919] border border-white/12 text-sm text-white focus:border-[#e40a2d] focus:outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                  Campaign Medium (utm_medium) <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  value={medium}
                  onChange={(e) => setMedium(e.target.value)}
                  placeholder="cpc, email, social, banner"
                  className="w-full px-3 py-2 rounded-xl bg-[#191919] border border-white/12 text-sm text-white focus:border-[#e40a2d] focus:outline-none font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                Campaign Name (utm_campaign) <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                value={campaign}
                onChange={(e) => setCampaign(e.target.value)}
                placeholder="summer_sale, launch_2025"
                className="w-full px-3 py-2 rounded-xl bg-[#191919] border border-white/12 text-sm text-white focus:border-[#e40a2d] focus:outline-none font-mono"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                  Campaign Term (utm_term)
                </label>
                <input
                  type="text"
                  value={term}
                  onChange={(e) => setTerm(e.target.value)}
                  placeholder="keyword search"
                  className="w-full px-3 py-2 rounded-xl bg-[#191919] border border-white/12 text-sm text-white focus:border-[#e40a2d] focus:outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                  Campaign Content (utm_content)
                </label>
                <input
                  type="text"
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
              <div className="text-xs text-lime-400 font-mono break-all leading-relaxed">
                {finalUrl}
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="w-full py-2.5 px-4 rounded-xl bg-[#e40a2d] hover:bg-[#ff1e42] text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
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

            {/* Shortener Shortcut */}
            <div className="p-4 rounded-xl bg-[#191919] border border-white/10 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-slate-200">Want a cleaner link?</div>
                <div className="text-[11px] text-[#878c8f]">Shorten this tracking link with custom slug</div>
              </div>
              <Link
                href={`/tools/link-shortener`}
                className="px-3 py-1.5 rounded-lg bg-[#222222] hover:bg-slate-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
              >
                <Link2 className="w-3.5 h-3.5 text-[#e40a2d]" />
                <span>Shorten</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
