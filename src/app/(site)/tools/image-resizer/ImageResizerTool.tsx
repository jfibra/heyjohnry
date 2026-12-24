"use client";

import type { ToolChromeProps } from "../ToolChrome";
import React, { useState, useRef, useEffect, useMemo } from "react";
import { Maximize2, UploadCloud, Download, Lock, Unlock, X, Archive, Plus } from "lucide-react";
import { EXTENSION, KB, MB, composeImage, encodeImage, formatBytes, type OutputMime } from "@/lib/tools/encode-image";
import { clampRect, cropRect, dimsFor, drawPlan, rectCenter, sameRatio, type FitMode, type Rect, type SizeRule } from "@/lib/tools/resize-geometry";
import { MAX_FILES, capFiles, uniqueNames } from "@/lib/tools/image/batch";
import { resizeInWorker } from "@/lib/tools/image/resize-client";
import { useActionGate } from "@/components/tools/ActionGate";
import type { ToolGateClientConfig } from "@/lib/gate/config";

const MODES: { mode: FitMode; label: string; hint: string }[] = [
  { mode: "crop", label: "Crop", hint: "Fills the new size; drag the box to choose what to keep." },
  { mode: "fit", label: "Fit", hint: "Keeps the whole image and fills the sides with a color." },
  { mode: "stretch", label: "Stretch", hint: "Squashes the image to the new shape." },
];

interface Preset {
  label: string;
  w: number;
  h: number;
}

/** Sizes the platforms recommend (they change from time to time). */
const PRESETS: Preset[] = [
  { label: "Instagram post", w: 1080, h: 1350 },
  { label: "Instagram square", w: 1080, h: 1080 },
  { label: "Instagram story", w: 1080, h: 1920 },
  { label: "Facebook cover", w: 1640, h: 624 },
  { label: "LinkedIn banner", w: 1584, h: 396 },
  { label: "YouTube thumbnail", w: 1280, h: 720 },
  { label: "X post", w: 1600, h: 900 },
  { label: "X header", w: 1500, h: 500 },
  { label: "Open Graph", w: 1200, h: 630 },
  { label: "Full HD", w: 1920, h: 1080 },
];

const PERCENTS = [25, 50, 75, 150, 200];

const MAX_SIDE = 10000;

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
      <img src={src} alt="Image crop preview" draggable={false} className="block w-full h-full" />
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

interface Item {
  id: string;
  file: File;
  /** File name without its extension. */
  base: string;
  /** Object URL of the file, for the preview and thumbnails. */
  src: string;
  img: HTMLImageElement;
  w: number;
  h: number;
  zoom: number;
  center: { x: number; y: number };
}

let nextId = 0;

