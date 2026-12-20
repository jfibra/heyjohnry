"use client";

import type { ToolChromeProps } from "../ToolChrome";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Minimize2,
  UploadCloud,
  Download,
  Trash2,
  FileCheck2,
  AlertTriangle,
} from "lucide-react";
import {
  EXTENSION,
  KB,
  MB,
  encodeImage,
  formatBytes,
  loadImage,
  pickSmaller,
  type OutputMime,
} from "@/lib/tools/encode-image";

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
];

const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];

interface Result {
  url: string;
  size: number;
  width: number;
  height: number;
  mime: OutputMime | string;
  withinLimit: boolean;
  downscaled: boolean;
  keptOriginal: boolean;
  /** Why the original was kept: it already fit the target, or the new file came out bigger. */
  keptBecause?: "fits" | "larger";
  /** Size of the converted file when it was bigger than the original (and not offered). */
  rejectedSize?: number;
  /** Settings the result was made with (see keyOf). */
  key: string;
}

interface Item {
  id: string;
  file: File;
  result?: Result;
  error?: string;
}

interface Settings {
  target: number | null;
  quality: number;
  mime: OutputMime;
}

let nextId = 0;

const keyOf = (s: Settings) => `${s.target}|${s.quality}|${s.mime}`;

/**
 * Compresses images in the browser, either at a chosen quality or to fit a
 * target file size (see encodeImage). /tools/image-compressor/[size] pages
 * pass `defaultTarget` to start on their size.
 */
