"use client";

import type { ToolChromeProps } from "../ToolChrome";
import React, { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Minimize2, UploadCloud, Download, Trash2, FileCheck2, AlertTriangle, Columns2, Archive } from "lucide-react";
import { KB, MB, formatBytes, type OutputMime } from "@/lib/tools/encode-image";
import { cancelBefore, compress } from "@/lib/tools/image/compress-client";
import type { CompressResult, CompressSettings } from "@/lib/tools/image/compress-job";
import { colorsForQuality } from "@/lib/tools/image/png-quant";
import { MAX_FILES, capFiles, outputName, totals, uniqueNames } from "@/lib/tools/image/batch";
import { useActionGate } from "@/components/tools/ActionGate";
import type { ToolGateClientConfig } from "@/lib/gate/config";

const CompareSlider = dynamic(() => import("./CompareSlider"), { ssr: false });

/** Target-size presets in bytes; null means "pick a quality". */
const TARGETS: { label: string; bytes: number | null }[] = [
  { label: "Quality", bytes: null },
  { label: "20 KB", bytes: 20 * KB },
  { label: "100 KB", bytes: 100 * KB },
  { label: "200 KB", bytes: 200 * KB },
  { label: "500 KB", bytes: 500 * KB },
  { label: "1 MB", bytes: MB },
];

const FORMATS: { label: string; mime: OutputMime }[] = [
  { label: "JPG", mime: "image/jpeg" },
  { label: "WebP", mime: "image/webp" },
  { label: "AVIF", mime: "image/avif" },
  { label: "PNG", mime: "image/png" },
];

const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/avif"];

interface Result extends Omit<CompressResult, "blob"> {
  blob: Blob;
  url: string;
  size: number;
  /** Settings the result was made with (see keyOf). */
  key: string;
}

interface Item {
  id: string;
  file: File;
  result?: Result;
  error?: string;
}

let nextId = 0;

const keyOf = (s: CompressSettings) =>
  [s.target, s.quality, s.mime, s.mime === "image/png" ? s.pngLossy : "", s.mime === "image/jpeg" ? s.fill : "", s.keepMetadata].join("|");

const pill = (on: boolean) =>
  `px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
    on ? "bg-[#e40a2d] border-[#e40a2d] text-white" : "bg-[#191919] border-white/12 text-[#b4b8bb] hover:text-white hover:border-[#e40a2d]/60"
  }`;

/**
 * Compresses up to 50 images in the browser, in Web Workers: at a chosen
 * quality or to fit a target file size, as JPG, WebP, AVIF or PNG (see
 * compress-job.ts). /tools/image-compressor/[size] pages pass
 * `defaultTarget` to start on their size.
 */
