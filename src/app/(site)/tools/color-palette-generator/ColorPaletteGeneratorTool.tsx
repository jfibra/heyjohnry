"use client";

import type { ToolChromeProps } from "../ToolChrome";
import React, { useEffect, useRef, useState } from "react";
import {
  Palette,
  RefreshCw,
  Lock,
  Unlock,
  Copy,
  Check,
  Code,
  ImageIcon,
  Pipette,
} from "lucide-react";
import {
  contrastRatio,
  paletteFromHex,
  paletteFromImage,
  parseColor,
  wcagLevel,
} from "@/lib/tools/color";

interface ColorItem {
  id: string;
  hex: string;
  locked: boolean;
  name: string;
}

const initialColors: ColorItem[] = [
  { id: "1", hex: "#080C14", locked: false, name: "Obsidian Canvas" },
  { id: "2", hex: "#3B82F6", locked: false, name: "Electric Blue" },
  { id: "3", hex: "#8B5CF6", locked: false, name: "Vibrant Violet" },
  { id: "4", hex: "#EC4899", locked: false, name: "Neon Magenta" },
  { id: "5", hex: "#06B6D4", locked: false, name: "Cyber Cyan" },
];

export default function ColorPaletteGeneratorTool({ breadcrumb, heading }: ToolChromeProps) {
  const [colors, setColors] = useState<ColorItem[]>(initialColors);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [exportModal, setExportModal] = useState<boolean>(false);

  const getRandomHex = () => {
    return (
      "#" +
      Math.floor(Math.random() * 16777215)
        .toString(16)
        .padStart(6, "0")
        .toUpperCase()
    );
  };

  const generateNewPalette = () => {
    setColors((current) =>
      current.map((c) => {
        if (c.locked) return c;
        const newHex = getRandomHex();
        return {
          ...c,
          hex: newHex,
          name: `Shade ${newHex}`,
        };
      })
    );
  };

  /** Replaces the unlocked swatches, in order, with the given colors. */
  const fillUnlocked = (next: { hex: string; name: string }[]) => {
    setColors((current) => {
      let i = 0;
      return current.map((c) => {
        if (c.locked || i >= next.length) return c;
        const { hex, name } = next[i++];
        return { ...c, hex, name };
      });
    });
  };

  const [baseHex, setBaseHex] = useState("#E40A2D");
  // Errors show once the visitor leaves the field or presses Build, then update as they type.
  const [hexTouched, setHexTouched] = useState(false);
  const parsedBase = parseColor(baseHex);
  const hexError = hexTouched && !parsedBase.ok ? parsedBase.error : null;
  const [imageNote, setImageNote] = useState<string | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const buildFromHex = () => {
    setHexTouched(true);
    if (!parsedBase.ok) return;
    fillUnlocked(paletteFromHex(parsedBase.hex));
  };

  const buildFromImage = async (file: File | undefined) => {
    setImageNote(null);
    if (!file || !file.type.startsWith("image/")) return;
    try {
      const swatches = await paletteFromImage(file, 5);
      fillUnlocked(swatches);
      setImageNote(`Palette taken from ${file.name}. Your image stays in your browser.`);
    } catch (err) {
      setImageNote(err instanceof Error ? err.message : "This image could not be read.");
    }
  };

  // Space bar makes a new random palette (unless you're typing or on a control).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      const el = e.target as HTMLElement | null;
      if (el && el.closest("input, textarea, select, button, a, [contenteditable]")) return;
      e.preventDefault();
      setColors((current) =>
        current.map((c) => {
          if (c.locked) return c;
          const newHex = getRandomHex();
          return { ...c, hex: newHex, name: `Shade ${newHex}` };
        })
      );
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const toggleLock = (id: string) => {
    setColors((current) =>
      current.map((c) => (c.id === id ? { ...c, locked: !c.locked } : c))
    );
  };

  const copyColor = (hex: string, index: number) => {
    navigator.clipboard.writeText(hex);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const getCssVariables = () => {
    return `:root {\n${colors
      .map((c, i) => `  --color-palette-${i + 1}: ${c.hex};`)
      .join("\n")}\n}`;
  };

  const getTailwindConfig = () => {
    return `// tailwind.config.js\nmodule.exports = {\n  theme: {\n    extend: {\n      colors: {\n${colors
      .map((c, i) => `        brand${i + 1}: '${c.hex}',`)
      .join("\n")}\n      }\n    }\n  }\n}`;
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
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#e40a2d]/15 border border-[#e40a2d]/40 text-pink-400 text-xs font-semibold mb-3">
            <Palette className="w-3.5 h-3.5" />
            <span>Harmonious Palette Engine</span>
          </div>
          {heading}
        </div>

        {/* Generator Controls */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <button
            type="button"
            onClick={generateNewPalette}
            className="py-3 px-6 rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white text-xs font-bold flex items-center gap-2 shadow-lg shadow-pink-600/30 transition-all cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Generate New Palette (Spacebar)</span>
          </button>

          <button
            type="button"
            onClick={() => setExportModal(true)}
            className="py-3 px-5 rounded-xl bg-[#191919] hover:bg-[#222222] border border-white/12 text-slate-200 text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Code className="w-4 h-4 text-[#e40a2d]" />
            <span>Export Code (CSS / Tailwind)</span>
          </button>
        </div>

        {/* Start from a hex or an image */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
          <div className="workshop-panel p-5 rounded-2xl border border-white/10 space-y-3">
            <label htmlFor="base-hex" className="flex items-center gap-2 text-xs font-bold text-slate-200 uppercase tracking-wider">
              <Pipette className="w-4 h-4 text-[#e40a2d]" />
              <span>Start from a color</span>
            </label>
            <div className="flex gap-2">
              <input
                type="color"
                aria-label="Pick the base color"
                value={(parsedBase.ok ? parsedBase.hex : "#E40A2D").toLowerCase()}
                onChange={(e) => setBaseHex(e.target.value.toUpperCase())}
                className="w-11 h-11 shrink-0 rounded-xl bg-transparent border border-white/12 cursor-pointer"
              />
              <input
                id="base-hex"
                type="text"
                value={baseHex}
                onChange={(e) => setBaseHex(e.target.value)}
                onBlur={() => baseHex.trim() && setHexTouched(true)}
                onKeyDown={(e) => e.key === "Enter" && buildFromHex()}
                spellCheck={false}
                autoComplete="off"
                aria-invalid={hexError ? true : undefined}
                aria-describedby="base-hex-help"
                className={`flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#191919] border text-sm text-white font-mono focus:border-[#e40a2d] focus:outline-none ${hexError ? "border-rose-600" : "border-white/12"}`}
              />
              <button
                type="button"
                onClick={buildFromHex}
                className="px-4 py-2 rounded-xl bg-[#e40a2d] hover:bg-[#ff1e42] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                Build
              </button>
            </div>
            <p id="base-hex-help" aria-live="polite" className={`text-xs ${hexError ? "text-rose-300 font-semibold" : "text-[#878c8f]"}`}>
              {hexError ??
                (parsedBase.ok && parsedBase.alpha < 1
                  ? `Reads as ${parsedBase.hex}; transparency is ignored for the palette.`
                  : "Hex (#E40A2D, E40A2D, #E0A), rgb(), hsl() or a CSS name. Makes a dark shade, analogous, complementary and light tint around it.")}
            </p>
          </div>

          <div className="workshop-panel p-5 rounded-2xl border border-white/10 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-200 uppercase tracking-wider">
              <ImageIcon className="w-4 h-4 text-[#e40a2d]" />
              <span>Palette from an image</span>
            </div>
            <input
              ref={imageInputRef}
              type="file"
              accept="image/png, image/jpeg, image/webp, image/gif"
              className="hidden"
              onChange={(e) => {
                void buildFromImage(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              className="w-full py-2.5 px-4 rounded-xl bg-[#191919] hover:bg-[#222222] border border-white/12 hover:border-[#e40a2d]/60 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              Choose a photo, logo or screenshot
            </button>
            <p className="text-[11px] text-[#878c8f]" aria-live="polite">
              {imageNote ?? "Finds its five dominant colors. The image is read in your browser and never uploaded."}
            </p>
          </div>
        </div>

        {/* 5-Column Palette Swatches */}
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-4 mb-12">
          {colors.map((c, index) => (
            <div
              key={c.id}
              className="workshop-panel rounded-2xl border border-white/10 overflow-hidden flex flex-col group transition-transform hover:-translate-y-1 shadow-xl"
            >
              {/* Color Block */}
              <div
                className="h-44 sm:h-64 w-full transition-colors flex items-end p-4"
                style={{ backgroundColor: c.hex }}
              >
                <button
                  type="button"
                  onClick={() => toggleLock(c.id)}
                  className="p-2 rounded-xl bg-black/40 backdrop-blur-md text-white hover:bg-black/60 transition-colors cursor-pointer"
                  title={c.locked ? "Unlock Color" : "Lock Color"}
                  aria-label={`${c.locked ? "Unlock" : "Lock"} ${c.hex}`}
                  aria-pressed={c.locked}
                >
                  {c.locked ? (
                    <Lock className="w-4 h-4 text-amber-400" />
                  ) : (
                    <Unlock className="w-4 h-4 text-white/70" />
                  )}
                </button>
              </div>

              {/* Info & Copy */}
              <div className="p-4 bg-[#191919] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-extrabold text-white font-mono">
                    {c.hex}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyColor(c.hex, index)}
                    aria-label={`Copy ${c.hex}`}
                    className="p-1.5 rounded-lg bg-[#222222] hover:bg-slate-700 text-[#b4b8bb] hover:text-white transition-colors cursor-pointer"
                  >
                    {copiedIndex === index ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
                <div className="text-[11px] text-[#878c8f] truncate">
                  {c.name}
                </div>
                {/* WCAG 2 contrast of white and black text on this color */}
                <dl className="pt-1 space-y-1 text-[11px] font-mono">
                  {(["#FFFFFF", "#000000"] as const).map((text) => {
                    const ratio = contrastRatio(c.hex, text);
                    const level = wcagLevel(ratio);
                    return (
                      <div key={text} className="flex items-center justify-between gap-2">
                        <dt className="text-[#878c8f]">{text === "#FFFFFF" ? "White text" : "Black text"}</dt>
                        <dd className="flex items-center gap-1.5">
                          <span className="text-[#b4b8bb]">{ratio.toFixed(2)}:1</span>
                          <span
                            className={`px-1.5 rounded border text-[10px] ${
                              level === "Fail"
                                ? "border-rose-800 text-rose-300 bg-rose-950/60"
                                : "border-emerald-800 text-emerald-300 bg-emerald-950/60"
                            }`}
                          >
                            {level}
                          </span>
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              </div>
            </div>
          ))}
        </div>

        {/* Code Export Drawer */}
        {exportModal && (
          <div className="p-6 rounded-2xl workshop-panel border border-[#e40a2d]/60 space-y-4 shadow-2xl mb-12">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <span className="text-sm font-bold text-white">
                Export Palette Code
              </span>
              <button
                type="button"
                onClick={() => setExportModal(false)}
                className="text-xs text-[#878c8f] hover:text-white"
              >
                Close &times;
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div className="text-xs font-bold text-[#878c8f] mb-2 font-mono">
                  CSS Custom Variables (:root)
                </div>
                <pre className="p-4 rounded-xl bg-[#0d0d0d] border border-white/10 text-xs text-[#ff4d6a] font-mono overflow-auto">
                  {getCssVariables()}
                </pre>
              </div>
              <div>
                <div className="text-xs font-bold text-[#878c8f] mb-2 font-mono">
                  Tailwind Theme Config
                </div>
                <pre className="p-4 rounded-xl bg-[#0d0d0d] border border-white/10 text-xs text-emerald-300 font-mono overflow-auto">
                  {getTailwindConfig()}
                </pre>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
