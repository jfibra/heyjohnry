"use client";

import type { ToolChromeProps } from "../ToolChrome";
import React, { useState, useRef, useEffect, useMemo } from "react";
import {
  Maximize2,
  UploadCloud,
  Download,
  Lock,
  Unlock,
  X,
} from "lucide-react";
import {
  EXTENSION,
  KB,
  MB,
  composeImage,
  encodeImage,
  formatBytes,
  type OutputMime,
} from "@/lib/tools/encode-image";
import { clampRect, cropRect, drawPlan, rectCenter, sameRatio, type FitMode, type Rect } from "@/lib/tools/resize-geometry";

const MODES: { mode: FitMode; label: string; hint: string }[] = [
  { mode: "crop", label: "Crop", hint: "Fills the new size; drag the box to choose what to keep." },
  { mode: "fit", label: "Fit", hint: "Keeps the whole image and fills the sides with a color." },
  { mode: "stretch", label: "Stretch", hint: "Squashes the image to the new shape." },
];

const PRESETS: { label: string; w: number; h: number }[] = [
  { label: "OpenGraph / Web", w: 1200, h: 630 },
  { label: "Square Post", w: 1080, h: 1080 },
  { label: "Twitter Banner", w: 1500, h: 500 },
  { label: "HD 720p", w: 1280, h: 720 },
];

