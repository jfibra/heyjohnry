"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Sparkles,
  Copy,
  Check,
} from "lucide-react";

export default function FaviconGeneratorPage() {
  const [emoji, setEmoji] = useState("⚡");
  const [bgColor, setBgColor] = useState("#3b82f6");
  const [shape, setShape] = useState<"rounded" | "square" | "circle">("rounded");
  const [copied, setCopied] = useState(false);

  const canvas16Ref = useRef<HTMLCanvasElement | null>(null);
  const canvas32Ref = useRef<HTMLCanvasElement | null>(null);
  const canvas180Ref = useRef<HTMLCanvasElement | null>(null);

  const renderFavicon = useCallback((
    canvas: HTMLCanvasElement | null,
    size: number
  ) => {
    if (!canvas) return;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, size, size);

    // Draw background shape
    ctx.fillStyle = bgColor;
    if (shape === "circle") {
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (shape === "rounded") {
      const radius = size * 0.22;
      ctx.beginPath();
      ctx.roundRect(0, 0, size, size, radius);
      ctx.fill();
    } else {
      ctx.fillRect(0, 0, size, size);
    }

    // Draw Emoji
    ctx.font = `${size * 0.58}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(emoji, size / 2, size / 2 + size * 0.04);
  }, [bgColor, shape, emoji]);

  useEffect(() => {
    renderFavicon(canvas16Ref.current, 16);
    renderFavicon(canvas32Ref.current, 32);
    renderFavicon(canvas180Ref.current, 180);
  }, [renderFavicon]);

  const downloadFavicon = (
    canvas: HTMLCanvasElement | null,
    size: number,
    filename: string
  ) => {
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = filename;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  const getHtmlCode = () => {
    return `<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">\n<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">\n<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">`;
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(getHtmlCode());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const emojiList = ["⚡", "🚀", "🔥", "💡", "💎", "💻", "🌐", "🛠️", "🦄", "🎯", "🤖", "⭐"];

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
          <span className="text-slate-200">Favicon Generator</span>
        </div>

        {/* Page Header */}
        <div className="max-w-3xl mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-yellow-950/60 border border-yellow-800/80 text-yellow-400 text-xs font-semibold mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Multi-Resolution Icon Suite</span>
          </div>
          <h1 className="font-heavy text-4xl sm:text-5xl font-extrabold tracking-tight text-white mb-3 leading-tight">
            Free <span className="text-gradient-neon">Favicon Generator</span>
          </h1>
          <p className="text-base text-[#b4b8bb] leading-relaxed">
            Create multi-size favicon packages (16x16, 32x32, 180x180 Apple Touch) with emoji and color customizer.
          </p>
        </div>

        {/* Generator Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Controls */}
          <div className="lg:col-span-6 workshop-panel p-6 sm:p-8 rounded-2xl border border-white/10 space-y-6">
            {/* Choose Emoji */}
            <div>
              <label className="block text-xs font-bold text-[#b4b8bb] uppercase tracking-wider mb-2">
                Choose Emoji Icon
              </label>
              <div className="flex flex-wrap gap-2">
                {emojiList.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setEmoji(em)}
                    className={`w-10 h-10 rounded-xl text-lg flex items-center justify-center border transition-all cursor-pointer ${
                      emoji === em
                        ? "bg-[#e40a2d] border-[#e40a2d] scale-110 shadow-md"
                        : "bg-[#191919] border-white/10 hover:border-white/12"
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Emoji Input */}
            <div>
              <label className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                Or Type Any Single Character / Emoji
              </label>
              <input
                type="text"
                maxLength={2}
                value={emoji}
                onChange={(e) => setEmoji(e.target.value)}
                className="w-20 px-3 py-2 text-center text-lg rounded-xl bg-[#191919] border border-white/12 text-white focus:border-[#e40a2d] focus:outline-none"
              />
            </div>

            {/* Background Color & Shape */}
            <div className="grid grid-cols-2 gap-4 pt-2">
              <div>
                <label className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                  Background Color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                    className="w-8 h-8 rounded-lg bg-transparent border-0 cursor-pointer"
                  />
                  <span className="text-xs text-[#b4b8bb] font-mono">{bgColor}</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                  Corner Radius
                </label>
                <div className="flex items-center gap-1.5">
                  {(["rounded", "circle", "square"] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setShape(s)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all cursor-pointer capitalize ${
                        shape === s
                          ? "bg-[#e40a2d] text-white border-[#e40a2d]"
                          : "bg-[#191919] text-[#878c8f] border-white/10"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Preview & Download Panel */}
          <div className="lg:col-span-6 workshop-panel p-6 sm:p-8 rounded-2xl border border-white/10 space-y-6">
            <div className="text-xs font-bold text-[#878c8f] uppercase tracking-wider">
              Generated Sizes &amp; Preview
            </div>

            {/* Previews Row */}
            <div className="grid grid-cols-3 gap-4 items-end text-center">
              <div className="p-4 rounded-xl bg-[#0d0d0d] border border-white/10 flex flex-col items-center gap-2">
                <canvas ref={canvas180Ref} className="w-16 h-16 shadow-lg rounded-lg" />
                <span className="text-[11px] font-mono text-[#878c8f]">180 &times; 180</span>
                <button
                  type="button"
                  onClick={() => downloadFavicon(canvas180Ref.current, 180, "apple-touch-icon.png")}
                  className="w-full py-1 rounded bg-[#222222] hover:bg-slate-700 text-slate-200 text-[10px] font-bold transition-colors cursor-pointer"
                >
                  Download
                </button>
              </div>

              <div className="p-4 rounded-xl bg-[#0d0d0d] border border-white/10 flex flex-col items-center gap-2">
                <canvas ref={canvas32Ref} className="w-8 h-8 shadow-lg" />
                <span className="text-[11px] font-mono text-[#878c8f]">32 &times; 32</span>
                <button
                  type="button"
                  onClick={() => downloadFavicon(canvas32Ref.current, 32, "favicon-32x32.png")}
                  className="w-full py-1 rounded bg-[#222222] hover:bg-slate-700 text-slate-200 text-[10px] font-bold transition-colors cursor-pointer"
                >
                  Download
                </button>
              </div>

              <div className="p-4 rounded-xl bg-[#0d0d0d] border border-white/10 flex flex-col items-center gap-2">
                <canvas ref={canvas16Ref} className="w-4 h-4 shadow-lg" />
                <span className="text-[11px] font-mono text-[#878c8f]">16 &times; 16</span>
                <button
                  type="button"
                  onClick={() => downloadFavicon(canvas16Ref.current, 16, "favicon-16x16.png")}
                  className="w-full py-1 rounded bg-[#222222] hover:bg-slate-700 text-slate-200 text-[10px] font-bold transition-colors cursor-pointer"
                >
                  Download
                </button>
              </div>
            </div>

            {/* HTML Snippet */}
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#878c8f] uppercase font-mono">HTML Header Embed</span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="text-[#e40a2d] hover:text-[#ff4d6a] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? "Copied" : "Copy Code"}</span>
                </button>
              </div>
              <pre className="p-3.5 rounded-xl bg-[#0d0d0d] border border-white/10 text-[11px] text-emerald-300 font-mono overflow-auto">
                {getHtmlCode()}
              </pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
