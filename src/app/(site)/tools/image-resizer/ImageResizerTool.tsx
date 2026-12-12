"use client";

import type { ToolChromeProps } from "../ToolChrome";
import React, { useState, useRef, useEffect } from "react";
import {
  Maximize2,
  UploadCloud,
  Download,
  Lock,
  Unlock,
} from "lucide-react";
import {
  EXTENSION,
  KB,
  MB,
  encodeImage,
  formatBytes,
  type OutputMime,
} from "@/lib/tools/encode-image";

const FORMATS: { label: string; mime: OutputMime }[] = [
  { label: "PNG", mime: "image/png" },
  { label: "JPG", mime: "image/jpeg" },
  { label: "WebP", mime: "image/webp" },
];

export default function ImageResizerTool({ breadcrumb, heading }: ToolChromeProps) {
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [originalWidth, setOriginalWidth] = useState<number>(0);
  const [originalHeight, setOriginalHeight] = useState<number>(0);
  const [targetWidth, setTargetWidth] = useState<number>(800);
  const [targetHeight, setTargetHeight] = useState<number>(600);
  const [aspectRatioLocked, setAspectRatioLocked] = useState<boolean>(true);
  const [fileName, setFileName] = useState<string>("resized-image");
  const [outputFormat, setOutputFormat] = useState<OutputMime>("image/png");
  // Optional maximum file size, e.g. "200" with unit "KB".
  const [maxSize, setMaxSize] = useState<string>("");
  const [maxUnit, setMaxUnit] = useState<"KB" | "MB">("KB");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name.replace(/\.[^/.]+$/, ""));
    const reader = new FileReader();
    reader.onload = (event) => {
      const src = event.target?.result as string;
      const img = new Image();
      img.onload = () => {
        imageRef.current = img;
        setSaved(null);
        setImageSrc(src);
        setOriginalWidth(img.width);
        setOriginalHeight(img.height);
        setTargetWidth(img.width);
        setTargetHeight(img.height);
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  };

  const handleWidthChange = (w: number) => {
    setTargetWidth(w);
    if (aspectRatioLocked && originalWidth > 0) {
      const ratio = originalHeight / originalWidth;
      setTargetHeight(Math.round(w * ratio));
    }
  };

  const handleHeightChange = (h: number) => {
    setTargetHeight(h);
    if (aspectRatioLocked && originalHeight > 0) {
      const ratio = originalWidth / originalHeight;
      setTargetWidth(Math.round(h * ratio));
    }
  };

  const applyPreset = (w: number, h: number) => {
    setAspectRatioLocked(false);
    setTargetWidth(w);
    setTargetHeight(h);
  };

  // Render on canvas
  useEffect(() => {
    if (!imageSrc || !canvasRef.current) return;
    const canvas = canvasRef.current;
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      ctx.clearRect(0, 0, targetWidth, targetHeight);
      ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
    };
    img.src = imageSrc;
  }, [imageSrc, targetWidth, targetHeight]);

  const maxBytes = (() => {
    const n = Number(maxSize);
    return Number.isFinite(n) && n > 0 ? Math.round(n * (maxUnit === "MB" ? MB : KB)) : undefined;
  })();

  const handleDownload = async () => {
    const img = imageRef.current;
    if (!img) return;
    setSaving(true);
    try {
      const out = await encodeImage(img, {
        width: targetWidth,
        height: targetHeight,
        mime: outputFormat,
        quality: 0.92,
        maxBytes,
      });
      const url = URL.createObjectURL(out.blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${fileName}-${out.width}x${out.height}.${EXTENSION[outputFormat]}`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      const notes = [
        `Saved ${out.width} × ${out.height} ${EXTENSION[outputFormat].toUpperCase()}, ${formatBytes(out.blob.size)}.`,
      ];
      if (maxBytes && out.downscaled && out.withinLimit) {
        notes.push(`The dimensions were reduced to fit ${maxSize} ${maxUnit}.`);
      }
      if (maxBytes && !out.withinLimit) {
        notes.push(`Couldn't reach ${maxSize} ${maxUnit}; this is the smallest version. Try JPG or WebP, or smaller dimensions.`);
      }
      setSaved(notes.join(" "));
    } catch (err) {
      setSaved(err instanceof Error ? err.message : "Could not save the image.");
    } finally {
      setSaving(false);
    }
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
        <div className="max-w-3xl mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#e40a2d]/15 border border-[#e40a2d]/40 text-[#f52b47] text-xs font-semibold mb-3">
            <Maximize2 className="w-3.5 h-3.5" />
            <span>High-Fidelity Canvas Scaling</span>
          </div>
          {heading}
        </div>

        {!imageSrc ? (
          <div
            onClick={() => fileInputRef.current?.click()}
            className="workshop-panel p-12 sm:p-20 rounded-2xl border-2 border-dashed border-white/12 hover:border-cyan-500 flex flex-col items-center justify-center text-center cursor-pointer group transition-all"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="hidden"
            />
            <div className="w-16 h-16 rounded-2xl bg-[#e40a2d]/15 border border-[#e40a2d]/40 flex items-center justify-center text-[#e40a2d] mb-4 group-hover:scale-110 transition-transform">
              <UploadCloud className="w-8 h-8" />
            </div>
            <h2 className="text-lg font-bold text-white mb-1">
              Select an image to resize
            </h2>
            <p className="text-xs text-[#878c8f] max-w-sm mb-4">
              PNG, JPEG, WebP, or SVG. Processed in-memory locally.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Dimensions Control */}
            <div className="lg:col-span-5 workshop-panel p-6 sm:p-8 rounded-2xl border border-white/10 space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-white/10">
                <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                  Target Dimensions
                </span>
                <span className="text-xs text-[#878c8f] font-mono">
                  Original: {originalWidth} &times; {originalHeight}px
                </span>
              </div>

              {/* Width & Height Inputs */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                    Width (px)
                  </label>
                  <input
                    type="number"
                    min="10"
                    max="10000"
                    value={targetWidth}
                    onChange={(e) => handleWidthChange(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-[#191919] border border-white/12 text-sm text-white font-mono focus:border-[#e40a2d] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                    Height (px)
                  </label>
                  <input
                    type="number"
                    min="10"
                    max="10000"
                    value={targetHeight}
                    onChange={(e) => handleHeightChange(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-[#191919] border border-white/12 text-sm text-white font-mono focus:border-[#e40a2d] focus:outline-none"
                  />
                </div>
              </div>

              {/* Aspect Ratio Toggle */}
              <button
                type="button"
                onClick={() => setAspectRatioLocked(!aspectRatioLocked)}
                className={`w-full py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  aspectRatioLocked
                    ? "bg-[#e40a2d]/20 text-[#ff4d6a] border-[#e40a2d]/60"
                    : "bg-[#191919] text-[#878c8f] border-white/10"
                }`}
              >
                {aspectRatioLocked ? (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    <span>Aspect Ratio Locked (Proportional)</span>
                  </>
                ) : (
                  <>
                    <Unlock className="w-3.5 h-3.5" />
                    <span>Aspect Ratio Unlocked (Freeform)</span>
                  </>
                )}
              </button>

              {/* Social Presets */}
              <div className="space-y-2 pt-2">
                <label className="block text-[11px] font-bold text-[#878c8f] uppercase tracking-wider">
                  Social &amp; Platform Presets
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => applyPreset(1200, 630)}
                    className="p-2 rounded-lg bg-[#191919] hover:bg-[#222222] border border-white/10 text-left text-xs transition-colors cursor-pointer"
                  >
                    <div className="font-bold text-slate-200">OpenGraph / Web</div>
                    <div className="text-[10px] text-[#878c8f] font-mono">1200 &times; 630</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset(1080, 1080)}
                    className="p-2 rounded-lg bg-[#191919] hover:bg-[#222222] border border-white/10 text-left text-xs transition-colors cursor-pointer"
                  >
                    <div className="font-bold text-slate-200">Square Post</div>
                    <div className="text-[10px] text-[#878c8f] font-mono">1080 &times; 1080</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset(1500, 500)}
                    className="p-2 rounded-lg bg-[#191919] hover:bg-[#222222] border border-white/10 text-left text-xs transition-colors cursor-pointer"
                  >
                    <div className="font-bold text-slate-200">Twitter Banner</div>
                    <div className="text-[10px] text-[#878c8f] font-mono">1500 &times; 500</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset(1280, 720)}
                    className="p-2 rounded-lg bg-[#191919] hover:bg-[#222222] border border-white/10 text-left text-xs transition-colors cursor-pointer"
                  >
                    <div className="font-bold text-slate-200">HD 720p</div>
                    <div className="text-[10px] text-[#878c8f] font-mono">1280 &times; 720</div>
                  </button>
                </div>
              </div>

              {/* Output format and optional size limit */}
              <div className="space-y-4 pt-2 border-t border-white/10">
                <div className="space-y-2 pt-4">
                  <div className="text-[11px] font-bold text-[#878c8f] uppercase tracking-wider" id="resize-format">
                    Save as
                  </div>
                  <div className="flex gap-2" role="group" aria-labelledby="resize-format">
                    {FORMATS.map((f) => (
                      <button
                        key={f.mime}
                        type="button"
                        aria-pressed={outputFormat === f.mime}
                        onClick={() => setOutputFormat(f.mime)}
                        className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                          outputFormat === f.mime
                            ? "bg-[#e40a2d] border-[#e40a2d] text-white"
                            : "bg-[#191919] border-white/12 text-[#b4b8bb] hover:text-white"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-2">
                  <label htmlFor="max-size" className="block text-[11px] font-bold text-[#878c8f] uppercase tracking-wider">
                    Maximum file size (optional)
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="max-size"
                      type="number"
                      inputMode="decimal"
                      min="1"
                      step="any"
                      placeholder="e.g. 200"
                      value={maxSize}
                      onChange={(e) => setMaxSize(e.target.value)}
                      className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#191919] border border-white/12 text-sm text-white font-mono focus:border-[#e40a2d] focus:outline-none"
                    />
                    <select
                      aria-label="Size unit"
                      value={maxUnit}
                      onChange={(e) => setMaxUnit(e.target.value as "KB" | "MB")}
                      className="px-3 py-2 rounded-xl bg-[#191919] border border-white/12 text-sm text-white focus:border-[#e40a2d] focus:outline-none"
                    >
                      <option value="KB">KB</option>
                      <option value="MB">MB</option>
                    </select>
                  </div>
                  <p className="text-[11px] text-[#878c8f]">
                    {outputFormat === "image/png" && maxBytes
                      ? "PNG has no quality setting, so the image is made smaller until it fits. Choose JPG or WebP to keep these dimensions."
                      : "With a limit, JPG and WebP are saved at the best quality that fits; dimensions shrink only if needed."}
                  </p>
                </div>
              </div>

              {/* Download */}
              <button
                type="button"
                disabled={saving}
                onClick={handleDownload}
                className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-lg shadow-cyan-600/30 transition-all cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{saving ? "Saving…" : "Download Resized Image"}</span>
              </button>
              {saved && (
                <p className="text-xs text-[#b4b8bb]" aria-live="polite">
                  {saved}
                </p>
              )}
            </div>

            {/* Canvas Viewport */}
            <div className="lg:col-span-7 workshop-panel p-6 sm:p-8 rounded-2xl border border-white/10 space-y-4 flex flex-col items-center">
              <div className="w-full flex items-center justify-between text-xs text-[#878c8f]">
                <span className="font-bold uppercase tracking-wider">Canvas Scaling Preview</span>
                <span className="font-mono">{targetWidth} &times; {targetHeight}px</span>
              </div>
              <div className="p-2 rounded-xl bg-[#0d0d0d] border border-white/10 max-w-full overflow-auto max-h-[500px]">
                <canvas ref={canvasRef} className="max-w-full h-auto rounded-lg shadow-xl" />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
