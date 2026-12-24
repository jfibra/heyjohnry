"use client";

import type { ToolChromeProps } from "../ToolChrome";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useActionGate } from "@/components/tools/ActionGate";
import type { ToolGateClientConfig } from "@/lib/gate/config";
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
  BarChart3,
  RefreshCw,
} from "lucide-react";

/** Same rule as /api/shorten: a–z, 0–9, "-" and "_", 2 to 50 characters, case-insensitive. */
const SLUG_MAX = 50;
const SLUG_CHARS = /^[a-z0-9_-]*$/;
const normalizeSlug = (value: string) => value.toLowerCase().trim().replace(/[^a-z0-9-_]/g, "");

/** What the name field says about the current custom name (the server makes the final check). */
function slugHint(raw: string): { ok: boolean; text: string } | null {
  const slug = raw.trim().toLowerCase();
  if (!slug) return null;
  if (!SLUG_CHARS.test(slug)) return { ok: false, text: "Use only letters, numbers, - and _ (no spaces or other symbols)." };
  if (slug.length < 2) return { ok: false, text: "Use at least 2 characters." };
  if (slug.length > SLUG_MAX) return { ok: false, text: `Use at most ${SLUG_MAX} characters.` };
  return { ok: true, text: slug };
}

interface CreatedLink {
  slug: string;
  short_url: string;
  destination_url: string;
  created_at: string;
  stats_url: string | null;
  click_count: number;
}

interface ClickStats {
  slug: string;
  clicks: number;
  created_at: string;
}

async function fetchClicks(slug: string): Promise<ClickStats> {
  const res = await fetch(`/api/shorten?slug=${encodeURIComponent(slug)}`, { cache: "no-store" });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Could not look up this link.");
  return data as ClickStats;
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });

