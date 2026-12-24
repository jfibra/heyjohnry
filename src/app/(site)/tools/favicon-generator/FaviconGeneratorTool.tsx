"use client";

import type { ToolChromeProps } from "../ToolChrome";
import React, { useState, useRef, useEffect, useCallback } from "react";
import { Sparkles, Copy, Check, Download, UploadCloud, X } from "lucide-react";
import {
  FONTS,
  PACKAGE_FILES,
  buildIco,
  buildManifest,
  buildSvg,
  graphemes,
  htmlSnippet,
  textScale,
  type FontKey,
  type IconShape,
} from "@/lib/tools/favicon";
import { blobToEmailBase64, useActionGate } from "@/components/tools/ActionGate";
import type { ToolGateClientConfig } from "@/lib/gate/config";

type Source = "emoji" | "letters" | "image";
type Variant = "normal" | "apple" | "maskable";

const EMOJIS = ["⚡", "🚀", "🔥", "💡", "💎", "💻", "🌐", "🛠️", "🦄", "🎯", "🤖", "⭐"];
const MAX_UPLOAD = 5 * 1024 * 1024;
const UPLOAD_TYPES = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];

interface Upload {
  name: string;
  url: string;
  img: HTMLImageElement;
  /** The SVG source when the upload is an SVG (used as favicon.svg). */
  svgText: string | null;
}

function loadImg(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("This file couldn't be read as an image."));
    img.src = url;
  });
}

function canvasPng(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(async (blob) => {
      if (!blob) return reject(new Error("Your browser couldn't make a PNG."));
      resolve(new Uint8Array(await blob.arrayBuffer()));
    }, "image/png"),
  );
}

