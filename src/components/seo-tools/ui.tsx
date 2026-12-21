"use client";

import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

/** Shared look for the SEO tools (robots.txt, sitemap, redirects…). */
export const panel = "workshop-panel rounded-2xl border border-white/10 p-5 sm:p-6";
export const input =
  "w-full min-h-12 rounded-xl bg-black/40 border border-white/15 px-4 text-white text-base placeholder:text-[#6b7073] focus:border-[#e40a2d] focus:outline-none";
export const smallInput =
  "w-full min-h-11 rounded-lg bg-black/40 border border-white/15 px-3 text-white text-sm placeholder:text-[#6b7073] focus:border-[#e40a2d] focus:outline-none";
export const primaryBtn =
  "inline-flex items-center justify-center gap-2 min-h-12 px-6 rounded-xl bg-[#e40a2d] hover:bg-[#c50826] text-white font-bold disabled:opacity-60";
export const ghostBtn =
  "inline-flex items-center justify-center gap-2 min-h-11 px-4 rounded-xl border border-white/15 text-sm font-semibold text-[#d2d5d7] hover:text-white hover:border-white/30 disabled:opacity-50";
export const segment = (on: boolean) =>
  `px-3 min-h-11 rounded-lg text-sm font-semibold border transition-colors whitespace-nowrap ${on ? "border-[#e40a2d] bg-[#e40a2d]/15 text-white" : "border-white/10 text-[#b4b8bb] hover:text-white hover:border-white/25"}`;
export const label = "block text-sm font-semibold text-white mb-2";
export const hint = "mt-2 text-xs text-[#878c8f]";
export const textarea =
  "w-full min-h-48 rounded-xl bg-black/40 border border-white/15 p-4 font-mono text-sm leading-relaxed text-white placeholder:text-[#6b7073] focus:border-[#e40a2d] focus:outline-none resize-y";

/** Page frame: background, breadcrumb and H1 from the keyword map, then the tool. */
export function ToolFrame({ breadcrumb, heading, children }: { breadcrumb: React.ReactNode; heading: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="relative py-12 sm:py-20 bg-[#0d0d0d] overflow-hidden">
      <div className="ambient-glow-mesh" />
      <div className="absolute inset-0 bg-grid-dark opacity-40 pointer-events-none" />
      <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        {breadcrumb}
        <div className="max-w-3xl mb-8">{heading}</div>
        {children}
      </div>
    </div>
  );
}

export function CopyButton({ text, label: text_ = "Copy", onCopy }: { text: string; label?: string; onCopy?: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={ghostBtn}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          onCopy?.();
          setTimeout(() => setCopied(false), 2000);
        } catch {
          setCopied(false);
        }
      }}
    >
      {copied ? <Check className="w-4 h-4" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
      <span aria-live="polite">{copied ? "Copied" : text_}</span>
    </button>
  );
}
