"use client";

import type { ToolChromeProps } from "../ToolChrome";
import React, { useEffect, useRef, useState } from "react";
import { Palette, RefreshCw, Lock, Unlock, Copy, Check, Code, ImageIcon, Pipette, Link2, Download, Eye } from "lucide-react";
import { contrastRatio, paletteFromImage, parseColor, wcagLevel } from "@/lib/tools/color";
import { HARMONIES, harmony, randomBase, type Harmony } from "@/lib/tools/palette/harmony";
import { shadeScale } from "@/lib/tools/palette/shades";
import { VISIONS, confusedPairs, simulate, type Vision } from "@/lib/tools/palette/vision";
import { EXPORTS, exportPalette, hueName, readShareQuery, shareQuery, tokenNames, type ExportFormat } from "@/lib/tools/palette/export";
import { blobToEmailBase64, useActionGate } from "@/components/tools/ActionGate";
import type { ToolGateClientConfig } from "@/lib/gate/config";

interface ColorItem {
  id: string;
  hex: string;
  locked: boolean;
  /** What the color is (shown under the hex). */
  name: string;
  /** Name used in the exported code. */
  token: string;
  /** The visitor typed the token name: keep it when the color changes. */
  tokenEdited: boolean;
}

const item = (id: string, hex: string, name: string): ColorItem => ({ id, hex, locked: false, name, token: hueName(hex), tokenEdited: false });

const initialColors: ColorItem[] = [
  item("1", "#080C14", "Obsidian Canvas"),
  item("2", "#3B82F6", "Electric Blue"),
  item("3", "#8B5CF6", "Vibrant Violet"),
  item("4", "#EC4899", "Neon Magenta"),
  item("5", "#06B6D4", "Cyber Cyan"),
];

/** Black or white text, whichever reads better on `hex`. */
const inkOn = (hex: string) => (contrastRatio(hex, "#FFFFFF") >= contrastRatio(hex, "#000000") ? "#FFFFFF" : "#000000");

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** The palette as a PNG: one block per color with its name and hex, and the shade scales when asked. */
async function palettePng(colors: { token: string; hex: string }[], shades: boolean): Promise<Blob> {
  const W = 1500;
  const col = W / colors.length;
  const blockH = 420;
  const labelH = 120;
  const rowH = 84;
  const H = blockH + labelH + (shades ? colors.length * rowH + 40 : 0);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not supported in this browser.");
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, W, H);
  const font = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
  colors.forEach((c, i) => {
    ctx.fillStyle = c.hex;
    ctx.fillRect(i * col, 0, col, blockH);
    ctx.fillStyle = "#111111";
    ctx.font = `700 30px ${font}`;
    ctx.fillText(c.token, i * col + 24, blockH + 52, col - 40);
    ctx.fillStyle = "#555555";
    ctx.font = `500 26px ui-monospace, Menlo, Consolas, monospace`;
    ctx.fillText(c.hex, i * col + 24, blockH + 92, col - 40);
  });
  if (shades) {
    colors.forEach((c, r) => {
      const y = blockH + labelH + 20 + r * rowH;
      const cells = shadeScale(c.hex).shades;
      const cw = W / cells.length;
      cells.forEach((s, j) => {
        ctx.fillStyle = s.hex;
        ctx.fillRect(j * cw, y, cw, rowH - 12);
        ctx.fillStyle = inkOn(s.hex);
        ctx.font = `600 18px ${font}`;
        ctx.fillText(String(s.step), j * cw + 12, y + 28);
        ctx.font = `500 15px ui-monospace, Menlo, Consolas, monospace`;
        ctx.fillText(s.hex, j * cw + 12, y + 56);
      });
    });
  }
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not make the image."))), "image/png"));
}

