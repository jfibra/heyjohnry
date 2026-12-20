"use client";

import { useState } from "react";
import { X } from "lucide-react";

/**
 * Before/after view: the original under the compressed image, which is
 * clipped at a divider the visitor drags (or moves with the arrow keys).
 * Both images fill the same box, so a downscaled result lines up too.
 */
export default function CompareSlider({
  name,
  before,
  after,
  beforeLabel,
  afterLabel,
  width,
  height,
  onClose,
}: {
  name: string;
  before: string;
  after: string;
  beforeLabel: string;
  afterLabel: string;
  width: number;
  height: number;
  onClose: () => void;
}) {
  const [pos, setPos] = useState(50);
  return (
    <section aria-label={`Before and after: ${name}`} data-testid="compare" className="workshop-panel p-4 sm:p-5 rounded-2xl border border-white/10 mb-6">
      <div className="flex items-center justify-between gap-3 mb-3">
        <h3 className="text-sm font-bold text-white truncate">Before and after: {name}</h3>
        <button type="button" onClick={onClose} aria-label="Close comparison" className="p-1.5 rounded-lg text-[#b4b8bb] hover:text-white hover:bg-white/10 cursor-pointer shrink-0">
          <X className="w-4 h-4" />
        </button>
      </div>
      <div
        className="relative mx-auto overflow-hidden rounded-xl select-none has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-[#e40a2d] bg-[repeating-conic-gradient(#222_0_25%,#2a2a2a_0_50%)] bg-[length:16px_16px]"
        style={{ aspectRatio: `${width} / ${height}`, maxHeight: "70vh", maxWidth: `min(100%, calc(70vh * ${width / height}))` }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- a local blob: URL of the visitor's file */}
        <img src={before} alt={`${name}, original`} className="absolute inset-0 w-full h-full object-contain" draggable={false} />
        {/* eslint-disable-next-line @next/next/no-img-element -- a local blob: URL of the compressed file */}
        <img src={after} alt={`${name}, compressed`} className="absolute inset-0 w-full h-full object-contain" style={{ clipPath: `inset(0 0 0 ${pos}%)` }} draggable={false} />
        <div aria-hidden="true" className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_6px_rgba(0,0,0,0.8)] pointer-events-none" style={{ left: `calc(${pos}% - 1px)` }} />
        <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/75 text-[11px] font-mono text-white pointer-events-none">Before · {beforeLabel}</span>
        <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-black/75 text-[11px] font-mono text-white pointer-events-none">After · {afterLabel}</span>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={pos}
          onChange={(e) => setPos(Number(e.target.value))}
          aria-label="Divider: original on the left, compressed on the right"
          className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
        />
      </div>
      <p className="mt-2 text-[11px] text-[#878c8f]">Drag across the image, or use the arrow keys, to compare. Zoom in with your browser to check fine detail.</p>
    </section>
  );
}