export default function ImageCompressorTool({ breadcrumb, heading, defaultTarget = null, gate }: ToolChromeProps & { defaultTarget?: number | null; gate?: ToolGateClientConfig }) {
  const actionGate = useActionGate(gate);
  const [items, setItems] = useState<Item[]>([]);
  const [target, setTarget] = useState<number | null>(defaultTarget);
  const [quality, setQuality] = useState<number>(80);
  const [mime, setMime] = useState<OutputMime>("image/jpeg");
  const [pngLossy, setPngLossy] = useState(true);
  const [fill, setFill] = useState("#ffffff");
  const [keepMetadata, setKeepMetadata] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [capMessage, setCapMessage] = useState("");
  const [zipping, setZipping] = useState(false);
  const [compare, setCompare] = useState<{ id: string; before: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const urls = useRef(new Set<string>());
  const run = useRef(0);
  // Latest items for the async compression loop (also set directly when
  // files are added or cleared, before React re-renders).
  const itemsRef = useRef<Item[]>([]);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const settings: CompressSettings = { target, quality, mime, pngLossy, fill, keepMetadata };
  const settingsKey = keyOf(settings);

  const revoke = (url?: string) => {
    if (url && urls.current.has(url)) {
      URL.revokeObjectURL(url);
      urls.current.delete(url);
    }
  };

  useEffect(() => {
    const all = urls.current;
    return () => all.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  /** Compresses the given items (two at a time, in workers); a newer run makes older results stale. */
  const process = useCallback(async (ids: string[], s: CompressSettings) => {
    const runId = ++run.current;
    cancelBefore(runId);
    if (!ids.length) return;
    setBusy(true);
    await Promise.all(
      ids.map(async (id) => {
        const item = itemsRef.current.find((i) => i.id === id);
        if (!item) return;
        const outcome = await compress(item.file, s, runId);
        if (runId !== run.current || ("cancelled" in outcome && outcome.cancelled)) return;
        let update: Partial<Item>;
        if (outcome.ok) {
          const url = URL.createObjectURL(outcome.result.blob);
          urls.current.add(url);
          update = { result: { ...outcome.result, url, size: outcome.result.blob.size, key: keyOf(s) }, error: undefined };
        } else {
          update = { result: undefined, error: "error" in outcome ? outcome.error : "Could not compress this image." };
        }
        setItems((prev) =>
          prev.map((i) => {
            if (i.id !== id) return i;
            revoke(i.result?.url);
            return { ...i, ...update };
          })
        );
      })
    );
    if (runId === run.current) setBusy(false);
  }, []);

  // Changing any setting recompresses every image (debounced, for the
  // quality slider and the color picker).
  const lastKey = useRef(settingsKey);
  useEffect(() => {
    if (lastKey.current === settingsKey) return;
    lastKey.current = settingsKey;
    const s: CompressSettings = { target, quality, mime, pngLossy, fill, keepMetadata };
    const timer = setTimeout(() => {
      const ids = itemsRef.current.map((i) => i.id);
      if (ids.length) void process(ids, s);
    }, 250);
    return () => clearTimeout(timer);
  }, [settingsKey, process, target, quality, mime, pngLossy, fill, keepMetadata]);

  const addFiles = (list: FileList | null) => {
    const files = Array.from(list ?? []).filter((f) => ACCEPTED.includes(f.type));
    if (!files.length) return;
    const { accepted, skipped } = capFiles(files, itemsRef.current.length);
    setCapMessage(
      skipped
        ? `Up to ${MAX_FILES} images at a time: ${accepted.length ? `added the first ${accepted.length}, ` : ""}${skipped} left out. Download these, clear the list, then add the rest.`
        : ""
    );
    if (!accepted.length) return;
    const added: Item[] = accepted.map((file) => ({ id: `img-${++nextId}`, file }));
    const merged = [...added, ...itemsRef.current];
    itemsRef.current = merged;
    setItems(merged);
    // New images, plus any left unfinished or made with older settings by a
    // run this one replaces.
    void process(
      merged.filter((i) => i.result?.key !== settingsKey).map((i) => i.id),
      settings
    );
  };

  // A result made with other settings is being replaced: never show or offer it.
  const current = (item: Item) => (item.result?.key === settingsKey ? item.result : undefined);
  const done = items.filter((i) => current(i) || i.error).length;
  const finished = items.flatMap((i) => {
    const r = current(i);
    return r ? [{ item: i, r }] : [];
  });
  const sum = totals(finished.map(({ item, r }) => ({ before: item.file.size, after: r.size })));

  const nameOf = (item: Item, r: Result) => outputName(item.file.name, r.keptOriginal, r.mime);

  const download = (item: Item) => {
    const r = current(item);
    if (!r) return;
    // Images are NEVER uploaded or emailed — confirmation email with tips & CTA only.
    void actionGate.runGated(
      () => {
        const link = document.createElement("a");
        link.href = r.url;
        link.download = nameOf(item, r);
        link.click();
      },
      () => ({
        summaryNote:
          "Your compressed image is ready and downloaded directly in your browser. As promised, your images were never uploaded to our servers or attached to this email. Tip: WebP and AVIF usually cut another 25–40% off JPG/PNG file sizes for faster Core Web Vitals.",
        resultFingerprint: `img-compress:1:${mime}:${target ?? quality}`,
      }),
      ["Download your compressed image directly in browser", "Images are never uploaded or emailed"]
    );
  };

  const downloadZip = async () => {
    if (!finished.length) return;
    // Images are NEVER uploaded or emailed — confirmation email with tips & CTA only.
    await actionGate.runGated(
      async () => {
        setZipping(true);
        try {
          const { zipSync } = await import("fflate");
          const names = uniqueNames(finished.map(({ item, r }) => nameOf(item, r)));
          const files: Record<string, Uint8Array> = {};
          const datas = await Promise.all(finished.map(({ r }) => r.blob.arrayBuffer()));
          // Images are already compressed: store them as they are.
          names.forEach((name, i) => (files[name] = new Uint8Array(datas[i])));
          const zip = zipSync(files, { level: 0 });
          const url = URL.createObjectURL(new Blob([zip as BlobPart], { type: "application/zip" }));
          const link = document.createElement("a");
          link.href = url;
          link.download = "compressed-images.zip";
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 10_000);
        } finally {
          setZipping(false);
        }
      },
      () => ({
        summaryNote:
          `Your ${finished.length} compressed images are ready in your browser. As promised, your images were never uploaded to our servers or attached to this email. Tip: serving WebP/AVIF at exact display dimensions is one of the fastest ways to improve LCP.`,
        resultFingerprint: `img-compress-zip:${finished.length}:${mime}:${target ?? quality}`,
      }),
      [`Download all ${finished.length} compressed images (ZIP)`, "Images are never uploaded or emailed"]
    );
  };

  const closeCompare = () => {
    if (compare) URL.revokeObjectURL(compare.before);
    setCompare(null);
  };

  const openCompare = (item: Item) => {
    if (compare) URL.revokeObjectURL(compare.before);
    setCompare({ id: item.id, before: URL.createObjectURL(item.file) });
  };

  const removeItem = (item: Item) => {
    if (compare?.id === item.id) closeCompare();
    revoke(item.result?.url);
    const rest = itemsRef.current.filter((i) => i.id !== item.id);
    itemsRef.current = rest;
    setItems(rest);
    setCapMessage("");
  };

  const clearAll = () => {
    run.current++;
    cancelBefore(run.current);
    closeCompare();
    itemsRef.current.forEach((i) => revoke(i.result?.url));
    itemsRef.current = [];
    setItems([]);
    setBusy(false);
    setCapMessage("");
  };

  const targetLabel = TARGETS.find((t) => t.bytes === target)?.label;
  const formatLabel = FORMATS.find((f) => f.mime === mime)?.label ?? "the new format";
  const lossless = mime === "image/png" && !pngLossy;
  const transparentJpg = mime === "image/jpeg" && items.some((i) => current(i)?.filled);
  const comparing = compare ? items.find((i) => i.id === compare.id) : undefined;
  const compareResult = comparing && current(comparing);

  return (
    <div className="relative py-12 sm:py-20 bg-[#0d0d0d] min-h-screen overflow-hidden">
      <div className="ambient-glow-mesh" />
      <div className="ambient-orb-blue" />
      <div className="ambient-orb-purple" />
      <div className="absolute inset-0 bg-grid-dark opacity-40 pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {actionGate.modal}
        {breadcrumb}

        {/* Page Header */}
        <div className="max-w-3xl mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-950/60 border border-emerald-800/80 text-emerald-400 text-xs font-semibold mb-3">
            <Minimize2 className="w-3.5 h-3.5" />
            <span>100% Client-Side In-Memory Engine</span>
          </div>
          {heading}
        </div>

        {/* Settings */}
        <div className="workshop-panel p-6 rounded-2xl border border-white/10 mb-8 space-y-6">
          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-200 uppercase tracking-wider" id="target-label">
              Target file size
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-labelledby="target-label">
              {TARGETS.map((t) => (
                <button key={t.label} type="button" aria-pressed={target === t.bytes} onClick={() => setTarget(t.bytes)} className={pill(target === t.bytes)}>
                  {t.bytes === null ? "Set quality" : `≤ ${t.label}`}
                </button>
              ))}
            </div>
            <p className="text-xs text-[#878c8f]">
              {target
                ? lossless
                  ? `Lossless PNG has no quality setting: images over ${targetLabel} are made smaller in pixels until they fit.`
                  : `Each image is saved at the best quality that fits in ${targetLabel}. If even the lowest quality is too big, the dimensions are reduced.`
                : "Lower quality gives smaller files. Pick a size above to hit an upload limit instead."}
            </p>
          </div>

          <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
            {target === null && !lossless ? (
              <div className="w-full md:w-80 space-y-1">
                <label htmlFor="quality" className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">Quality ({quality}%)</span>
                  <span className="text-xs text-emerald-400 font-mono font-bold">
                    {mime === "image/png" ? `Up to ${colorsForQuality(quality / 100)} colors` : quality >= 80 ? "High Quality" : quality >= 60 ? "Balanced" : "Max Compression"}
                  </span>
                </label>
                <input
                  id="quality"
                  type="range"
                  min="20"
                  max="95"
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  className="w-full h-2 bg-[#222222] rounded-lg appearance-none cursor-pointer accent-[#e40a2d]"
                />
                <div className="flex justify-between text-[10px] text-[#878c8f] font-mono">
                  <span>Smallest Size</span>
                  <span>Highest Quality</span>
                </div>
              </div>
            ) : (
              <div className="hidden md:block" />
            )}

            <div className="space-y-4">
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-200 uppercase tracking-wider" id="format-label">
                  Save as
                </div>
                <div className="flex flex-wrap gap-2" role="group" aria-labelledby="format-label">
                  {FORMATS.map((f) => (
                    <button key={f.mime} type="button" aria-pressed={mime === f.mime} onClick={() => setMime(f.mime)} className={`${pill(mime === f.mime)} px-4`}>
                      {f.label}
                    </button>
                  ))}
                </div>
                {mime === "image/avif" && <p className="text-xs text-[#878c8f] max-w-sm">Smallest files, slower to make. Supported by all current browsers.</p>}
              </div>

              {mime === "image/png" && (
                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-200 uppercase tracking-wider" id="png-mode-label">
                    PNG compression
                  </div>
                  <div className="flex flex-wrap gap-2" role="group" aria-labelledby="png-mode-label">
                    <button type="button" aria-pressed={pngLossy} onClick={() => setPngLossy(true)} className={pill(pngLossy)}>
                      Reduce colors (smaller)
                    </button>
                    <button type="button" aria-pressed={!pngLossy} onClick={() => setPngLossy(false)} className={pill(!pngLossy)}>
                      Lossless
                    </button>
                  </div>
                  <p className="text-xs text-[#878c8f] max-w-sm">
                    {pngLossy
                      ? "Keeps transparency and uses at most 256 colors, often 60–80% smaller. Best for screenshots, logos and graphics."
                      : "Every pixel stays exactly the same; only metadata and wasted space are removed."}
                  </p>
                </div>
              )}

              {mime === "image/jpeg" && (
                <div className="flex items-center gap-3">
                  <input
                    id="jpg-fill"
                    type="color"
                    value={fill}
                    onChange={(e) => setFill(e.target.value)}
                    className="w-9 h-9 rounded-lg border border-white/15 bg-transparent cursor-pointer shrink-0"
                  />
                  <label htmlFor="jpg-fill" className="text-xs text-[#b4b8bb]">
                    Background for transparent areas <span className="font-mono text-[#878c8f]">({fill})</span>
                    <span className="block text-[#878c8f]">JPG can&apos;t store transparency.</span>
                  </label>
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-white/8">
            <label className="flex items-start gap-3 cursor-pointer">
              <input type="checkbox" checked={keepMetadata} onChange={(e) => setKeepMetadata(e.target.checked)} className="mt-0.5 w-4 h-4 accent-[#e40a2d] shrink-0" />
              <span className="text-xs text-[#b4b8bb]">
                <span className="font-bold text-slate-200">Keep photo metadata (EXIF: camera, date, GPS location)</span>
                <span className="block text-[#878c8f]">
                  {keepMetadata
                    ? "Kept when a JPG is saved as JPG, and in originals that are kept. Other formats can't carry it over."
                    : "Off: camera details and GPS location are removed, so a shared photo doesn't reveal where it was taken. Photos stay the right way up."}
                </span>
              </span>
            </label>
          </div>
        </div>

        {transparentJpg && (
          <div role="status" data-testid="transparency-warning" className="mb-6 p-4 rounded-2xl border border-amber-700/70 bg-amber-950/40 text-xs text-amber-200 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-px" />
            <span>
              Some images have transparent areas. JPG can&apos;t keep them, so they&apos;re filled with <span className="font-mono">{fill}</span>. Pick another background above, or save as WebP, AVIF or PNG to keep the transparency.
            </span>
          </div>
        )}

        {/* Upload Dropzone */}
        <div
          role="button"
          tabIndex={0}
          aria-label="Add images to compress"
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            addFiles(e.dataTransfer.files);
          }}
          className={`workshop-panel p-12 sm:p-16 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center text-center cursor-pointer group transition-all mb-6 ${
            dragging ? "border-[#e40a2d]" : "border-white/12 hover:border-[#e40a2d]"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png, image/jpeg, image/webp, image/avif"
            multiple
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = "";
            }}
            className="hidden"
          />
          <div className="w-16 h-16 rounded-2xl bg-[#e40a2d]/15 border border-[#e40a2d]/40 flex items-center justify-center text-[#e40a2d] mb-4 group-hover:scale-110 transition-transform">
            <UploadCloud className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-bold text-white mb-1">Drop images here or click to browse</h2>
          <p className="text-xs text-[#878c8f] max-w-sm mb-4">JPG, PNG, WebP and AVIF, up to {MAX_FILES} at a time. Processed entirely in your browser; nothing is uploaded.</p>
          <span className="py-2 px-4 rounded-xl bg-[#e40a2d] group-hover:bg-[#ff1e42] text-white text-xs font-bold transition-colors">{busy ? "Optimizing..." : "Select Images"}</span>
        </div>

        {capMessage && (
          <p role="status" data-testid="file-cap-message" className="mb-6 text-xs text-amber-200">
            {capMessage}
          </p>
        )}

        {comparing && compareResult && compare && (
          <CompareSlider
            key={compare.id}
            name={comparing.file.name}
            before={compare.before}
            after={compareResult.url}
            beforeLabel={formatBytes(comparing.file.size)}
            afterLabel={`${formatBytes(compareResult.size)}${compareResult.keptOriginal ? " (original kept)" : ""}`}
            width={compareResult.width}
            height={compareResult.height}
            onClose={closeCompare}
          />
        )}

        {/* Results List */}
        {items.length > 0 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-emerald-400" />
                <span>Compressed Images ({items.length})</span>
              </h2>
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => void downloadZip()}
                  disabled={!finished.length || zipping}
                  className="py-2 px-3.5 rounded-xl bg-[#191919] border border-white/12 hover:border-[#e40a2d]/60 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-default"
                >
                  <Archive className="w-3.5 h-3.5" />
                  <span>{zipping ? "Zipping…" : `Download all (${finished.length}) as ZIP`}</span>
                </button>
                <button type="button" onClick={clearAll} className="text-xs text-rose-400 hover:text-rose-300 flex items-center gap-1 cursor-pointer">
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear List</span>
                </button>
              </div>
            </div>

            <div className="workshop-card p-4 rounded-2xl border border-white/10 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[#b4b8bb]" aria-live="polite">
                  {busy && done < items.length ? `Compressing ${Math.min(done + 1, items.length)} of ${items.length}…` : `${done} of ${items.length} done`}
                </span>
                {finished.length > 0 && (
                  <span data-testid="total-savings" className="font-mono text-[#b4b8bb]">
                    Total {formatBytes(sum.before)} &rarr; <span className="text-emerald-400 font-bold">{formatBytes(sum.after)}</span>
                    {sum.percent > 0 && <span className="text-emerald-300"> (saved {sum.percent}%)</span>}
                  </span>
                )}
              </div>
              <div
                role="progressbar"
                aria-label="Images compressed"
                aria-valuemin={0}
                aria-valuemax={items.length}
                aria-valuenow={done}
                data-testid="compress-progress"
                className="h-1.5 rounded-full bg-[#222] overflow-hidden"
              >
                <div className="h-full bg-emerald-500 transition-[width] duration-300" style={{ width: `${items.length ? (done / items.length) * 100 : 0}%` }} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {items.map((item) => {
                const r = current(item);
                const savings = r ? Math.max(0, Math.round((1 - r.size / item.file.size) * 100)) : 0;
                return (
                  <div key={item.id} className="workshop-card p-4 rounded-2xl border border-white/10 flex items-center justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <div className="text-xs font-bold text-white truncate">{item.file.name}</div>
                      {item.error ? (
                        <div className="text-[11px] text-rose-300">{item.error}</div>
                      ) : r ? (
                        <>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                            <span className="text-[#878c8f] line-through">{formatBytes(item.file.size)}</span>
                            <span className="text-[#878c8f]">&rarr;</span>
                            <span className={r.withinLimit ? "text-emerald-400 font-bold" : "text-amber-300 font-bold"}>{formatBytes(r.size)}</span>
                            {savings > 0 && <span className="px-1.5 rounded bg-emerald-950 text-emerald-300 text-[10px] border border-emerald-800">-{savings}%</span>}
                            <span className="text-[#878c8f]">
                              {r.width}&times;{r.height}
                            </span>
                          </div>
                          {r.keptOriginal && r.keptBecause === "fits" && <div className="text-[11px] text-[#878c8f]">Already under {targetLabel}: original file kept.</div>}
                          {r.keptOriginal && r.keptBecause === "larger" && (
                            <div className="text-[11px] text-sky-300" data-testid="kept-original">
                              Already optimized, original kept
                              {r.rejectedSize ? ` (as ${formatLabel} it would be ${formatBytes(r.rejectedSize)}).` : "."}
                            </div>
                          )}
                          {r.downscaled && r.withinLimit && <div className="text-[11px] text-[#878c8f]">Dimensions reduced to fit {targetLabel}.</div>}
                          {!r.withinLimit && (
                            <div className="text-[11px] text-amber-300 flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3" />
                              <span>Couldn&apos;t reach {targetLabel}; this is the smallest version.</span>
                            </div>
                          )}
                          {r.filled && <div className="text-[11px] text-amber-300">Transparent areas filled with {fill} (JPG).</div>}
                          {r.metadata.length > 0 && (
                            <div className="text-[11px] text-[#878c8f]" data-testid="metadata-note">
                              {r.metadataKept ? "Photo metadata kept." : `Removed: ${r.metadata.join(", ")}.`}
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="text-[11px] text-[#878c8f] font-mono">{busy ? "Compressing…" : "Waiting…"}</div>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openCompare(item)}
                        disabled={!r}
                        aria-label={`Compare before and after: ${item.file.name}`}
                        title="Compare before and after"
                        className="p-2.5 rounded-xl bg-[#191919] border border-white/12 hover:border-[#e40a2d]/60 text-white transition-colors cursor-pointer disabled:opacity-40"
                      >
                        <Columns2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => download(item)}
                        disabled={!r}
                        aria-label={`Download compressed ${item.file.name}`}
                        className="p-2.5 rounded-xl bg-[#e40a2d] hover:bg-[#ff1e42] text-white transition-colors cursor-pointer disabled:opacity-40"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeItem(item)}
                        aria-label={`Remove ${item.file.name}`}
                        className="p-2 rounded-xl text-[#878c8f] hover:text-rose-300 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