export default function FaviconGeneratorTool({ breadcrumb, heading, gate }: ToolChromeProps & { gate?: ToolGateClientConfig }) {
  const actionGate = useActionGate(gate);
  const [source, setSource] = useState<Source>("emoji");
  const [emoji, setEmoji] = useState("⚡");
  const [letters, setLetters] = useState("HJ");
  const [font, setFont] = useState<FontKey>("sans");
  const [bgColor, setBgColor] = useState("#3b82f6");
  const [transparent, setTransparent] = useState(false);
  const [fgColor, setFgColor] = useState("#ffffff");
  const [darkVariant, setDarkVariant] = useState(false);
  const [darkBg, setDarkBg] = useState("#1e293b");
  const [darkFg, setDarkFg] = useState("#ffffff");
  const [shape, setShape] = useState<IconShape>("rounded");
  const [padding, setPadding] = useState(10);
  const [upload, setUpload] = useState<Upload | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [siteName, setSiteName] = useState("My Website");
  const [copied, setCopied] = useState(false);
  const [zipping, setZipping] = useState(false);
  const [zipNote, setZipNote] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const tabLightRef = useRef<HTMLCanvasElement | null>(null);
  const tabDarkRef = useRef<HTMLCanvasElement | null>(null);
  const appleRef = useRef<HTMLCanvasElement | null>(null);
  const maskableRef = useRef<HTMLCanvasElement | null>(null);

  const text = source === "emoji" ? graphemes(emoji.trim())[0] ?? "" : graphemes(letters.trim()).slice(0, 3).join("");
  const hasContent = source === "image" ? Boolean(upload) : Boolean(text);
  // The SVG favicon: drawn from text, or the uploaded SVG itself. A photo has no SVG version.
  const hasSvg = source !== "image" || Boolean(upload?.svgText);

  /** Draws the icon at `size`. Apple and maskable icons are full squares (the OS applies its own mask). */
  const draw = useCallback(
    (canvas: HTMLCanvasElement, size: number, variant: Variant, dark = false) => {
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, size, size);
      const bg = dark && darkVariant ? darkBg : transparent ? null : bgColor;
      const fg = dark && darkVariant ? darkFg : fgColor;

      if (variant !== "normal") {
        // Home screens don't show transparency well: fill the square.
        ctx.fillStyle = bg ?? (transparent ? "#ffffff" : bgColor);
        ctx.fillRect(0, 0, size, size);
      } else if (bg) {
        ctx.fillStyle = bg;
        ctx.beginPath();
        if (shape === "circle") ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
        else if (shape === "rounded") ctx.roundRect(0, 0, size, size, size * 0.22);
        else ctx.rect(0, 0, size, size);
        ctx.fill();
      }

      // Maskable icons keep their content inside the central safe zone.
      const area = variant === "maskable" ? 0.62 : variant === "apple" ? 0.84 : 1;
      if (source === "image" && upload) {
        const box = size * area * (1 - (padding / 100) * 2);
        const w = upload.img.naturalWidth || 512;
        const h = upload.img.naturalHeight || 512;
        const scale = Math.min(box / w, box / h);
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(upload.img, (size - w * scale) / 2, (size - h * scale) / 2, w * scale, h * scale);
        return;
      }
      if (!text) return;
      const isEmoji = source === "emoji";
      let px = size * area * textScale(graphemes(text).length, isEmoji);
      const family = isEmoji ? "'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif" : FONTS[font].stack;
      ctx.font = `700 ${px}px ${family}`;
      const width = ctx.measureText(text).width;
      if (width > size * area * 0.86) {
        px *= (size * area * 0.86) / width;
        ctx.font = `700 ${px}px ${family}`;
      }
      ctx.fillStyle = fg;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, size / 2, size / 2 + size * (isEmoji ? 0.04 : 0.03));
    },
    [bgColor, darkBg, darkFg, darkVariant, fgColor, font, padding, shape, source, text, transparent, upload],
  );

  useEffect(() => {
    if (tabLightRef.current) draw(tabLightRef.current, 32, "normal");
    if (tabDarkRef.current) draw(tabDarkRef.current, 32, "normal", true);
    if (appleRef.current) draw(appleRef.current, 180, "apple");
    if (maskableRef.current) draw(maskableRef.current, 192, "maskable");
  }, [draw]);

  useEffect(() => () => {
    if (upload) URL.revokeObjectURL(upload.url);
  }, [upload]);

  const handleUpload = async (file: File | undefined) => {
    setUploadError(null);
    if (!file) return;
    if (!UPLOAD_TYPES.includes(file.type)) return setUploadError("Choose a PNG, JPG, WebP or SVG file.");
    if (file.size > MAX_UPLOAD) return setUploadError("That file is over 5 MB. Choose a smaller image.");
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImg(url);
      const svgText = file.type === "image/svg+xml" ? await file.text() : null;
      setUpload({ name: file.name, url, img, svgText });
      setSource("image");
    } catch (err) {
      URL.revokeObjectURL(url);
      setUploadError(err instanceof Error ? err.message : "This file couldn't be read.");
    }
  };

  const svg = hasSvg
    ? source === "image"
      ? upload?.svgText ?? ""
      : buildSvg({
          text,
          isEmoji: source === "emoji",
          font,
          shape,
          light: { background: transparent ? null : bgColor, foreground: fgColor },
          dark: darkVariant ? { background: darkBg, foreground: darkFg } : { background: transparent ? null : bgColor, foreground: fgColor },
        })
    : "";

  const snippet = htmlSnippet(hasSvg);

  const handleCopyCode = () => {
    navigator.clipboard.writeText(snippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const buildAndDownloadZip = async (): Promise<Blob | null> => {
    if (!hasContent) return null;
    setZipping(true);
    setZipNote(null);
    try {
      const png = async (size: number, variant: Variant) => {
        const c = document.createElement("canvas");
        draw(c, size, variant);
        return canvasPng(c);
      };
      const [ico16, ico32, ico48, apple, i192, i512, mask512] = await Promise.all([
        png(16, "normal"),
        png(32, "normal"),
        png(48, "normal"),
        png(180, "apple"),
        png(192, "normal"),
        png(512, "normal"),
        png(512, "maskable"),
      ]);
      const { zipSync, strToU8 } = await import("fflate");
      const files: Record<string, Uint8Array> = {
        "favicon.ico": buildIco([
          { size: 16, png: ico16 },
          { size: 32, png: ico32 },
          { size: 48, png: ico48 },
        ]),
        "apple-touch-icon.png": apple,
        "icon-192.png": i192,
        "icon-512.png": i512,
        "icon-512-maskable.png": mask512,
        "site.webmanifest": strToU8(
          buildManifest({ name: siteName, themeColor: transparent ? "#ffffff" : bgColor, backgroundColor: transparent ? "#ffffff" : bgColor }),
        ),
        "README.txt": strToU8(
          [
            "Your favicon package, made with the free Favicon Generator at heyjohnry.com/tools/favicon-generator",
            "",
            "1. Put these files in the root of your website (next to index.html, or in public/ for Next.js, Vite and similar).",
            "2. Paste these tags inside <head>:",
            "",
            snippet,
            "",
            hasSvg ? "favicon.svg changes color with the browser's dark mode." : "A photo has no SVG version, so favicon.svg isn't included.",
            "",
          ].join("\n"),
        ),
      };
      if (hasSvg) files["favicon.svg"] = strToU8(svg);
      const ordered = Object.fromEntries(PACKAGE_FILES.filter((f) => files[f]).map((f) => [f, files[f]]));
      const zip = zipSync(ordered, { level: 6 });
      const zipBlob = new Blob([zip as BlobPart], { type: "application/zip" });
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "favicon-package.zip";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setZipNote(`Downloaded favicon-package.zip with ${Object.keys(ordered).length} files.`);
      return zipBlob;
    } catch (err) {
      setZipNote(err instanceof Error ? err.message : "The ZIP couldn't be made.");
      return null;
    } finally {
      setZipping(false);
    }
  };

  const handleZip = async () => {
    if (!hasContent) return;
    if (actionGate.isRequired && !actionGate.unlocked) {
      await actionGate.runGated(
        async () => {
          const zipBlob = await buildAndDownloadZip();
          if (zipBlob) {
            const base64 = await blobToEmailBase64(zipBlob);
            void actionGate.sendViaCookie(() => ({
              summaryNote: "Here is your complete favicon package (ICO, Apple Touch Icon, 192/512 PNGs, manifest, and HTML tags).",
              resultText: snippet,
              attachments: base64 ? [{ filename: "favicon-package.zip", contentType: "application/zip", base64 }] : undefined,
              resultFingerprint: `favicon:${source}:${text}:${bgColor}:${fgColor}`,
            }));
          }
        },
        () => ({ sendEmail: false }),
        ["Download favicon-package.zip (ICO, PNGs, manifest)", "ZIP package & HTML tags emailed to you"]
      );
      return;
    }
    const zipBlob = await buildAndDownloadZip();
    if (zipBlob && gate && gate.mode !== "off") {
      const base64 = await blobToEmailBase64(zipBlob);
      void actionGate.sendViaCookie(() => ({
        summaryNote: "Here is your complete favicon package (ICO, Apple Touch Icon, 192/512 PNGs, manifest, and HTML tags).",
        resultText: snippet,
        attachments: base64 ? [{ filename: "favicon-package.zip", contentType: "application/zip", base64 }] : undefined,
        resultFingerprint: `favicon:${source}:${text}:${bgColor}:${fgColor}`,
      }));
    }
  };

  const segment = (active: boolean) =>
    `px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
      active ? "bg-[#e40a2d] text-white border-[#e40a2d]" : "bg-[#191919] text-[#b4b8bb] border-white/10 hover:text-white"
    }`;
  const fieldLabel = "block text-xs font-semibold text-[#b4b8bb] mb-1";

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
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-yellow-950/60 border border-yellow-800/80 text-yellow-400 text-xs font-semibold mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Multi-Resolution Icon Suite</span>
          </div>
          {heading}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Controls */}
          <div className="lg:col-span-6 workshop-panel p-6 sm:p-8 rounded-2xl border border-white/10 space-y-6">
            <div>
              <div id="favicon-source-label" className="block text-xs font-bold text-[#b4b8bb] uppercase tracking-wider mb-2">
                Make it from
              </div>
              <div role="group" aria-labelledby="favicon-source-label" className="flex flex-wrap gap-2">
                {(
                  [
                    ["emoji", "Emoji"],
                    ["letters", "Letters"],
                    ["image", "Your image"],
                  ] as const
                ).map(([key, label]) => (
                  <button key={key} type="button" aria-pressed={source === key} onClick={() => setSource(key)} className={segment(source === key)}>
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {source === "emoji" && (
              <div className="space-y-4">
                <div role="group" aria-label="Emoji" className="flex flex-wrap gap-2">
                  {EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      aria-pressed={emoji === em}
                      aria-label={`Use ${em}`}
                      onClick={() => setEmoji(em)}
                      className={`w-10 h-10 rounded-xl text-lg flex items-center justify-center border transition-all cursor-pointer ${
                        emoji === em ? "bg-[#e40a2d] border-[#e40a2d] scale-110 shadow-md" : "bg-[#191919] border-white/10 hover:border-white/12"
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
                <div>
                  <label htmlFor="favicon-char" className={fieldLabel}>
                    Or type or paste any emoji
                  </label>
                  <input
                    id="favicon-char"
                    type="text"
                    value={emoji}
                    onChange={(e) => setEmoji(graphemes(e.target.value.trim()).slice(-1)[0] ?? "")}
                    className="w-20 px-3 py-2 text-center text-lg rounded-xl bg-[#191919] border border-white/12 text-white focus:border-[#e40a2d] focus:outline-none"
                  />
                </div>
              </div>
            )}

            {source === "letters" && (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="favicon-letters" className={fieldLabel}>
                    1 to 3 letters
                  </label>
                  <input
                    id="favicon-letters"
                    type="text"
                    value={letters}
                    onChange={(e) => setLetters(graphemes(e.target.value).slice(0, 3).join(""))}
                    className="w-full px-3 py-2 text-lg font-bold rounded-xl bg-[#191919] border border-white/12 text-white focus:border-[#e40a2d] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="favicon-font" className={fieldLabel}>
                    Font
                  </label>
                  <select
                    id="favicon-font"
                    value={font}
                    onChange={(e) => setFont(e.target.value as FontKey)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#191919] border border-white/12 text-sm text-white focus:border-[#e40a2d] focus:outline-none"
                  >
                    {(Object.keys(FONTS) as FontKey[]).map((k) => (
                      <option key={k} value={k}>
                        {FONTS[k].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="favicon-fg" className={fieldLabel}>
                    Letter color
                  </label>
                  <div className="flex items-center gap-2">
                    <input id="favicon-fg" type="color" value={fgColor} onChange={(e) => setFgColor(e.target.value)} className="w-8 h-8 rounded-lg bg-transparent border-0 cursor-pointer" />
                    <span className="text-xs text-[#b4b8bb] font-mono">{fgColor}</span>
                  </div>
                </div>
              </div>
            )}

            {source === "image" && (
              <div className="space-y-3">
                <input
                  ref={fileRef}
                  type="file"
                  accept={UPLOAD_TYPES.join(",")}
                  className="hidden"
                  onChange={(e) => {
                    void handleUpload(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="w-full py-6 rounded-xl border-2 border-dashed border-white/12 hover:border-[#e40a2d]/60 text-xs text-[#b4b8bb] hover:text-white flex flex-col items-center gap-2 cursor-pointer transition-colors"
                >
                  <UploadCloud className="w-6 h-6 text-[#e40a2d]" aria-hidden="true" />
                  {upload ? `Using ${upload.name}. Choose another` : "Choose a logo or image (PNG, JPG, WebP or SVG, up to 5 MB)"}
                </button>
                {upload && (
                  <button type="button" onClick={() => setUpload(null)} className="text-xs text-[#b4b8bb] hover:text-white flex items-center gap-1 cursor-pointer">
                    <X className="w-3.5 h-3.5" aria-hidden="true" /> Remove image
                  </button>
                )}
                <p className="text-xs text-[#878c8f]" aria-live="polite">
                  {uploadError ? <span className="text-rose-300 font-semibold">{uploadError}</span> : "Your image stays in your browser. A square image works best."}
                </p>
                <label className="flex items-center gap-3 text-xs text-[#b4b8bb]">
                  <span className="shrink-0">Padding</span>
                  <input type="range" min="0" max="30" value={padding} onChange={(e) => setPadding(Number(e.target.value))} className="w-full accent-[#e40a2d]" />
                  <span className="font-mono w-10 text-right">{padding}%</span>
                </label>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4 pt-2 border-t border-white/10">
              <div className="pt-4">
                <label htmlFor="favicon-bg" className={fieldLabel}>
                  Background
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="favicon-bg"
                    type="color"
                    value={bgColor}
                    disabled={transparent}
                    onChange={(e) => setBgColor(e.target.value)}
                    className="w-8 h-8 rounded-lg bg-transparent border-0 cursor-pointer disabled:opacity-40"
                  />
                  <label className="flex items-center gap-1.5 text-xs text-[#b4b8bb] cursor-pointer">
                    <input type="checkbox" checked={transparent} onChange={(e) => setTransparent(e.target.checked)} className="accent-[#e40a2d] w-4 h-4" />
                    Transparent
                  </label>
                </div>
              </div>

              <div className="pt-4">
                <div id="favicon-radius-label" className={fieldLabel}>
                  Shape
                </div>
                <div role="group" aria-labelledby="favicon-radius-label" className="flex items-center gap-1.5">
                  {(["rounded", "circle", "square"] as const).map((s) => (
                    <button key={s} type="button" aria-pressed={shape === s} onClick={() => setShape(s)} className={`${segment(shape === s)} capitalize`}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {source !== "image" && (
              <div className="space-y-3">
                <label className="flex items-center gap-2 text-xs text-[#b4b8bb] cursor-pointer">
                  <input type="checkbox" checked={darkVariant} onChange={(e) => setDarkVariant(e.target.checked)} className="accent-[#e40a2d] w-4 h-4" />
                  Different colors in dark mode (used by favicon.svg)
                </label>
                {darkVariant && (
                  <div className="flex flex-wrap gap-6">
                    <label className="flex items-center gap-2 text-xs text-[#b4b8bb]">
                      <input type="color" value={darkBg} onChange={(e) => setDarkBg(e.target.value)} className="w-8 h-8 rounded-lg bg-transparent border-0 cursor-pointer" />
                      Dark background
                    </label>
                    {source === "letters" && (
                      <label className="flex items-center gap-2 text-xs text-[#b4b8bb]">
                        <input type="color" value={darkFg} onChange={(e) => setDarkFg(e.target.value)} className="w-8 h-8 rounded-lg bg-transparent border-0 cursor-pointer" />
                        Dark letter color
                      </label>
                    )}
                  </div>
                )}
              </div>
            )}

            <div>
              <label htmlFor="favicon-site-name" className={fieldLabel}>
                Site name (for the home screen)
              </label>
              <input
                id="favicon-site-name"
                type="text"
                value={siteName}
                maxLength={60}
                onChange={(e) => setSiteName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#191919] border border-white/12 text-sm text-white focus:border-[#e40a2d] focus:outline-none"
              />
            </div>
          </div>

          {/* Previews & download */}
          <div className="lg:col-span-6 workshop-panel p-6 sm:p-8 rounded-2xl border border-white/10 space-y-6">
            <div className="text-xs font-bold text-[#878c8f] uppercase tracking-wider">Preview</div>

            {/* Browser tabs, light and dark */}
            <div className="space-y-2">
              {(
                [
                  ["Light browser tab", tabLightRef, "bg-[#e8eaed]", "bg-white text-[#202124]"],
                  ["Dark browser tab", tabDarkRef, "bg-[#202124]", "bg-[#35363a] text-[#e8eaed]"],
                ] as const
              ).map(([label, ref, bar, tab]) => (
                <div key={label} className={`rounded-xl p-2 pb-0 ${bar}`}>
                  <div className={`w-56 max-w-full rounded-t-lg px-3 py-2 flex items-center gap-2 text-xs ${tab}`}>
                    <canvas ref={ref} role="img" aria-label={`${label} with your favicon`} className="w-4 h-4 shrink-0" />
                    <span className="truncate">{siteName || "My Website"}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Phone home screens */}
            <div className="rounded-2xl bg-gradient-to-br from-indigo-900 via-purple-900 to-rose-900 p-5 flex items-start justify-center gap-10">
              <div className="flex flex-col items-center gap-1.5">
                <canvas ref={appleRef} role="img" aria-label="iPhone home screen icon" className="w-14 h-14 rounded-[13px] shadow-lg" />
                <span className="text-[11px] text-white max-w-16 truncate">{siteName || "My Website"}</span>
                <span className="text-[10px] text-white/70">iPhone</span>
              </div>
              <div className="flex flex-col items-center gap-1.5">
                <canvas ref={maskableRef} role="img" aria-label="Android home screen icon" className="w-14 h-14 rounded-full shadow-lg" />
                <span className="text-[11px] text-white max-w-16 truncate">{siteName || "My Website"}</span>
                <span className="text-[10px] text-white/70">Android</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleZip}
              disabled={!hasContent || zipping}
              className="w-full py-3.5 px-4 rounded-xl bg-[#e40a2d] hover:bg-[#ff1e42] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              {zipping ? "Making the ZIP…" : "Download favicon package (.zip)"}
            </button>
            <div className="text-xs text-[#878c8f] space-y-1">
              <p aria-live="polite" className={zipNote ? "text-emerald-300" : ""}>
                {zipNote ??
                  (hasContent
                    ? `Includes favicon.ico (16, 32 and 48 px)${hasSvg ? ", favicon.svg with a dark-mode variant" : ""}, apple-touch-icon.png (180), icon-192.png, icon-512.png, a maskable icon-512 and site.webmanifest.`
                    : source === "image"
                      ? "Choose an image first."
                      : "Type at least one character first.")}
              </p>
              {source === "image" && upload && !upload.svgText && <p>A photo or PNG has no SVG version, so favicon.svg isn&apos;t included. Upload an SVG logo to get one.</p>}
            </div>

            {/* HTML Snippet */}
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#878c8f] uppercase font-mono">Paste inside &lt;head&gt;</span>
                <button type="button" onClick={handleCopyCode} className="text-[#ff4d6a] hover:text-white font-semibold flex items-center gap-1 cursor-pointer">
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? "Copied" : "Copy Code"}</span>
                </button>
              </div>
              <pre className="p-3.5 rounded-xl bg-[#0d0d0d] border border-white/10 text-[11px] text-emerald-300 font-mono overflow-auto">{snippet}</pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
