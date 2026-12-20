"use client";

import type { ToolChromeProps } from "../ToolChrome";
import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  Sparkles,
  Download,
} from "lucide-react";
import { layoutCard } from "@/lib/tools/og-layout";

const SANS = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

export default function OgImageGeneratorTool({ breadcrumb, heading }: ToolChromeProps) {
  const [title, setTitle] = useState("Building Modern Web Apps with Next.js & Supabase");
  const [tagline, setTagline] = useState("A comprehensive architectural guide by Johnry Fibra");
  const [category, setCategory] = useState("Engineering");
  const [domain, setDomain] = useState("heyjohnry.com");
  // Name in the bottom-left corner of the card; yours, not this site's.
  const [brand, setBrand] = useState("HeyJohnry");
  const [theme, setTheme] = useState<"dark" | "neon" | "purple" | "cyan">("dark");

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const drawOgImage = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = 1200;
    canvas.height = 630;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Background Gradients
    const bgGrad = ctx.createLinearGradient(0, 0, 1200, 630);
    if (theme === "dark") {
      bgGrad.addColorStop(0, "#080c14");
      bgGrad.addColorStop(1, "#0f172a");
    } else if (theme === "neon") {
      bgGrad.addColorStop(0, "#090d16");
      bgGrad.addColorStop(0.5, "#1e1b4b");
      bgGrad.addColorStop(1, "#311042");
    } else if (theme === "purple") {
      bgGrad.addColorStop(0, "#0a071b");
      bgGrad.addColorStop(1, "#2e1065");
    } else {
      bgGrad.addColorStop(0, "#042f2e");
      bgGrad.addColorStop(1, "#080c14");
    }

    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1200, 630);

    // Decorative Mesh Grid Lines
    ctx.strokeStyle = "rgba(255, 255, 255, 0.04)";
    ctx.lineWidth = 1;
    for (let x = 0; x < 1200; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 630);
      ctx.stroke();
    }
    for (let y = 0; y < 630; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(1200, y);
      ctx.stroke();
    }

    // Glowing Accent Orbs
    const glow1 = ctx.createRadialGradient(200, 150, 0, 200, 150, 400);
    glow1.addColorStop(0, "rgba(59, 130, 246, 0.25)");
    glow1.addColorStop(1, "transparent");
    ctx.fillStyle = glow1;
    ctx.fillRect(0, 0, 1200, 630);

    const glow2 = ctx.createRadialGradient(1000, 500, 0, 1000, 500, 350);
    glow2.addColorStop(0, "rgba(236, 72, 153, 0.2)");
    glow2.addColorStop(1, "transparent");
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, 1200, 630);

    // Category Badge (sized to its text)
    const badgeText = category.trim().toUpperCase();
    if (badgeText) {
      ctx.font = `bold 16px ${SANS}`;
      const badgeWidth = Math.min(1040, ctx.measureText(badgeText).width + 48);
      ctx.fillStyle = "rgba(59, 130, 246, 0.2)";
      ctx.strokeStyle = "rgba(59, 130, 246, 0.6)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(80, 80, badgeWidth, 40, 20);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#60a5fa";
      ctx.textAlign = "center";
      ctx.fillText(badgeText, 80 + badgeWidth / 2, 106, badgeWidth - 24);
    }

    // Title and subtitle: the title shrinks, then is cut at 3 lines with "…";
    // the subtitle and the footer row always keep their space.
    const layout = layoutCard(title, tagline, { width: 1200, height: 630, padX: 80, top: 150, footer: 100 }, (text, size) => {
      ctx.font = `bold ${size}px ${SANS}`;
      return ctx.measureText(text).width;
    });
    ctx.textAlign = "left";
    ctx.fillStyle = "#ffffff";
    ctx.font = `bold ${layout.title.fontSize}px ${SANS}`;
    layout.title.lines.forEach((line, i) => ctx.fillText(line, 80, layout.title.baselines[i]));

    ctx.fillStyle = "#94a3b8";
    ctx.font = `${layout.subtitle.fontSize}px ${SANS}`;
    layout.subtitle.lines.forEach((line, i) => ctx.fillText(line, 80, layout.subtitle.baselines[i]));

    // Bottom Footer Row
    ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
    ctx.fillRect(80, 530, 1040, 1);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 22px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(brand, 80, 575);

    ctx.fillStyle = "#60a5fa";
    ctx.font = "18px monospace";
    ctx.textAlign = "right";
    ctx.fillText(domain, 1120, 575);
  }, [title, tagline, category, domain, brand, theme]);

  useEffect(() => {
    drawOgImage();
  }, [drawOgImage]);

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `og-image-${Date.now()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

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
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#e40a2d]/15 border border-[#e40a2d]/40 text-[#f52b47] text-xs font-semibold mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            <span>High-Res 1200x630 Social Banner Engine</span>
          </div>
          {heading}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Controls */}
          <div className="lg:col-span-5 workshop-panel p-6 sm:p-8 rounded-2xl border border-white/10 space-y-4">
            <div>
              <label htmlFor="og-title" className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                Headline Title
              </label>
              <textarea id="og-title"
                rows={2}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#191919] border border-white/12 text-sm text-white focus:border-[#e40a2d] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="og-subtitle" className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                Subtitle / Author Text
              </label>
              <input id="og-subtitle"
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#191919] border border-white/12 text-sm text-white focus:border-[#e40a2d] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="og-brand" className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                Brand Name (bottom left)
              </label>
              <input
                id="og-brand"
                type="text"
                value={brand}
                maxLength={40}
                onChange={(e) => setBrand(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#191919] border border-white/12 text-sm text-white focus:border-[#e40a2d] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="og-category" className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                  Category Badge
                </label>
                <input id="og-category"
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#191919] border border-white/12 text-sm text-white focus:border-[#e40a2d] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="og-domain" className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                  Website Domain
                </label>
                <input id="og-domain"
                  type="text"
                  value={domain}
                  onChange={(e) => setDomain(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#191919] border border-white/12 text-sm text-white font-mono focus:border-[#e40a2d] focus:outline-none"
                />
              </div>
            </div>

            {/* Themes */}
            <div className="pt-2">
              <div id="og-theme-label" className="block text-xs font-semibold text-[#b4b8bb] mb-2">
                Color Palette Theme
              </div>
              <div role="group" aria-labelledby="og-theme-label" className="grid grid-cols-4 gap-2">
                {(["dark", "neon", "purple", "cyan"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTheme(t)}
                    className={`py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer capitalize ${
                      theme === t
                        ? "bg-[#e40a2d] text-white border-[#e40a2d]"
                        : "bg-[#191919] text-[#878c8f] border-white/10"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleDownload}
              className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-lg shadow-purple-600/30 transition-all cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download 1200x630 PNG</span>
            </button>
          </div>

          {/* Canvas Viewport */}
          <div className="lg:col-span-7 workshop-panel p-6 sm:p-8 rounded-2xl border border-white/10 space-y-4">
            <div className="text-xs font-bold text-[#878c8f] uppercase tracking-wider">
              Live OpenGraph Preview (1200 &times; 630)
            </div>
            <div className="p-2 rounded-xl bg-[#0d0d0d] border border-white/10 overflow-hidden shadow-2xl">
              <canvas ref={canvasRef} className="w-full h-auto rounded-lg" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