function loadItem(file: File): Promise<Item> {
  const src = URL.createObjectURL(file);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      if (!w || !h) {
        URL.revokeObjectURL(src);
        reject(new Error(`${file.name} has no size we can read.`));
        return;
      }
      resolve({ id: `r-${++nextId}`, file, base: file.name.replace(/\.[^/.]+$/, "") || "image", src, img, w, h, zoom: 1, center: { x: 0.5, y: 0.5 } });
    };
    img.onerror = () => {
      URL.revokeObjectURL(src);
      reject(new Error(`${file.name} couldn't be opened as an image.`));
    };
    img.src = src;
  });
}

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export default function ImageResizerTool({ breadcrumb, heading, gate }: ToolChromeProps & { gate?: ToolGateClientConfig }) {
  const actionGate = useActionGate(gate);
  const [items, setItems] = useState<Item[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [rule, setRule] = useState<SizeRule>({ kind: "percent", percent: 100 });
  const [percentText, setPercentText] = useState("");
  const [aspectRatioLocked, setAspectRatioLocked] = useState<boolean>(true);
  // A preset sets an exact size, so the aspect lock is hidden while it's active.
  const [preset, setPreset] = useState<Preset | null>(null);
  const [mode, setMode] = useState<FitMode>("crop");
  const [padColor, setPadColor] = useState("#ffffff");
  const [padTransparent, setPadTransparent] = useState(false);
  const [outputFormat, setOutputFormat] = useState<OutputMime>("image/png");
  // Optional maximum file size, e.g. "200" with unit "KB".
  const [maxSize, setMaxSize] = useState<string>("");
  const [maxUnit, setMaxUnit] = useState<"KB" | "MB">("KB");
  const [saving, setSaving] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [addMessage, setAddMessage] = useState("");
  const [dragging, setDragging] = useState(false);
  const itemsRef = useRef<Item[]>([]);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);
  useEffect(() => () => itemsRef.current.forEach((i) => URL.revokeObjectURL(i.src)), []);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const active = items.find((i) => i.id === activeId) ?? items[0];
  const originalWidth = active?.w ?? 0;
  const originalHeight = active?.h ?? 0;
  const { width: targetWidth, height: targetHeight } = active ? dimsFor(rule, active.w, active.h) : { width: 0, height: 0 };

  const addFiles = async (list: FileList | File[] | null) => {
    const files = Array.from(list ?? []).filter((f) => f.type.startsWith("image/"));
    if (!files.length) return;
    const { accepted, skipped } = capFiles(files, itemsRef.current.length);
    const loaded = await Promise.allSettled(accepted.map(loadItem));
    const ok = loaded.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
    const failed = loaded.flatMap((r) => (r.status === "rejected" ? [r.reason instanceof Error ? r.reason.message : "An image couldn't be opened."] : []));
    const notes = [...failed];
    if (skipped) notes.push(`Up to ${MAX_FILES} images at a time: ${skipped} left out.`);
    setAddMessage(notes.join(" "));
    if (!ok.length) return;
    const merged = [...itemsRef.current, ...ok];
    itemsRef.current = merged;
    setItems(merged);
    setSaved(null);
    // The first image you add is the one shown; later ones join the batch.
    if (!activeId || !merged.some((i) => i.id === activeId)) setActiveId(ok[0].id);
  };

  const removeItem = (id: string) => {
    const item = itemsRef.current.find((i) => i.id === id);
    if (item) URL.revokeObjectURL(item.src);
    const rest = itemsRef.current.filter((i) => i.id !== id);
    itemsRef.current = rest;
    setItems(rest);
    setSaved(null);
    setAddMessage("");
    if (activeId === id) setActiveId(rest[0]?.id ?? null);
  };

  const clearAll = () => {
    itemsRef.current.forEach((i) => URL.revokeObjectURL(i.src));
    itemsRef.current = [];
    setItems([]);
    setActiveId(null);
    setSaved(null);
    setAddMessage("");
  };

  const updateActive = (patch: Partial<Pick<Item, "zoom" | "center">>) => {
    if (!active) return;
    setItems((prev) => prev.map((i) => (i.id === active.id ? { ...i, ...patch } : i)));
  };

  const handleWidthChange = (w: number) => {
    setPreset(null);
    setPercentText("");
    setRule(aspectRatioLocked ? { kind: "width", width: w } : { kind: "exact", width: w, height: targetHeight });
  };

  const handleHeightChange = (h: number) => {
    setPreset(null);
    setPercentText("");
    setRule(aspectRatioLocked ? { kind: "height", height: h } : { kind: "exact", width: targetWidth, height: h });
  };

  const applyPreset = (p: Preset) => {
    setPreset(p);
    setPercentText("");
    setRule({ kind: "exact", width: p.w, height: p.h });
  };

  const applyPercent = (text: string) => {
    setPercentText(text);
    const n = Number(text);
    if (text.trim() === "" || !Number.isFinite(n)) return;
    setPreset(null);
    setRule({ kind: "percent", percent: n });
  };

  const planFor = (item: Item, width: number, height: number) =>
    drawPlan(mode, item.w, item.h, width || 1, height || 1, cropRect(item.w, item.h, width || 1, height || 1, item.zoom, item.center));

  const crop = useMemo(
    () => (active && targetWidth > 0 && targetHeight > 0 ? cropRect(active.w, active.h, targetWidth, targetHeight, active.zoom, active.center) : undefined),
    [active, targetWidth, targetHeight],
  );
  const plan = useMemo(
    () => drawPlan(mode, originalWidth || 1, originalHeight || 1, targetWidth || 1, targetHeight || 1, crop),
    [mode, originalWidth, originalHeight, targetWidth, targetHeight, crop],
  );
  const ratioChanged = originalWidth > 0 && !sameRatio(originalWidth, originalHeight, targetWidth, targetHeight);
  const anyRatioChanged = items.some((i) => {
    const d = dimsFor(rule, i.w, i.h);
    return !sameRatio(i.w, i.h, d.width, d.height);
  });
  // Transparent padding needs a format with transparency; JPG gets the color.
  const padBackground = padTransparent && outputFormat !== "image/jpeg" ? null : padColor;
  const valid = (d: { width: number; height: number }) => d.width >= 1 && d.height >= 1 && d.width <= MAX_SIDE && d.height <= MAX_SIDE;
  const validSize = valid({ width: targetWidth, height: targetHeight });
  const tooBig = items.filter((i) => !valid(dimsFor(rule, i.w, i.h)));

  // Preview: the result drawn at the target size.
  useEffect(() => {
    if (!active || !canvasRef.current || !validSize) return;
    composeImage(active.img, plan, targetWidth, targetHeight, padBackground, canvasRef.current);
  }, [active, plan, targetWidth, targetHeight, padBackground, validSize]);

  const maxBytes = (() => {
    const n = Number(maxSize);
    return Number.isFinite(n) && n > 0 ? Math.round(n * (maxUnit === "MB" ? MB : KB)) : undefined;
  })();

  /** Resizes one image: raster images with pica in a worker, SVG on the page (drawn at the new size, so it stays sharp). */
  const render = async (item: Item) => {
    const { width, height } = dimsFor(rule, item.w, item.h);
    const itemPlan = item.id === active?.id ? plan : planFor(item, width, height);
    if (item.file.type === "image/svg+xml") {
      const composed = composeImage(item.img, itemPlan, width, height, padBackground);
      return encodeImage(composed, { width, height, mime: outputFormat, quality: 0.92, maxBytes });
    }
    const outcome = await resizeInWorker({ file: item.file, plan: itemPlan, width, height, background: padBackground, mime: outputFormat, quality: 0.92, maxBytes });
    if (!outcome.ok) throw new Error("error" in outcome ? outcome.error : "Could not resize this image.");
    return outcome.result;
  };

  const nameFor = (item: Item, w: number, h: number) => `${item.base}-${w}x${h}.${EXTENSION[outputFormat]}`;
  const limitLabel = `${maxSize} ${maxUnit}`;

  const handleDownload = async () => {
    if (!active) return;
    // Images are NEVER uploaded or emailed — confirmation email with tips & CTA only.
    await actionGate.runGated(
      async () => {
        setSaving("Saving…");
        try {
          const out = await render(active);
          saveBlob(out.blob, nameFor(active, out.width, out.height));
          const notes = [`Saved ${out.width} × ${out.height} ${EXTENSION[outputFormat].toUpperCase()}, ${formatBytes(out.blob.size)}.`];
          if (maxBytes && out.downscaled && out.withinLimit) notes.push(`The dimensions were reduced to fit ${limitLabel}.`);
          if (maxBytes && !out.withinLimit) notes.push(`Couldn't reach ${limitLabel}; this is the smallest version. Try JPG or WebP, or smaller dimensions.`);
          setSaved(notes.join(" "));
        } catch (err) {
          setSaved(err instanceof Error ? err.message : "Could not save the image.");
        } finally {
          setSaving(null);
        }
      },
      () => ({
        summaryNote:
          "Your resized image is ready and downloaded directly in your browser. As promised, your images were never uploaded to our servers or attached to this email. Tip: matching exact display dimensions prevents layout shifts (CLS) and speeds up mobile page loads.",
        resultFingerprint: `img-resize:1:${targetWidth}x${targetHeight}:${outputFormat}`,
      }),
      ["Download your resized image directly in browser", "Images are never uploaded or emailed"]
    );
  };

  const handleDownloadAll = async () => {
    const todo = items.filter((i) => valid(dimsFor(rule, i.w, i.h)));
    if (!todo.length) return;
    // Images are NEVER uploaded or emailed — confirmation email with tips & CTA only.
    await actionGate.runGated(
      async () => {
        let done = 0;
        setSaving(`Resizing 1 of ${todo.length}…`);
        try {
          const results = await Promise.all(
            todo.map(async (item) => {
              try {
                const out = await render(item);
                return { item, out };
              } catch (err) {
                return { item, error: err instanceof Error ? err.message : "Could not resize this image." };
              } finally {
                done++;
                setSaving(`Resizing ${Math.min(done + 1, todo.length)} of ${todo.length}…`);
              }
            }),
          );
          const good = results.flatMap((r) => ("out" in r && r.out ? [{ item: r.item, out: r.out }] : []));
          const { zipSync } = await import("fflate");
          const names = uniqueNames(good.map(({ item, out }) => nameFor(item, out.width, out.height)));
          const datas = await Promise.all(good.map(({ out }) => out.blob.arrayBuffer()));
          const entries: Record<string, Uint8Array> = {};
          names.forEach((name, i) => (entries[name] = new Uint8Array(datas[i])));
          // Images are already compressed: store them as they are.
          const zip = new Blob([zipSync(entries, { level: 0 }) as BlobPart], { type: "application/zip" });
          if (good.length) saveBlob(zip, "resized-images.zip");
          const notes = [good.length ? `Saved ${good.length} ${good.length === 1 ? "image" : "images"} in resized-images.zip (${formatBytes(zip.size)}).` : "No images could be resized."];
          const failed = results.length - good.length;
          if (failed) notes.push(`${failed} couldn't be resized.`);
          if (tooBig.length) notes.push(`Skipped ${tooBig.length} that would be over ${MAX_SIDE.toLocaleString("en-US")} pixels wide or high.`);
          const shrunk = good.filter(({ out }) => maxBytes && out.downscaled && out.withinLimit).length;
          if (shrunk) notes.push(`${shrunk} had their dimensions reduced to fit ${limitLabel}.`);
          const over = good.filter(({ out }) => maxBytes && !out.withinLimit).length;
          if (over) notes.push(`${over} couldn't reach ${limitLabel}; those are the smallest versions.`);
          setSaved(notes.join(" "));
        } finally {
          setSaving(null);
        }
      },
      () => ({
        summaryNote:
          `Your ${todo.length} resized images are ready in your browser. As promised, your images were never uploaded to our servers or attached to this email. Tip: export social and web assets as WebP for crisp visuals at a fraction of PNG size.`,
        resultFingerprint: `img-resize-zip:${todo.length}:${targetWidth}x${targetHeight}:${outputFormat}`,
      }),
      [`Download all ${todo.length} resized images (ZIP)`, "Images are never uploaded or emailed"]
    );
  };

  const dropProps = {
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(true);
    },
    onDragLeave: () => setDragging(false),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      void addFiles(e.dataTransfer.files);
    },
  };

  const fileInput = (
    <input
      ref={fileInputRef}
      type="file"
      accept="image/*"
      multiple
      onChange={(e) => {
        void addFiles(e.target.files);
        e.target.value = "";
      }}
      className="hidden"
    />
  );

  const batch = items.length > 1;
  const batchNote =
    rule.kind === "exact"
      ? `Every image is saved at ${rule.width} × ${rule.height}.`
      : rule.kind === "percent"
        ? `Every image is scaled to ${rule.percent}% of its own size.`
        : rule.kind === "width"
          ? `Every image is ${rule.width} px wide, with its height following its own shape.`
          : `Every image is ${rule.height} px high, with its width following its own shape.`;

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
            <Maximize2 className="w-3.5 h-3.5" />
            <span>High-Fidelity Canvas Scaling</span>
          </div>
          {heading}
        </div>

        {addMessage && (
          <p role="status" data-testid="resize-add-message" className="mb-4 text-xs text-amber-200">
            {addMessage}
          </p>
        )}

        {!active ? (
          <div
            role="button"
            tabIndex={0}
            aria-label="Select images to resize"
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            {...dropProps}
            className={`workshop-panel p-12 sm:p-20 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center text-center cursor-pointer group transition-all ${
              dragging ? "border-[#e40a2d]" : "border-white/12 hover:border-[#e40a2d]"
            }`}
          >
            {fileInput}
            <div className="w-16 h-16 rounded-2xl bg-[#e40a2d]/15 border border-[#e40a2d]/40 flex items-center justify-center text-[#e40a2d] mb-4 group-hover:scale-110 transition-transform">
              <UploadCloud className="w-8 h-8" />
            </div>
            <h2 className="text-lg font-bold text-white mb-1">Select images to resize</h2>
            <p className="text-xs text-[#878c8f] max-w-sm mb-4">
              PNG, JPEG, WebP, AVIF or SVG, up to {MAX_FILES} at a time. Processed in your browser; nothing is uploaded.
            </p>
          </div>
        ) : (
          <>
          <div className={`workshop-panel p-4 rounded-2xl border mb-6 ${dragging ? "border-[#e40a2d]" : "border-white/10"}`} {...dropProps}>
            {fileInput}
            <div className="w-full flex flex-wrap items-center gap-2" aria-label="Images" role="group">
              {items.map((item) => (
                <div key={item.id} className="relative">
                  <button
                    type="button"
                    onClick={() => setActiveId(item.id)}
                    aria-pressed={item.id === active.id}
                    aria-label={`Edit ${item.file.name}`}
                    title={item.file.name}
                    className={`block w-14 h-14 rounded-lg overflow-hidden border-2 cursor-pointer bg-[repeating-conic-gradient(#222_0_25%,#2a2a2a_0_50%)] bg-[length:12px_12px] ${
                      item.id === active.id ? "border-[#e40a2d]" : "border-white/10 hover:border-white/30"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- a local blob: URL of the visitor's file */}
                    <img src={item.src} alt={`${item.file.name} preview`} className="w-full h-full object-cover" draggable={false} />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    aria-label={`Remove ${item.file.name}`}
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#0d0d0d] border border-white/20 text-[#b4b8bb] hover:text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={items.length >= MAX_FILES}
                aria-label="Add more images"
                title="Add more images"
                className={`w-14 h-14 rounded-lg border-2 border-dashed flex items-center justify-center text-[#b4b8bb] hover:text-white cursor-pointer disabled:opacity-40 ${dragging ? "border-[#e40a2d]" : "border-white/15 hover:border-white/40"}`}
              >
                <Plus className="w-5 h-5" />
              </button>
              <button type="button" onClick={clearAll} className="ml-auto text-xs text-rose-400 hover:text-rose-300 cursor-pointer">
                Clear all
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Dimensions Control */}
            <div className="lg:col-span-5 workshop-panel p-6 sm:p-8 rounded-2xl border border-white/10 space-y-6">
              <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/10">
                <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">Target Dimensions</span>
                <span className="text-xs text-[#878c8f] font-mono text-right">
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
                    min="1"
                    max={MAX_SIDE}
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
                    min="1"
                    max={MAX_SIDE}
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
                      setRule({ kind: "percent", percent: 100 });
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
                    aspectRatioLocked ? "bg-[#e40a2d]/20 text-[#ff4d6a] border-[#e40a2d]/60" : "bg-[#191919] text-[#878c8f] border-white/10"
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

              {/* Percentage */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="resize-percent" className="text-[11px] font-bold text-[#878c8f] uppercase tracking-wider">
                    Scale by percentage
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      id="resize-percent"
                      type="number"
                      inputMode="decimal"
                      min="1"
                      max="1000"
                      step="any"
                      placeholder={rule.kind === "percent" ? String(rule.percent) : "e.g. 50"}
                      value={percentText}
                      onChange={(e) => applyPercent(e.target.value)}
                      className="w-24 px-2 py-1.5 rounded-lg bg-[#191919] border border-white/12 text-sm text-white font-mono focus:border-[#e40a2d] focus:outline-none"
                    />
                    <span className="text-xs text-[#878c8f]">%</span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Scale presets">
                  {PERCENTS.map((p) => {
                    const on = rule.kind === "percent" && rule.percent === p;
                    return (
                      <button
                        key={p}
                        type="button"
                        aria-pressed={on}
                        onClick={() => applyPercent(String(p))}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                          on ? "bg-[#e40a2d]/20 border-[#e40a2d]/60 text-white" : "bg-[#191919] hover:bg-[#222222] border-white/10 text-[#b4b8bb]"
                        }`}
                      >
                        {p}%
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Social Presets */}
              <div className="space-y-2 pt-2">
                <div className="block text-[11px] font-bold text-[#878c8f] uppercase tracking-wider">Social &amp; Platform Presets</div>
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
                          outputFormat === f.mime ? "bg-[#e40a2d] border-[#e40a2d] text-white" : "bg-[#191919] border-white/12 text-[#b4b8bb] hover:text-white"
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
              {batch && (
                <p className="text-xs text-[#b4b8bb]" data-testid="batch-note">
                  {batchNote}
                  {tooBig.length > 0 && <span className="text-amber-300"> {tooBig.length} would be over {MAX_SIDE.toLocaleString("en-US")} pixels and will be skipped.</span>}
                </p>
              )}
              {batch ? (
                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={!!saving || tooBig.length === items.length}
                    onClick={handleDownloadAll}
                    className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-lg shadow-cyan-600/30 transition-all cursor-pointer disabled:opacity-50"
                  >
                    <Archive className="w-4 h-4" />
                    <span>{saving ?? `Download all (${items.length}) as ZIP`}</span>
                  </button>
                  <button
                    type="button"
                    disabled={!!saving || !validSize}
                    onClick={handleDownload}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#191919] border border-white/12 hover:border-cyan-500/60 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download only {active.file.name}</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={!!saving || !validSize}
                  onClick={handleDownload}
                  className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-lg shadow-cyan-600/30 transition-all cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-4 h-4" />
                  <span>{saving ?? "Download Resized Image"}</span>
                </button>
              )}
              {!validSize && (
                <p className="text-xs text-amber-300">Choose a size from 1 to {MAX_SIDE.toLocaleString("en-US")} pixels on each side.</p>
              )}
              {saved && (
                <p className="text-xs text-[#b4b8bb]" aria-live="polite" data-testid="resize-saved">
                  {saved}
                </p>
              )}
            </div>

            {/* Canvas Viewport */}
            <div className="lg:col-span-7 workshop-panel p-6 sm:p-8 rounded-2xl border border-white/10 space-y-4 flex flex-col items-center">
              <div className="w-full flex items-center justify-between gap-3 text-xs text-[#878c8f]">
                <span className="font-bold uppercase tracking-wider">Preview</span>
                <span className="font-mono truncate">
                  {batch ? `${active.file.name} · ` : ""}
                  {targetWidth} &times; {targetHeight}px
                </span>
              </div>

              {(ratioChanged || anyRatioChanged) && (
                <div className="w-full space-y-3">
                  <div className="space-y-1.5">
                    <div id="fit-mode-label" className="text-xs font-semibold text-slate-200">
                      {ratioChanged ? "The new size has a different shape. How should the image fill it?" : "Some images have a different shape from the new size. How should they fill it?"}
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
                    <p className="text-xs text-[#878c8f]">
                      {MODES.find((m) => m.mode === mode)?.hint}
                      {batch && mode === "crop" ? " Each image keeps its own crop position." : ""}
                    </p>
                  </div>

                  {mode === "crop" && crop && ratioChanged && (
                    <div className="space-y-2">
                      <CropEditor
                        key={active.id}
                        src={active.src}
                        srcW={originalWidth}
                        srcH={originalHeight}
                        rect={crop}
                        onMove={(r) => updateActive({ center: rectCenter(clampRect(r, originalWidth, originalHeight), originalWidth, originalHeight) })}
                      />
                      <label className="flex items-center gap-3 text-xs text-[#b4b8bb]">
                        <span className="shrink-0">Zoom</span>
                        <input
                          type="range"
                          min="1"
                          max="4"
                          step="0.05"
                          value={active.zoom}
                          onChange={(e) => updateActive({ zoom: Number(e.target.value) })}
                          className="w-full accent-[#e40a2d]"
                        />
                        <span className="font-mono w-10 text-right">{active.zoom.toFixed(1)}×</span>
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
          </>
        )}
      </div>
    </div>
  );
}
