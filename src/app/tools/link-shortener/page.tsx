"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Link2,
  Copy,
  Check,
  ExternalLink,
  QrCode,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  TrendingUp,
  Clock,
  Loader2,
  AlertCircle,
} from "lucide-react";

export default function LinkShortenerPage() {
  const [destinationUrl, setDestinationUrl] = useState("");
  const [customSlug, setCustomSlug] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Result state
  const [shortResult, setShortResult] = useState<{
    slug: string;
    shortUrl: string;
    destination_url: string;
    click_count: number;
    created_at: string;
  } | null>(null);

  const handleShorten = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!destinationUrl.trim()) return;

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/shorten", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: destinationUrl.trim(),
          customSlug: customSlug.trim() || undefined,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to create short link.");
      }

      setShortResult(data.shortLink);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An error occurred.";
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = () => {
    if (!shortResult) return;
    navigator.clipboard.writeText(shortResult.shortUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="relative py-12 sm:py-20 bg-[#080c14] min-h-screen overflow-hidden">
      <div className="ambient-glow-mesh" />
      <div className="ambient-orb-blue" />
      <div className="ambient-orb-purple" />
      <div className="absolute inset-0 bg-grid-dark opacity-40 pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumbs */}
        <div className="flex items-center gap-2 text-xs text-slate-400 mb-6 font-mono">
          <Link href="/tools" className="hover:text-blue-400 transition-colors">
            Tools
          </Link>
          <span>/</span>
          <span className="text-slate-200">Link Shortener</span>
        </div>

        {/* Header */}
        <div className="max-w-3xl mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-950/60 border border-indigo-800/80 text-indigo-400 text-xs font-semibold mb-3">
            <Link2 className="w-3.5 h-3.5" />
            <span>Database-Backed High-Speed Redirection</span>
          </div>
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white mb-3 leading-tight">
            Free <span className="text-gradient-neon">Link Shortener</span>
          </h1>
          <p className="text-base text-slate-300 leading-relaxed">
            Create clean, memorable short links with custom vanity slugs, instant redirection, and zero spam redirects.
          </p>
        </div>

        {/* Shortener Form & Result Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Main Form */}
          <div className="lg:col-span-7 workshop-panel p-6 sm:p-8 rounded-2xl border border-slate-800 space-y-6 shadow-xl">
            <form onSubmit={handleShorten} className="space-y-5">
              {/* Destination URL */}
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                  Destination URL <span className="text-rose-400">*</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={destinationUrl}
                    onChange={(e) => setDestinationUrl(e.target.value)}
                    placeholder="https://your-long-website-url.com/campaign?id=9872"
                    className="w-full px-4 py-3 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none font-mono"
                  />
                </div>
              </div>

              {/* Optional Custom Slug */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                    Custom Vanity Slug (Optional)
                  </label>
                  <span className="text-[11px] text-slate-400 font-mono">
                    e.g. launch2025
                  </span>
                </div>
                <div className="flex items-center">
                  <span className="px-3.5 py-3 rounded-l-xl bg-slate-950 border border-r-0 border-slate-700 text-xs text-slate-400 font-mono select-none">
                    heyjohnry.com/s/
                  </span>
                  <input
                    type="text"
                    value={customSlug}
                    onChange={(e) => setCustomSlug(e.target.value)}
                    placeholder="my-custom-slug"
                    className="flex-1 px-4 py-3 rounded-r-xl bg-slate-900 border border-slate-700 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none font-mono"
                  />
                </div>
              </div>

              {/* Error Notification */}
              {errorMessage && (
                <div className="p-4 rounded-xl bg-rose-950/50 border border-rose-800/80 text-xs text-rose-300 flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isLoading || !destinationUrl.trim()}
                className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-sm font-bold shadow-lg shadow-blue-600/30 hover:shadow-[0_0_25px_rgba(59,130,246,0.5)] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Generating Short Link...</span>
                  </>
                ) : (
                  <>
                    <Link2 className="w-4 h-4" />
                    <span>Shorten URL</span>
                  </>
                )}
              </button>
            </form>

            {/* Feature Highlights */}
            <div className="pt-6 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-slate-400">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Zero Ads or Paywalls</span>
              </div>
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-blue-400 shrink-0" />
                <span>Live Click Analytics</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-purple-400 shrink-0" />
                <span>Permanent &amp; Edge Cached</span>
              </div>
            </div>
          </div>

          {/* Result & QR Preview Card */}
          <div className="lg:col-span-5 space-y-6">
            {shortResult ? (
              <div className="workshop-panel p-6 sm:p-8 rounded-2xl border border-blue-500/40 shadow-2xl space-y-6 animate-in fade-in">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                  <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                    <Check className="w-4 h-4" /> Short Link Ready!
                  </span>
                  <span className="text-[11px] font-mono text-slate-400">
                    Slug: {shortResult.slug}
                  </span>
                </div>

                {/* Short URL Box */}
                <div>
                  <label className="block text-[11px] text-slate-400 uppercase tracking-wider mb-1.5 font-bold">
                    Your Shortened URL
                  </label>
                  <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-between gap-3">
                    <span className="text-sm font-bold text-blue-400 font-mono truncate">
                      {shortResult.shortUrl}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Destination Preview */}
                <div>
                  <label className="block text-[11px] text-slate-400 uppercase tracking-wider mb-1 font-bold">
                    Points To
                  </label>
                  <div className="text-xs text-slate-300 font-mono truncate bg-slate-950 p-2.5 rounded-lg border border-slate-800">
                    {shortResult.destination_url}
                  </div>
                </div>

                {/* Test Action */}
                <div className="pt-2 flex items-center gap-3">
                  <a
                    href={shortResult.shortUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-2 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold flex items-center justify-center gap-2 border border-slate-700 transition-colors"
                  >
                    <span>Test Redirection</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <Link
                    href={`/tools/qr-code-generator?url=${encodeURIComponent(shortResult.shortUrl)}`}
                    className="py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-semibold flex items-center gap-1.5 border border-slate-800 transition-colors"
                  >
                    <QrCode className="w-3.5 h-3.5 text-blue-400" />
                    <span>Get QR</span>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="workshop-panel p-8 rounded-2xl border border-slate-800 flex flex-col items-center justify-center text-center text-slate-400 space-y-3 min-h-[260px]">
                <div className="w-12 h-12 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-500">
                  <Link2 className="w-6 h-6" />
                </div>
                <div className="font-bold text-sm text-slate-300">
                  Ready to Shorten
                </div>
                <p className="text-xs text-slate-500 max-w-xs">
                  Paste any long website or campaign URL on the left to generate your custom short link.
                </p>
              </div>
            )}

            {/* Custom SaaS callout */}
            <div className="p-6 rounded-2xl bg-gradient-to-br from-indigo-950/80 via-slate-900 to-blue-950/80 border border-indigo-800/60 text-left space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-indigo-400 uppercase tracking-wider">
                <Sparkles className="w-3.5 h-3.5" /> Custom URL Infrastructure
              </div>
              <h3 className="text-base font-bold text-white">
                Need enterprise link tracking or custom domain routing?
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                I engineer custom URL shortener SaaS, QR inventory systems, and marketing attribution dashboards with Postgres &amp; edge functions.
              </p>
              <Link
                href="/contact"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-400 hover:text-blue-300 pt-1"
              >
                <span>Discuss a Custom Platform</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