export default function ImageCompressorTool({
  breadcrumb,
  heading,
  defaultTarget = null,
}: ToolChromeProps & { defaultTarget?: number | null }) {
  const [items, setItems] = useState<Item[]>([]);
  const [target, setTarget] = useState<number | null>(defaultTarget);
  const [quality, setQuality] = useState<number>(80);
  const [mime, setMime] = useState<OutputMime>("image/jpeg");
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const urls = useRef(new Set<string>());
  const run = useRef(0);
  // Latest items for the async compression loop (also set directly when
  // files are added or cleared, before React re-renders).
  const itemsRef = useRef<Item[]>([]);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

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

  const compress = useCallback(async (file: File, s: Settings): Promise<Result> => {
    // Already small enough in the chosen format: keep the original bytes.
    if (s.target && file.size <= s.target && file.type === s.mime) {
      const url = URL.createObjectURL(file);
      urls.current.add(url);
      const img = await loadImage(file);
      return {
        url,
        size: file.size,
        width: img.naturalWidth,
        height: img.naturalHeight,
        mime: file.type,
        withinLimit: true,
        downscaled: false,
        keptOriginal: true,
        keptBecause: "fits",
        key: keyOf(s),
      };
    }
    const img = await loadImage(file);
    const out = await encodeImage(img, {
      width: img.naturalWidth,
      height: img.naturalHeight,
      mime: s.mime,
      quality: s.quality / 100,
      maxBytes: s.target ?? undefined,
    });
    // Bigger than what the visitor started with: keep the original bytes.
    if (pickSmaller(file.size, out.blob.size) === "original") {
      const url = URL.createObjectURL(file);
      urls.current.add(url);
      return {
        url,
        size: file.size,
        width: img.naturalWidth,
        height: img.naturalHeight,
        mime: file.type,
        withinLimit: s.target ? file.size <= s.target : true,
        downscaled: false,
        keptOriginal: true,
        keptBecause: "larger",
        rejectedSize: out.blob.size,
        key: keyOf(s),
      };
    }
    const url = URL.createObjectURL(out.blob);
    urls.current.add(url);
    return {
      url,
      size: out.blob.size,
      width: out.width,
      height: out.height,
      mime: s.mime,
      withinLimit: out.withinLimit,
      downscaled: out.downscaled,
      keptOriginal: false,
      key: keyOf(s),
    };
  }, []);

  /** Compresses the given items one by one; a newer run makes older results stale. */
  const process = useCallback(
    async (ids: string[], s: Settings) => {
      const runId = ++run.current;
      setBusy(true);
      for (const id of ids) {
        const item = itemsRef.current.find((i) => i.id === id);
        if (!item) continue;
        let update: Partial<Item>;
        try {
          update = { result: await compress(item.file, s), error: undefined };
        } catch (err) {
          update = { result: undefined, error: err instanceof Error ? err.message : "Could not compress this image." };
        }
        if (runId !== run.current) {
          revoke(update.result?.url);
          return;
        }
        setItems((prev) =>
          prev.map((i) => {
            if (i.id !== id) return i;
            revoke(i.result?.url);
            return { ...i, ...update };
          })
        );
      }
      if (runId === run.current) setBusy(false);
    },
    [compress]
  );

  // Changing the target, quality or format recompresses every image (the
  // quality slider is debounced).
  const settingsKey = keyOf({ target, quality, mime });
  const lastKey = useRef(settingsKey);
  useEffect(() => {
    if (lastKey.current === settingsKey) return;
    lastKey.current = settingsKey;
    const timer = setTimeout(() => {
      const ids = itemsRef.current.map((i) => i.id);
      if (ids.length) void process(ids, { target, quality, mime });
    }, 250);
    return () => clearTimeout(timer);
  }, [settingsKey, process, target, quality, mime]);

  const addFiles = (list: FileList | null) => {
    const files = Array.from(list ?? []).filter((f) => ACCEPTED.includes(f.type));
    if (!files.length) return;
    const added: Item[] = files.map((file) => ({ id: `img-${++nextId}`, file }));
    const merged = [...added, ...itemsRef.current];
    itemsRef.current = merged;
    setItems(merged);
    // New images, plus any left unfinished or made with older settings by a
    // run this one replaces.
    void process(
      merged.filter((i) => i.result?.key !== settingsKey).map((i) => i.id),
      { target, quality, mime }
    );
  };

  // A result made with other settings is being replaced: never show or offer it.
  const current = (item: Item) => (item.result?.key === settingsKey ? item.result : undefined);

  const download = (item: Item) => {
    if (!current(item) || !item.result) return;
    const ext = item.result.keptOriginal
      ? item.file.name.split(".").pop() || "jpg"
      : EXTENSION[item.result.mime as OutputMime];
    const link = document.createElement("a");
    link.href = item.result.url;
    link.download = item.result.keptOriginal ? item.file.name : `${item.file.name.replace(/\.[^/.]+$/, "")}-compressed.${ext}`;
    link.click();
  };

  const clearAll = () => {
    run.current++;
    itemsRef.current.forEach((i) => revoke(i.result?.url));
    itemsRef.current = [];
    setItems([]);
    setBusy(false);
  };

  const targetLabel = TARGETS.find((t) => t.bytes === target)?.label;

  return (
    <div className="relative py-12 sm:py-20 bg-[#0d0d0d] min-h-screen overflow-hidden">
      <div className="ambient-glow-mesh" />
      <div className="ambient-orb-blue" />
      <div className="ambient-orb-purple" />
      <div className="absolute inset-0 bg-grid-dark opacity-40 pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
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
                <button
                  key={t.label}
                  type="button"
                  aria-pressed={target === t.bytes}
                  onClick={() => setTarget(t.bytes)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    target === t.bytes
                      ? "bg-[#e40a2d] border-[#e40a2d] text-white"
                      : "bg-[#191919] border-white/12 text-[#b4b8bb] hover:text-white hover:border-[#e40a2d]/60"
                  }`}
                >
                  {t.bytes === null ? "Set quality" : `≤ ${t.label}`}
                </button>
              ))}
            </div>
            <p className="text-xs text-[#878c8f]">
              {target
                ? `Each image is saved at the best quality that fits in ${targetLabel}. If even the lowest quality is too big, the dimensions are reduced.`
                : "Lower quality gives smaller files. Pick a size above to hit an upload limit instead."}
            </p>
          </div>

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            {target === null ? (
              <div className="w-full md:w-80 space-y-1">
                <label htmlFor="quality" className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                    Quality ({quality}%)
                  </span>
                  <span className="text-xs text-emerald-400 font-mono font-bold">
                    {quality >= 80 ? "High Quality" : quality >= 60 ? "Balanced" : "Max Compression"}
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
              <div />
            )}

            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-200 uppercase tracking-wider" id="format-label">
                Save as
              </div>
              <div className="flex gap-2" role="group" aria-labelledby="format-label">
                {FORMATS.map((f) => (
                  <button
                    key={f.mime}
                    type="button"
                    aria-pressed={mime === f.mime}
                    onClick={() => setMime(f.mime)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      mime === f.mime
                        ? "bg-[#e40a2d] border-[#e40a2d] text-white"
                        : "bg-[#191919] border-white/12 text-[#b4b8bb] hover:text-white hover:border-[#e40a2d]/60"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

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
          className={`workshop-panel p-12 sm:p-16 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center text-center cursor-pointer group transition-all mb-10 ${
            dragging ? "border-[#e40a2d]" : "border-white/12 hover:border-[#e40a2d]"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png, image/jpeg, image/webp"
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
          <h2 className="text-lg font-bold text-white mb-1">
            Drop images here or click to browse
          </h2>
          <p className="text-xs text-[#878c8f] max-w-sm mb-4">
            JPG, PNG and WebP. Processed entirely in your browser; nothing is uploaded.
          </p>
          <span className="py-2 px-4 rounded-xl bg-[#e40a2d] group-hover:bg-[#ff1e42] text-white text-xs font-bold transition-colors">
            {busy ? "Optimizing..." : "Select Images"}
          </span>
        </div>

        {/* Results List */}
        {items.length > 0 && (
          <div className="space-y-4" aria-live="polite">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-emerald-400" />
                <span>Compressed Images ({items.length})</span>
              </h2>
              <button
                type="button"
                onClick={clearAll}
                className="text-xs text-rose-400 hover:text-rose-300 flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear List</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {items.map((item) => {
                const r = current(item);
                const savings = r ? Math.max(0, Math.round((1 - r.size / item.file.size) * 100)) : 0;
                return (
                  <div
                    key={item.id}
                    className="workshop-card p-4 rounded-2xl border border-white/10 flex items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="text-xs font-bold text-white truncate">{item.file.name}</div>
                      {item.error ? (
                        <div className="text-[11px] text-rose-300">{item.error}</div>
                      ) : r ? (
                        <>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                            <span className="text-[#878c8f] line-through">{formatBytes(item.file.size)}</span>
                            <span className="text-[#878c8f]">&rarr;</span>
                            <span className={r.withinLimit ? "text-emerald-400 font-bold" : "text-amber-300 font-bold"}>
                              {formatBytes(r.size)}
                            </span>
                            {savings > 0 && (
                              <span className="px-1.5 rounded bg-emerald-950 text-emerald-300 text-[10px] border border-emerald-800">
                                -{savings}%
                              </span>
                            )}
                            <span className="text-[#878c8f]">
                              {r.width}&times;{r.height}
                            </span>
                          </div>
                          {r.keptOriginal && r.keptBecause === "fits" && (
                            <div className="text-[11px] text-[#878c8f]">Already under {targetLabel}: original file kept.</div>
                          )}
                          {r.keptOriginal && r.keptBecause === "larger" && (
                            <div className="text-[11px] text-sky-300" data-testid="kept-original">
                              Already optimized, original kept
                              {r.rejectedSize ? ` (as ${FORMATS.find((f) => f.mime === mime)?.label ?? "the new format"} it would be ${formatBytes(r.rejectedSize)}).` : "."}
                            </div>
                          )}
                          {r.downscaled && r.withinLimit && (
                            <div className="text-[11px] text-[#878c8f]">Dimensions reduced to fit {targetLabel}.</div>
                          )}
                          {!r.withinLimit && (
                            <div className="text-[11px] text-amber-300 flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3" />
                              <span>Couldn&apos;t reach {targetLabel}; this is the smallest version.</span>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="text-[11px] text-[#878c8f] font-mono">Compressing…</div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => download(item)}
                      disabled={!r}
                      aria-label={`Download compressed ${item.file.name}`}
                      className="p-2.5 rounded-xl bg-[#e40a2d] hover:bg-[#ff1e42] text-white transition-colors cursor-pointer shrink-0 disabled:opacity-40"
                    >
                      <Download className="w-4 h-4" />
                    </button>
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