export default function ColorPaletteGeneratorTool({ breadcrumb, heading, gate }: ToolChromeProps & { gate?: ToolGateClientConfig }) {
  const actionGate = useActionGate(gate);
  const [colors, setColors] = useState<ColorItem[]>(initialColors);
  const [mode, setMode] = useState<Harmony>("balanced");
  const [vision, setVision] = useState<Vision>("normal");
  const [copied, setCopied] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState<boolean>(false);
  const [format, setFormat] = useState<ExportFormat>("tailwind4");
  const [withShades, setWithShades] = useState(true);
  // Share links: read ?colors=… once, then keep the address in step with the palette.
  const [ready, setReady] = useState(false);
  const fromLink = useRef(false);

  const [baseHex, setBaseHex] = useState("#E40A2D");
  // Errors show once the visitor leaves the field or presses Build, then update as they type.
  const [hexTouched, setHexTouched] = useState(false);
  const parsedBase = parseColor(baseHex);
  const hexError = hexTouched && !parsedBase.ok ? parsedBase.error : null;
  const [imageNote, setImageNote] = useState<string | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const shared = readShareQuery(window.location.search);
    if (shared) {
      fromLink.current = true;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reading the share link once, after hydration
      setColors((current) =>
        current.map((c, i) => {
          const s = shared.colors[i];
          return s ? { ...c, hex: s.hex, name: "From a shared link", token: s.name, tokenEdited: s.name !== hueName(s.hex) } : c;
        })
      );
      setMode(shared.harmony);
    }
    setReady(true);
  }, []);

  const query = shareQuery(
    colors.map((c) => ({ name: c.token, hex: c.hex })),
    mode
  );
  const defaultQuery = useRef(query);
  useEffect(() => {
    if (!ready) return;
    // Leave the address alone until the palette differs from the one the page opened with.
    if (!fromLink.current && query === defaultQuery.current) return;
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${query}`);
  }, [ready, query]);

  /** Replaces the unlocked swatches, in order, with the given colors. */
  const fillUnlocked = (next: { hex: string; name: string }[]) => {
    setColors((current) => {
      let i = 0;
      return current.map((c) => {
        if (c.locked || i >= next.length) return c;
        const { hex, name } = next[i++];
        return { ...c, hex, name, token: c.tokenEdited ? c.token : hueName(hex) };
      });
    });
  };

  /** Fills the unlocked swatches with a harmony around `base` (a locked swatch of that color stays as the base). */
  const applyHarmony = (base: string, m: Harmony) => {
    let list = harmony(base, m);
    if (colors.some((c) => c.locked && c.hex === base)) list = list.filter((s) => s.name !== "Base");
    fillUnlocked(list);
  };

  const generateNewPalette = () => {
    // With a locked color, build around it; otherwise around a random color.
    const base = colors.find((c) => c.locked)?.hex ?? randomBase();
    setBaseHex(base);
    setHexTouched(false);
    applyHarmony(base, mode);
  };

  const buildFromHex = () => {
    setHexTouched(true);
    if (!parsedBase.ok) return;
    applyHarmony(parsedBase.hex, mode);
  };

  const chooseMode = (m: Harmony) => {
    setMode(m);
    if (parsedBase.ok) applyHarmony(parsedBase.hex, m);
    else setHexTouched(true);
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

  // Space bar makes a new palette (unless you're typing or on a control).
  const generateRef = useRef(generateNewPalette);
  useEffect(() => {
    generateRef.current = generateNewPalette;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      const el = e.target as HTMLElement | null;
      if (el && el.closest("input, textarea, select, button, a, [contenteditable]")) return;
      e.preventDefault();
      generateRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const toggleLock = (id: string) => setColors((current) => current.map((c) => (c.id === id ? { ...c, locked: !c.locked } : c)));

  const rename = (id: string, token: string) =>
    setColors((current) => current.map((c) => (c.id === id ? { ...c, token, tokenEdited: token.trim() !== "" } : c)));

  const copy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied((k) => (k === key ? null : k)), 2000);
    } catch {
      setCopied(null);
    }
  };

  const tokens = tokenNames(colors.map((c) => c.token || hueName(c.hex)));
  const palette = colors.map((c, i) => ({ name: tokens[i], hex: c.hex }));
  const code = exportPalette(palette, format, withShades);
  const exportInfo = EXPORTS.find((e) => e.id === format) ?? EXPORTS[0];
  const seen = (hex: string) => simulate(hex, vision);
  const pairs = confusedPairs(
    colors.map((c) => c.hex),
    vision
  );
  const visionInfo = VISIONS.find((v) => v.id === vision);
  const modeInfo = HARMONIES.find((h) => h.id === mode);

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
        <div className="max-w-3xl mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#e40a2d]/15 border border-[#e40a2d]/40 text-pink-400 text-xs font-semibold mb-3">
            <Palette className="w-3.5 h-3.5" />
            <span>Harmonious Palette Engine</span>
          </div>
          {heading}
        </div>

        {/* Generator Controls */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <button
            type="button"
            onClick={generateNewPalette}
            className="py-3 px-6 rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white text-xs font-bold flex items-center gap-2 shadow-lg shadow-pink-600/30 transition-all cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Generate New Palette (Spacebar)</span>
          </button>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void copy(`${window.location.origin}${window.location.pathname}${query}`, "link")}
              className="py-3 px-5 rounded-xl bg-[#191919] hover:bg-[#222222] border border-white/12 text-slate-200 text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
            >
              {copied === "link" ? <Check className="w-4 h-4 text-emerald-400" /> : <Link2 className="w-4 h-4 text-[#e40a2d]" />}
              <span>{copied === "link" ? "Link copied" : "Copy share link"}</span>
            </button>
            <button
              type="button"
              onClick={() => setExportOpen((v) => !v)}
              aria-expanded={exportOpen}
              aria-controls="palette-export"
              className="py-3 px-5 rounded-xl bg-[#191919] hover:bg-[#222222] border border-white/12 text-slate-200 text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Code className="w-4 h-4 text-[#e40a2d]" />
              <span>Export (CSS, Tailwind, SCSS, JSON, PNG)</span>
            </button>
          </div>
        </div>

        {/* Harmony */}
        <div className="workshop-panel p-5 rounded-2xl border border-white/10 mb-4 space-y-3">
          <div className="text-xs font-bold text-slate-200 uppercase tracking-wider" id="harmony-label">
            Harmony
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-labelledby="harmony-label">
            {HARMONIES.map((h) => (
              <button
                key={h.id}
                type="button"
                aria-pressed={mode === h.id}
                onClick={() => chooseMode(h.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  mode === h.id ? "bg-[#e40a2d] border-[#e40a2d] text-white" : "bg-[#191919] border-white/12 text-[#b4b8bb] hover:text-white hover:border-[#e40a2d]/60"
                }`}
              >
                {h.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-[#878c8f]">{modeInfo?.hint} Built around the color below; Generate picks a new one, or uses your first locked color.</p>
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
              <button type="button" onClick={buildFromHex} className="px-4 py-2 rounded-xl bg-[#e40a2d] hover:bg-[#ff1e42] text-white text-xs font-bold transition-colors cursor-pointer">
                Build
              </button>
            </div>
            <p id="base-hex-help" aria-live="polite" className={`text-xs ${hexError ? "text-rose-300 font-semibold" : "text-[#878c8f]"}`}>
              {hexError ??
                (parsedBase.ok && parsedBase.alpha < 1
                  ? `Reads as ${parsedBase.hex}; transparency is ignored for the palette.`
                  : `Hex (#E40A2D, E40A2D, #E0A), rgb(), hsl() or a CSS name. Build makes a ${modeInfo?.label.toLowerCase()} palette around it.`)}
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

        {/* Color vision */}
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <label htmlFor="vision" className="flex items-center gap-2 text-xs font-bold text-slate-200 uppercase tracking-wider">
            <Eye className="w-4 h-4 text-[#e40a2d]" />
            <span>Preview as</span>
          </label>
          <select
            id="vision"
            value={vision}
            onChange={(e) => setVision(e.target.value as Vision)}
            className="px-3 py-2 rounded-xl bg-[#191919] border border-white/12 text-xs text-white focus:border-[#e40a2d] focus:outline-none"
          >
            {VISIONS.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
          {vision !== "normal" && <span className="text-xs text-[#878c8f]">{visionInfo?.hint} Simulated; your exports keep the real colors.</span>}
        </div>
        {vision !== "normal" && (
          <p
            role="status"
            data-testid="vision-warning"
            className={`mb-4 text-xs p-3 rounded-xl border ${pairs.length ? "border-amber-700/70 bg-amber-950/40 text-amber-200" : "border-emerald-800/70 bg-emerald-950/40 text-emerald-200"}`}
          >
            {pairs.length
              ? `With ${visionInfo?.label.toLowerCase()}, ${pairs.map(([a, b]) => `${colors[a].hex} and ${colors[b].hex}`).join("; ")} look alike. Don't rely on color alone for these: add labels, icons or a clear difference in lightness.`
              : `With ${visionInfo?.label.toLowerCase()}, every color in this palette can still be told apart.`}
          </p>
        )}

        {/* 5-Column Palette Swatches */}
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-4 mb-10">
          {colors.map((c) => (
            <div key={c.id} className="workshop-panel rounded-2xl border border-white/10 overflow-hidden flex flex-col group transition-transform hover:-translate-y-1 shadow-xl">
              {/* Color Block */}
              <div className="h-44 sm:h-64 w-full transition-colors flex items-end p-4" style={{ backgroundColor: seen(c.hex) }} data-testid="swatch" data-hex={c.hex}>
                <button
                  type="button"
                  onClick={() => toggleLock(c.id)}
                  className="p-2 rounded-xl bg-black/40 backdrop-blur-md text-white hover:bg-black/60 transition-colors cursor-pointer"
                  title={c.locked ? "Unlock Color" : "Lock Color"}
                  aria-label={`${c.locked ? "Unlock" : "Lock"} ${c.hex}`}
                  aria-pressed={c.locked}
                >
                  {c.locked ? <Lock className="w-4 h-4 text-amber-400" /> : <Unlock className="w-4 h-4 text-white/70" />}
                </button>
              </div>

              {/* Info & Copy */}
              <div className="p-4 bg-[#191919] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-extrabold text-white font-mono">{c.hex}</span>
                  <button
                    type="button"
                    onClick={() => void copy(c.hex, c.id)}
                    aria-label={`Copy ${c.hex}`}
                    className="p-1.5 rounded-lg bg-[#222222] hover:bg-slate-700 text-[#b4b8bb] hover:text-white transition-colors cursor-pointer"
                  >
                    {copied === c.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <div className="text-[11px] text-[#878c8f] truncate">
                  {vision !== "normal" ? `Seen as ${seen(c.hex)}` : c.name}
                </div>
                <input
                  type="text"
                  value={c.token}
                  onChange={(e) => rename(c.id, e.target.value)}
                  onBlur={() => !c.token.trim() && rename(c.id, hueName(c.hex))}
                  aria-label={`Name for ${c.hex} in the exported code`}
                  title="Name used in the exported code"
                  spellCheck={false}
                  autoComplete="off"
                  className="w-full px-2 py-1 rounded-lg bg-[#0d0d0d] border border-white/10 text-[11px] text-[#b4b8bb] font-mono focus:border-[#e40a2d] focus:outline-none"
                />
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
                              level === "Fail" ? "border-rose-800 text-rose-300 bg-rose-950/60" : "border-emerald-800 text-emerald-300 bg-emerald-950/60"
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

        {/* Shade scales */}
        <section aria-labelledby="shades-heading" className="workshop-panel p-5 sm:p-6 rounded-2xl border border-white/10 mb-10 space-y-4">
          <div>
            <h2 id="shades-heading" className="text-sm font-bold text-white">
              Shade scales (50–950)
            </h2>
            <p className="text-xs text-[#878c8f]">Eleven steps per color, from near white to near black, made in OKLCH so the steps look even. Your color keeps its exact value at the step nearest its lightness. Click a shade to copy it.</p>
          </div>
          {colors.map((c, i) => {
            const { shades, baseStep } = shadeScale(c.hex);
            return (
              <div key={c.id} className="space-y-1">
                <div className="text-[11px] font-mono text-[#b4b8bb]">
                  {tokens[i]} <span className="text-[#878c8f]">· {c.hex} is {baseStep}</span>
                </div>
                <div className="grid grid-cols-11 gap-1" data-testid="shade-row">
                  {shades.map((s) => {
                    const shown = seen(s.hex);
                    const key = `${c.id}-${s.step}`;
                    return (
                      <button
                        key={s.step}
                        type="button"
                        onClick={() => void copy(s.hex, key)}
                        aria-label={`Copy ${tokens[i]}-${s.step}, ${s.hex}`}
                        title={`${tokens[i]}-${s.step} ${s.hex}`}
                        className={`h-12 sm:h-14 rounded-md flex flex-col items-start justify-end p-1 sm:p-1.5 cursor-pointer text-left ${s.step === baseStep ? "ring-2 ring-white/80" : ""}`}
                        style={{ backgroundColor: shown, color: inkOn(shown) }}
                      >
                        <span className="text-[10px] font-bold leading-none">{copied === key ? "✓" : s.step}</span>
                        <span className="hidden md:block text-[9px] font-mono leading-tight">{s.hex.slice(1)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </section>

        {/* Export */}
        {exportOpen && (
          <section id="palette-export" aria-labelledby="export-heading" className="p-5 sm:p-6 rounded-2xl workshop-panel border border-[#e40a2d]/60 space-y-4 shadow-2xl mb-12">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h2 id="export-heading" className="text-sm font-bold text-white">
                Export palette
              </h2>
              <button type="button" onClick={() => setExportOpen(false)} className="text-xs text-[#878c8f] hover:text-white cursor-pointer">
                Close &times;
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div role="tablist" aria-label="Export format" className="flex flex-wrap gap-2">
                {EXPORTS.map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    role="tab"
                    aria-selected={format === e.id}
                    aria-controls="export-code"
                    onClick={() => setFormat(e.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                      format === e.id ? "bg-[#e40a2d] border-[#e40a2d] text-white" : "bg-[#191919] border-white/12 text-[#b4b8bb] hover:text-white"
                    }`}
                  >
                    {e.label}
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-2 text-xs text-[#b4b8bb] cursor-pointer">
                <input type="checkbox" checked={withShades} onChange={(e) => setWithShades(e.target.checked)} className="w-4 h-4 accent-[#e40a2d]" />
                Include shades 50–950
              </label>
            </div>
            <pre id="export-code" role="tabpanel" aria-label={`${exportInfo.label} code`} tabIndex={0} className="p-4 rounded-xl bg-[#0d0d0d] border border-white/10 text-xs text-emerald-300 font-mono overflow-auto max-h-96">
              {code}
            </pre>
            <div className="flex flex-wrap gap-2">
              {(() => {
                const buildPaletteEmailPayload = async () => {
                  const cssCode = exportPalette(palette, "css", withShades);
                  const twCode = exportPalette(palette, "tailwind4", withShades);
                  const jsonCode = exportPalette(palette, "json", withShades);
                  const pngBlob = await palettePng(palette.map((p) => ({ token: p.name, hex: p.hex })), withShades);
                  const pngBase64 = await blobToEmailBase64(pngBlob);
                  return {
                    summaryNote: "Here is your color palette in CSS, Tailwind, and JSON formats along with your PNG swatch sheet.",
                    resultText: `/* CSS Variables */\n${cssCode}\n\n/* Tailwind v4 */\n${twCode}\n\n/* JSON */\n${jsonCode}`,
                    attachments: pngBase64
                      ? [{ filename: "palette.png", contentType: "image/png", base64: pngBase64 }]
                      : undefined,
                    resultFingerprint: `palette:${palette.map((p) => p.hex).join(",")}:${withShades}`,
                  };
                };
                return (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        void actionGate.runGated(
                          () => copy(code, "code"),
                          buildPaletteEmailPayload,
                          ["Copy CSS / Tailwind / JSON code", "Palette code + PNG swatch emailed to you"]
                        )
                      }
                      className="py-2 px-4 rounded-xl bg-[#e40a2d] hover:bg-[#ff1e42] text-white text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      {copied === "code" ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      <span>{copied === "code" ? "Copied" : "Copy code"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void actionGate.runGated(
                          () => download(new Blob([code], { type: format === "json" ? "application/json" : "text/plain" }), exportInfo.file),
                          buildPaletteEmailPayload,
                          [`Download ${exportInfo.file}`, "Palette code + PNG swatch emailed to you"]
                        )
                      }
                      className="py-2 px-4 rounded-xl bg-[#191919] hover:bg-[#222222] border border-white/12 text-white text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>Download {exportInfo.file}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void actionGate.runGated(
                          () => palettePng(palette.map((p) => ({ token: p.name, hex: p.hex })), withShades).then((b) => download(b, "palette.png")),
                          buildPaletteEmailPayload,
                          ["Download PNG swatch sheet", "Palette code + PNG swatch emailed to you"]
                        )
                      }
                      className="py-2 px-4 rounded-xl bg-[#191919] hover:bg-[#222222] border border-white/12 text-white text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <ImageIcon className="w-4 h-4" />
                      <span>Download PNG</span>
                    </button>
                  </>
                );
              })()}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