/** The source image with a crop box you drag (or move with the arrow keys). */
function CropEditor({
  src,
  srcW,
  srcH,
  rect,
  onMove,
}: {
  src: string;
  srcW: number;
  srcH: number;
  rect: Rect;
  onMove: (rect: Rect) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const drag = useRef<{ x: number; y: number; rect: Rect; scale: number } | null>(null);
  const pct = (v: number, of: number) => `${(v / of) * 100}%`;
  return (
    <div
      ref={containerRef}
      className="relative overflow-hidden rounded-lg select-none mx-auto"
      style={{ width: `min(100%, ${Math.round((420 * srcW) / srcH)}px)`, aspectRatio: `${srcW} / ${srcH}` }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- a local data URL being edited */}
      <img src={src} alt="" draggable={false} className="block w-full h-full" />
      <div
        tabIndex={0}
        role="group"
        aria-roledescription="crop area"
        aria-label="Crop area. Drag it, or use the arrow keys (Shift for bigger steps), to choose the part of the image to keep."
        data-testid="crop-box"
        className="absolute border-2 border-white cursor-move outline-none focus-visible:ring-4 focus-visible:ring-[#e40a2d]"
        style={{
          left: pct(rect.x, srcW),
          top: pct(rect.y, srcH),
          width: pct(rect.width, srcW),
          height: pct(rect.height, srcH),
          boxShadow: "0 0 0 9999px rgba(0, 0, 0, 0.55)",
          touchAction: "none",
        }}
        onPointerDown={(e) => {
          const box = containerRef.current?.getBoundingClientRect();
          if (!box) return;
          drag.current = { x: e.clientX, y: e.clientY, rect, scale: srcW / box.width };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          onMove({ ...d.rect, x: d.rect.x + (e.clientX - d.x) * d.scale, y: d.rect.y + (e.clientY - d.y) * d.scale });
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onKeyDown={(e) => {
          const step = (e.shiftKey ? 0.1 : 0.02) * Math.max(srcW, srcH);
          const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
          const m = moves[e.key];
          if (!m) return;
          e.preventDefault();
          onMove({ ...rect, x: rect.x + m[0], y: rect.y + m[1] });
        }}
      />
    </div>
  );
}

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
  // A preset sets an exact size, so the aspect lock is hidden while it's active.
  const [preset, setPreset] = useState<{ label: string; w: number; h: number } | null>(null);
  const [mode, setMode] = useState<FitMode>("crop");
  const [zoom, setZoom] = useState(1);
  const [center, setCenter] = useState({ x: 0.5, y: 0.5 });
  const [padColor, setPadColor] = useState("#ffffff");
  const [padTransparent, setPadTransparent] = useState(false);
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
        setPreset(null);
        setZoom(1);
        setCenter({ x: 0.5, y: 0.5 });
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  };

  const handleWidthChange = (w: number) => {
    setPreset(null);
    setTargetWidth(w);
    if (aspectRatioLocked && originalWidth > 0) {
      const ratio = originalHeight / originalWidth;
      setTargetHeight(Math.round(w * ratio));
    }
  };

  const handleHeightChange = (h: number) => {
    setPreset(null);
    setTargetHeight(h);
    if (aspectRatioLocked && originalHeight > 0) {
      const ratio = originalWidth / originalHeight;
      setTargetWidth(Math.round(h * ratio));
    }
  };

  const applyPreset = (p: { label: string; w: number; h: number }) => {
    setPreset(p);
    setTargetWidth(p.w);
    setTargetHeight(p.h);
  };

  const ratioChanged = originalWidth > 0 && !sameRatio(originalWidth, originalHeight, targetWidth, targetHeight);
  const crop = useMemo(
    () => (originalWidth > 0 && targetWidth > 0 && targetHeight > 0 ? cropRect(originalWidth, originalHeight, targetWidth, targetHeight, zoom, center) : undefined),
    [originalWidth, originalHeight, targetWidth, targetHeight, zoom, center],
  );
  const plan = useMemo(
    () => drawPlan(mode, originalWidth || 1, originalHeight || 1, targetWidth || 1, targetHeight || 1, crop),
    [mode, originalWidth, originalHeight, targetWidth, targetHeight, crop],
  );
  // Transparent padding needs a format with transparency; JPG gets the color.
  const padBackground = padTransparent && outputFormat !== "image/jpeg" ? null : padColor;
  const validSize = targetWidth >= 1 && targetHeight >= 1 && targetWidth <= 10000 && targetHeight <= 10000;

  // Preview: the result drawn at the target size.
  useEffect(() => {
    const img = imageRef.current;
    if (!imageSrc || !img || !canvasRef.current || !validSize) return;
    composeImage(img, plan, targetWidth, targetHeight, padBackground, canvasRef.current);
  }, [imageSrc, plan, targetWidth, targetHeight, padBackground, validSize]);

  const maxBytes = (() => {
    const n = Number(maxSize);
    return Number.isFinite(n) && n > 0 ? Math.round(n * (maxUnit === "MB" ? MB : KB)) : undefined;
  })();

  const handleDownload = async () => {
    const img = imageRef.current;
    if (!img) return;
    setSaving(true);
    try {
      const composed = composeImage(img, plan, targetWidth, targetHeight, padBackground);
      const out = await encodeImage(composed, {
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
                  <label htmlFor="resize-width" className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                    Width (px)
                  </label>
                  <input
                    id="resize-width"
                    type="number"
                    min="10"
                    max="10000"
                    value={targetWidth}
                    onChange={(e) => handleWidthChange(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-[#191919] border border-white/12 text-sm text-white font-mono focus:border-[#e40a2d] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="resize-height" className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                    Height (px)
                  </label>
                  <input
                    id="resize-height"
                    type="number"
                    min="10"
                    max="10000"
                    value={targetHeight}
                    onChange={(e) => handleHeightChange(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-[#191919] border border-white/12 text-sm text-white font-mono focus:border-[#e40a2d] focus:outline-none"
                  />
                </div>
              </div>

              {/* Aspect Ratio Toggle (hidden while a preset sets an exact size) */}
              {preset ? (
                <div className="w-full py-2 px-3 rounded-xl border border-[#e40a2d]/60 bg-[#e40a2d]/10 text-xs text-slate-200 flex items-center justify-between gap-2">
                  <span>
                    Preset: <strong>{preset.label}</strong> ({preset.w} &times; {preset.h})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setPreset(null);
                      setTargetWidth(originalWidth);
                      setTargetHeight(originalHeight);
                    }}
                    className="flex items-center gap-1 text-[#b4b8bb] hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" /> Clear preset
                  </button>
                </div>
              ) : (
              <button
                type="button"
                onClick={() => setAspectRatioLocked(!aspectRatioLocked)}
                aria-pressed={aspectRatioLocked}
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
              )}

              {/* Social Presets */}
              <div className="space-y-2 pt-2">
                <div className="block text-[11px] font-bold text-[#878c8f] uppercase tracking-wider">
                  Social &amp; Platform Presets
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      aria-pressed={preset?.label === p.label}
                      onClick={() => applyPreset(p)}
                      className={`p-2 rounded-lg border text-left text-xs transition-colors cursor-pointer ${
                        preset?.label === p.label ? "bg-[#e40a2d]/20 border-[#e40a2d]/60" : "bg-[#191919] hover:bg-[#222222] border-white/10"
                      }`}
                    >
                      <div className="font-bold text-slate-200">{p.label}</div>
                      <div className="text-[10px] text-[#878c8f] font-mono">
                        {p.w} &times; {p.h}
                      </div>
                    </button>
                  ))}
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
                disabled={saving || !validSize}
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
                <span className="font-bold uppercase tracking-wider">Preview</span>
                <span className="font-mono">{targetWidth} &times; {targetHeight}px</span>
              </div>

              {ratioChanged && (
                <div className="w-full space-y-3">
                  <div className="space-y-1.5">
                    <div id="fit-mode-label" className="text-xs font-semibold text-slate-200">
                      The new size has a different shape. How should the image fill it?
                    </div>
                    <div className="grid grid-cols-3 gap-2" role="group" aria-labelledby="fit-mode-label">
                      {MODES.map((m) => (
                        <button
                          key={m.mode}
                          type="button"
                          aria-pressed={mode === m.mode}
                          onClick={() => setMode(m.mode)}
                          className={`py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                            mode === m.mode ? "bg-[#e40a2d] border-[#e40a2d] text-white" : "bg-[#191919] border-white/12 text-[#b4b8bb] hover:text-white"
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                    <p className="text-xs text-[#878c8f]">{MODES.find((m) => m.mode === mode)?.hint}</p>
                  </div>

                  {mode === "crop" && crop && imageSrc && (
                    <div className="space-y-2">
                      <CropEditor
                        src={imageSrc}
                        srcW={originalWidth}
                        srcH={originalHeight}
                        rect={crop}
                        onMove={(r) => setCenter(rectCenter(clampRect(r, originalWidth, originalHeight), originalWidth, originalHeight))}
                      />
                      <label className="flex items-center gap-3 text-xs text-[#b4b8bb]">
                        <span className="shrink-0">Zoom</span>
                        <input
                          type="range"
                          min="1"
                          max="4"
                          step="0.05"
                          value={zoom}
                          onChange={(e) => setZoom(Number(e.target.value))}
                          className="w-full accent-[#e40a2d]"
                        />
                        <span className="font-mono w-10 text-right">{zoom.toFixed(1)}×</span>
                      </label>
                    </div>
                  )}

                  {mode === "fit" && (
                    <div className="flex flex-wrap items-center gap-4 text-xs text-[#b4b8bb]">
                      <label className="flex items-center gap-2">
                        <input
                          type="color"
                          value={padColor}
                          onChange={(e) => setPadColor(e.target.value)}
                          disabled={padTransparent && outputFormat !== "image/jpeg"}
                          className="w-8 h-8 rounded-lg bg-transparent border border-white/12 cursor-pointer disabled:opacity-40"
                        />
                        Padding color
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input type="checkbox" checked={padTransparent} onChange={(e) => setPadTransparent(e.target.checked)} className="accent-[#e40a2d] w-4 h-4" />
                        Transparent
                      </label>
                      {padTransparent && outputFormat === "image/jpeg" && (
                        <span className="text-amber-300">JPG can&apos;t be transparent: the color is used. Choose PNG or WebP.</span>
                      )}
                    </div>
                  )}
                </div>
              )}
              <div className="p-2 rounded-xl bg-[#0d0d0d] border border-white/10 max-w-full overflow-auto max-h-[500px]">
                <canvas
                  ref={canvasRef}
                  role="img"
                  aria-label={`Preview of the resized image, ${targetWidth} by ${targetHeight} pixels`}
                  className="max-w-full h-auto rounded-lg shadow-xl bg-[repeating-conic-gradient(#222_0_25%,#2a2a2a_0_50%)] bg-[length:16px_16px]"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