export default function LinkShortenerTool({ breadcrumb, heading, gate }: ToolChromeProps & { gate?: ToolGateClientConfig }) {
  const [destinationUrl, setDestinationUrl] = useState("");
  const [customSlug, setCustomSlug] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const actionGate = useActionGate(gate);
  const hint = slugHint(customSlug);
  // Off by default: the destination is saved exactly as entered unless ticked.
  const [addUtmSource, setAddUtmSource] = useState(false);

  // A link passed in the address (?url=…), e.g. from the UTM builder's
  // Shorten button, fills the destination field. Nothing is created until
  // the visitor presses the button.
  useEffect(() => {
    const shared = new URLSearchParams(window.location.search).get("url");
    if (!shared || !/^https?:\/\//i.test(shared) || shared.length > 2048) return;
    const frame = requestAnimationFrame(() => setDestinationUrl(shared));
    return () => cancelAnimationFrame(frame);
  }, []);

  // Click lookup ("How many clicks?")
  const [lookupSlug, setLookupSlug] = useState("");
  const [lookup, setLookup] = useState<ClickStats | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookingUp, setLookingUp] = useState(false);

  const runLookup = async (raw: string) => {
    // Accept a full short URL as well as the bare name.
    const slug = normalizeSlug(raw.trim().replace(/^.*\/s\//, "").replace(/[/?#].*$/, ""));
    setLookupError(null);
    setLookup(null);
    if (slug.length < 2) {
      setLookupError("Enter the name after /s/ in your short link.");
      return;
    }
    setLookingUp(true);
    try {
      setLookup(await fetchClicks(slug));
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : "Could not look up this link.");
    } finally {
      setLookingUp(false);
    }
  };

  const refreshResultClicks = async () => {
    if (!shortResult) return;
    try {
      const stats = await fetchClicks(shortResult.slug);
      setShortResult({ ...shortResult, click_count: stats.clicks });
    } catch {
      // Keep the last known count.
    }
  };

  // Result state
  const [shortResult, setShortResult] = useState<CreatedLink | null>(null);

  const performShorten = async () => {
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/shorten", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          url: destinationUrl.trim(),
          customSlug: customSlug.trim() || undefined,
          addUtmSource,
          source: "link",
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to create short link.");
      }

      const created: CreatedLink = { ...(data as Omit<CreatedLink, "click_count">), click_count: 0 };
      setShortResult(created);

      // Email the short link and its private stats link
      if (gate && gate.mode !== "off") {
        let domain: string | undefined;
        try {
          domain = new URL(created.destination_url).hostname;
        } catch {
          // ignore
        }
        void actionGate.sendViaCookie(() => ({
          checkedUrl: created.destination_url,
          checkedDomain: domain,
          summaryNote: "Here is your new short link and its private click-stats address. Keep the stats link safe — it lets you check clicks anytime.",
          resultText: [
            `Short link: ${created.short_url}`,
            `Destination: ${created.destination_url}`,
            created.stats_url ? `Private stats link: ${created.stats_url}` : null,
          ]
            .filter(Boolean)
            .join("\n"),
          resultFingerprint: `shortlink:${created.slug}`,
        }));
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An error occurred.";
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleShorten = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!destinationUrl.trim()) return;
    if (hint && !hint.ok) {
      setErrorMessage(hint.text);
      return;
    }

    if (actionGate.isRequired && !actionGate.unlocked) {
      await actionGate.runGated(
        () => performShorten(),
        () => ({
          checkedUrl: destinationUrl.trim(),
          sendEmail: false, // Actual email with the created short_url + stats_url is sent right after creation
        }),
        ["Your short link (heyjohnry.com/s/…)", "Private click-stats link emailed to you"]
      );
      return;
    }

    await performShorten();
  };

  const handleCopy = () => {
    if (!shortResult) return;
    navigator.clipboard.writeText(shortResult.short_url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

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
        <div className="max-w-3xl mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#e40a2d]/15 border border-[#e40a2d]/40 text-[#f52b47] text-xs font-semibold mb-3">
            <Link2 className="w-3.5 h-3.5" />
            <span>Safety-Checked Short Links</span>
          </div>
          {heading}
        </div>

        {/* Shortener Form & Result Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Main Form */}
          <div className="lg:col-span-7 workshop-panel p-6 sm:p-8 rounded-2xl border border-white/10 space-y-6 shadow-xl">
            <form onSubmit={handleShorten} className="space-y-5">
              {/* Destination URL */}
              <div>
                <label htmlFor="destination-url" className="block text-xs font-bold text-[#b4b8bb] uppercase tracking-wider mb-2">
                  Destination URL <span className="text-rose-400">*</span>
                </label>
                <div className="relative">
                  <input
                    id="destination-url"
                    type="text"
                    required
                    value={destinationUrl}
                    onChange={(e) => setDestinationUrl(e.target.value)}
                    placeholder="https://your-long-website-url.com/campaign?id=9872"
                    className="w-full px-4 py-3 rounded-xl bg-[#191919] border border-white/12 text-sm text-white placeholder-slate-500 focus:border-[#e40a2d] focus:ring-1 focus:ring-blue-500 focus:outline-none font-mono"
                  />
                </div>
              </div>

              {/* Custom name: the main reason to use this shortener */}
              <div className="p-4 rounded-xl bg-[#e40a2d]/[0.06] border border-[#e40a2d]/30">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <label htmlFor="custom-name" className="text-xs font-bold text-white uppercase tracking-wider">
                    Custom name <span className="text-[#878c8f] normal-case font-semibold">(optional)</span>
                  </label>
                  <span className="text-[11px] text-[#878c8f] font-mono">e.g. spring-sale</span>
                </div>
                <div className="flex items-stretch min-w-0">
                  <span className="px-3 py-3 rounded-l-xl bg-[#0d0d0d] border border-r-0 border-white/12 text-xs text-[#878c8f] font-mono select-none whitespace-nowrap">
                    heyjohnry.com/s/
                  </span>
                  <input
                    id="custom-name"
                    type="text"
                    value={customSlug}
                    maxLength={80}
                    onChange={(e) => setCustomSlug(e.target.value)}
                    placeholder="your-name"
                    aria-describedby="custom-name-help"
                    className="flex-1 min-w-0 px-3 py-3 rounded-r-xl bg-[#191919] border border-white/12 text-sm text-white placeholder-slate-500 focus:border-[#e40a2d] focus:outline-none font-mono"
                  />
                </div>
                <p
                  id="custom-name-help"
                  aria-live="polite"
                  className={`mt-2 text-[11px] leading-relaxed ${hint && !hint.ok ? "text-rose-300" : "text-[#878c8f]"}`}
                >
                  {hint?.ok ? (
                    <>
                      Your link: <span className="text-[#f52b47] font-mono break-all">heyjohnry.com/s/{hint.text}</span>
                    </>
                  ) : hint ? (
                    hint.text
                  ) : (
                    "Letters, numbers, - and _ (2–50 characters). Leave empty for a random 6-character name."
                  )}
                </p>
              </div>

              <label className="flex items-start gap-3 text-xs text-[#b4b8bb] cursor-pointer">
                <input
                  type="checkbox"
                  checked={addUtmSource}
                  onChange={(e) => setAddUtmSource(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#e40a2d]"
                />
                <span>
                  Add <code className="font-mono text-[#d5d8da]">utm_source=heyjohnry</code> to my link{" "}
                  <span className="text-[#878c8f]">(optional; a link that already has a utm_source keeps its own)</span>
                </span>
              </label>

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
                className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-[#e40a2d] to-[#c90827] hover:from-[#ff1e42] hover:to-[#e40a2d] text-white text-sm font-bold shadow-lg shadow-[#e40a2d]/30 hover:shadow-[0_0_25px_rgba(59,130,246,0.5)] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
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
            <div className="pt-6 border-t border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-[#878c8f]">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Zero Ads or Paywalls</span>
              </div>
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#e40a2d] shrink-0" />
                <span>Click count you can check</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#e40a2d] shrink-0" />
                <span>No expiry date set</span>
              </div>
            </div>
          </div>

          {/* Result & QR Preview Card */}
          <div className="lg:col-span-5 space-y-6">
            {shortResult ? (
              <div className="workshop-panel p-6 sm:p-8 rounded-2xl border border-[#e40a2d]/60 shadow-2xl space-y-6 animate-in fade-in">
                <div className="flex items-center justify-between pb-3 border-b border-white/10">
                  <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                    <Check className="w-4 h-4" /> Short Link Ready!
                  </span>
                  <span className="text-[11px] font-mono text-[#878c8f]">
                    Slug: {shortResult.slug}
                  </span>
                </div>

                {/* Short URL Box */}
                <div>
                  <label className="block text-[11px] text-[#878c8f] uppercase tracking-wider mb-1.5 font-bold">
                    Your Shortened URL
                  </label>
                  <div className="p-3.5 rounded-xl bg-[#191919] border border-white/12 flex items-center justify-between gap-3">
                    <span className="text-sm font-bold text-[#f52b47] font-mono truncate">
                      {shortResult.short_url}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="px-3 py-1.5 rounded-lg bg-[#e40a2d] hover:bg-[#ff1e42] text-white text-xs font-bold flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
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
                  <label className="block text-[11px] text-[#878c8f] uppercase tracking-wider mb-1 font-bold">
                    Points To
                  </label>
                  <div className="text-xs text-[#b4b8bb] font-mono truncate bg-[#0d0d0d] p-2.5 rounded-lg border border-white/10">
                    {shortResult.destination_url}
                  </div>
                </div>

                {/* Click counter */}
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="text-[#878c8f]">
                    Clicks so far: <span className="font-mono font-bold text-white">{shortResult.click_count}</span>
                  </span>
                  <button
                    type="button"
                    onClick={refreshResultClicks}
                    className="inline-flex items-center gap-1 text-[#b4b8bb] hover:text-white cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Refresh</span>
                  </button>
                </div>

                {/* Private stats link, shown once */}
                {shortResult.stats_url && (
                  <div className="p-3 rounded-xl bg-[#0d0d0d] border border-white/10 space-y-1.5">
                    <p className="text-[11px] text-[#878c8f] uppercase tracking-wider font-bold">Your private stats page</p>
                    <a
                      href={shortResult.stats_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block text-xs font-mono text-[#f52b47] hover:text-white break-all"
                    >
                      {shortResult.stats_url}
                    </a>
                    <p className="text-[11px] text-[#b4b8bb]">Save this address now: it is shown only once and can&apos;t be recovered.</p>
                  </div>
                )}

                {/* Test Action */}
                <div className="pt-2 flex items-center gap-3">
                  <a
                    href={shortResult.short_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-2 px-4 rounded-xl bg-[#222222] hover:bg-slate-700 text-white text-xs font-semibold flex items-center justify-center gap-2 border border-white/12 transition-colors"
                  >
                    <span>Test Redirection</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <Link
                    href={`/tools/qr-code-generator?url=${encodeURIComponent(`${shortResult.short_url}?src=qr`)}`}
                    className="py-2 px-3 rounded-xl bg-[#191919] hover:bg-[#222222] text-[#b4b8bb] text-xs font-semibold flex items-center gap-1.5 border border-white/10 transition-colors"
                  >
                    <QrCode className="w-3.5 h-3.5 text-[#e40a2d]" />
                    <span>Make QR</span>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="workshop-panel p-8 rounded-2xl border border-white/10 flex flex-col items-center justify-center text-center text-[#878c8f] space-y-3 min-h-[260px]">
                <div className="w-12 h-12 rounded-2xl bg-[#191919] border border-white/10 flex items-center justify-center text-[#878c8f]">
                  <Link2 className="w-6 h-6" />
                </div>
                <div className="font-bold text-sm text-[#b4b8bb]">
                  Ready to Shorten
                </div>
                <p className="text-xs text-[#878c8f] max-w-xs">
                  Paste any long website or campaign URL on the left to generate your custom short link.
                </p>
              </div>
            )}

            {/* Click lookup for any short link */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runLookup(lookupSlug);
              }}
              className="workshop-panel p-6 rounded-2xl border border-white/10 space-y-3"
            >
              <label htmlFor="lookup-slug" className="flex items-center gap-2 text-xs font-bold text-slate-200 uppercase tracking-wider">
                <BarChart3 className="w-4 h-4 text-[#e40a2d]" />
                <span>How many clicks?</span>
              </label>
              <div className="flex gap-2">
                <input
                  id="lookup-slug"
                  type="text"
                  value={lookupSlug}
                  onChange={(e) => setLookupSlug(e.target.value)}
                  placeholder="heyjohnry.com/s/your-name"
                  className="flex-1 min-w-0 px-3 py-2.5 rounded-xl bg-[#191919] border border-white/12 text-sm text-white placeholder-slate-500 focus:border-[#e40a2d] focus:outline-none font-mono"
                />
                <button
                  type="submit"
                  disabled={lookingUp}
                  className="px-4 py-2.5 rounded-xl bg-[#222222] hover:bg-[#2a2a2a] border border-white/12 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                >
                  {lookingUp ? "Checking…" : "Check"}
                </button>
              </div>
              <p className={`text-xs ${lookupError ? "text-rose-300" : "text-[#b4b8bb]"}`} aria-live="polite">
                {lookupError ??
                  (lookup
                    ? `/s/${lookup.slug} has ${lookup.clicks} click${lookup.clicks === 1 ? "" : "s"} since ${formatDate(lookup.created_at)}.`
                    : "Paste a short link or its name to see its total clicks.")}
              </p>
            </form>

            {/* Custom SaaS callout */}
            <div className="p-6 rounded-2xl bg-gradient-to-br from-indigo-950/80 via-slate-900 to-blue-950/80 border border-[#e40a2d]/40 text-left space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#f52b47] uppercase tracking-wider">
                <Sparkles className="w-3.5 h-3.5" /> Custom URL Infrastructure
              </div>
              <h2 className="text-base font-bold text-white">
                Need enterprise link tracking or custom domain routing?
              </h2>
              <p className="text-xs text-[#878c8f] leading-relaxed">
                I engineer custom URL shortener SaaS, QR inventory systems, and marketing attribution dashboards with Postgres &amp; edge functions.
              </p>
              <Link
                href="/contact"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#f52b47] hover:text-[#ff4d6a] pt-1"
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
