"use client";

import type { ToolChromeProps } from "../ToolChrome";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, Download, FileArchive, ImagePlus, Sparkles, TriangleAlert, X } from "lucide-react";
import { RadioCards, Tabs, ColorField, Slider, ResetLink, labelClass, inputClass, groupTitle, focusRing } from "../qr-code-generator/ui";
import SharePreviews from "./SharePreviews";
import { FONT_FAMILY } from "./fonts";
import { FONTS, SYSTEM_SANS, fontInfo, type FontId } from "@/lib/tools/og/fonts";
import { SIZES, fileName, sizeInfo, type SizeId, type SocialSize } from "@/lib/tools/og/sizes";
import { TEMPLATES, renderCard, templateInfo, textContrast, type CardColors, type CardImage, type CardSpec, type TemplateId } from "@/lib/tools/og/render";
import { buildMetaTags, hostOf } from "@/lib/tools/og/meta-tags";
import { loadImage } from "@/lib/tools/encode-image";
import { blobToEmailBase64, useActionGate } from "@/components/tools/ActionGate";
import type { ToolGateClientConfig } from "@/lib/gate/config";

type Tab = "text" | "design" | "images";
type Format = "png" | "jpg";
interface Upload {
  name: string;
  image: CardImage;
}

const MAX_UPLOAD = 30 * 1024 * 1024;
const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
/** Thumbnails use system fonts in the template's style, so the picker downloads nothing. */
const THUMB_FONT: Record<string, string> = { Serif: "Georgia, 'Times New Roman', serif", Monospace: MONO, Handwriting: "cursive" };

async function readUpload(file: File | undefined): Promise<Upload | null> {
  if (!file) return null;
  if (!file.type.startsWith("image/")) throw new Error(`${file.name} is not an image. Use PNG, JPG, WebP, SVG, GIF or AVIF.`);
  if (file.size > MAX_UPLOAD) throw new Error(`${file.name} is larger than 30 MB.`);
  const img = await loadImage(file);
  return { name: file.name, image: { source: img, width: img.naturalWidth || 512, height: img.naturalHeight || 512 } };
}

function canvasBlob(canvas: HTMLCanvasElement, format: Format): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not make the image."))), format === "jpg" ? "image/jpeg" : "image/png", 0.92),
  );
}

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const cleanDomain = (d: string) => d.trim().replace(/^https?:\/\//i, "").replace(/\/.*$/, "");

export default function OgImageGeneratorTool({ breadcrumb, heading, gate }: ToolChromeProps & { gate?: ToolGateClientConfig }) {
  const actionGate = useActionGate(gate);
  const [title, setTitle] = useState("Building Modern Web Apps with Next.js & Supabase");
  const [tagline, setTagline] = useState("A comprehensive architectural guide by Johnry Fibra");
  const [category, setCategory] = useState("Engineering");
  const [domain, setDomain] = useState("heyjohnry.com");
  // Name in the bottom-left corner of the card; yours, not this site's.
  const [brand, setBrand] = useState("HeyJohnry");

  const [tab, setTab] = useState<Tab>("text");
  const [templateId, setTemplateId] = useState<TemplateId>("glow");
  const [colors, setColors] = useState<CardColors>(TEMPLATES[0].colors);
  const [titleFontId, setTitleFontId] = useState<FontId>(TEMPLATES[0].titleFont);
  const [bodyFontId, setBodyFontId] = useState<FontId>(TEMPLATES[0].bodyFont);
  const [overlay, setOverlay] = useState(Math.round(TEMPLATES[0].overlay * 100));
  const [sizeId, setSizeId] = useState<SizeId>("og");
  const [format, setFormat] = useState<Format>("png");
  const [background, setBackground] = useState<Upload | null>(null);
  const [logo, setLogo] = useState<Upload | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [metaTitle, setMetaTitle] = useState("");
  const [metaDescription, setMetaDescription] = useState("");
  const [pageUrl, setPageUrl] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [handle, setHandle] = useState("");
  const [metaTab, setMetaTab] = useState<"html" | "next">("html");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  const [fontsLoaded, setFontsLoaded] = useState(0);
  const [preview, setPreview] = useState<string | null>(null);
  const [thumbs, setThumbs] = useState<Partial<Record<TemplateId, string>>>({});

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgInput = useRef<HTMLInputElement | null>(null);
  const logoInput = useRef<HTMLInputElement | null>(null);
  /** Index of the next template thumbnail to draw. */
  const thumbNext = useRef(0);

  const template = templateInfo(templateId);
  const size = sizeInfo(sizeId);

  const specFor = useMemo(() => {
    const tf = fontInfo(titleFontId);
    const bf = fontInfo(bodyFontId);
    return (s: SocialSize): CardSpec => ({
      width: s.width,
      height: s.height,
      template: templateId,
      colors,
      titleFont: { family: FONT_FAMILY[titleFontId], regular: tf.regular, bold: tf.bold },
      bodyFont: { family: FONT_FAMILY[bodyFontId], regular: bf.regular, bold: bf.bold },
      title,
      subtitle: tagline,
      category,
      brand,
      domain,
      background: background?.image ?? null,
      overlay: overlay / 100,
      logo: logo?.image ?? null,
    });
  }, [templateId, colors, titleFontId, bodyFontId, title, tagline, category, brand, domain, background, overlay, logo]);

  // Web fonts download the first time they're chosen; draw again once they're in.
  useEffect(() => {
    let live = true;
    const loads = [titleFontId, bodyFontId]
      .filter((id) => id !== "system")
      .flatMap((id) => {
        const f = fontInfo(id);
        return [f.bold, f.regular].map((w) => document.fonts.load(`${w} 40px ${FONT_FAMILY[id]}`));
      });
    if (!loads.length) return;
    Promise.allSettled(loads).then(() => {
      if (live) setFontsLoaded((n) => n + 1);
    });
    return () => {
      live = false;
    };
  }, [titleFontId, bodyFontId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext("2d");
    if (ctx) renderCard(ctx, specFor(size));
    // Share previews use a copy of the image, made once typing pauses.
    const timer = window.setTimeout(() => {
      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        setPreview((old) => {
          if (old) URL.revokeObjectURL(old);
          return url;
        });
      }, "image/png");
    }, 350);
    return () => window.clearTimeout(timer);
  }, [specFor, size, fontsLoaded]);

  // Template thumbnails: drawn small, one per frame, and only once the Design
  // tab is open, so loading the page does none of this work.
  const designOpen = tab === "design";
  useEffect(() => {
    if (!designOpen || thumbNext.current >= TEMPLATES.length) return;
    let timer = 0;
    const next = () => {
      const t = TEMPLATES[thumbNext.current];
      if (!t) return;
      thumbNext.current += 1;
      const c = document.createElement("canvas");
      c.width = 240;
      c.height = 126;
      const ctx = c.getContext("2d");
      if (ctx) {
        ctx.scale(0.2, 0.2);
        const family = (id: FontId) => THUMB_FONT[fontInfo(id).group] ?? SYSTEM_SANS;
        renderCard(ctx, {
          width: 1200,
          height: 630,
          template: t.id,
          colors: t.colors,
          titleFont: { family: family(t.titleFont), regular: 400, bold: 700 },
          bodyFont: { family: family(t.bodyFont), regular: 400, bold: 700 },
          title: "Your headline goes here",
          subtitle: "A short line about the page",
          category: "Category",
          brand: "Brand",
          domain: "example.com",
          background: null,
          overlay: t.overlay,
          logo: null,
        });
        const url = c.toDataURL("image/png");
        setThumbs((m) => ({ ...m, [t.id]: url }));
      }
      timer = window.setTimeout(next, 16);
    };
    timer = window.setTimeout(next, 0);
    return () => window.clearTimeout(timer);
  }, [designOpen]);

  const chooseTemplate = (id: TemplateId) => {
    const t = templateInfo(id);
    setTemplateId(id);
    setColors(t.colors);
    setTitleFontId(t.titleFont);
    setBodyFontId(t.bodyFont);
    setOverlay(Math.round(t.overlay * 100));
  };

  const upload = async (file: File | undefined, set: (u: Upload | null) => void) => {
    setUploadError(null);
    try {
      const u = await readUpload(file);
      if (u) set(u);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "This file could not be read as an image.");
    }
  };

  const download = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const blob = await canvasBlob(canvas, format);
    const fname = fileName(size, format);
    await actionGate.runGated(
      () => save(blob, fname),
      async () => {
        const base64 = await blobToEmailBase64(blob);
        return {
          summaryNote: `Here is your generated ${size.width}×${size.height} Open Graph image (${fname}).`,
          attachments: base64 ? [{ filename: fname, contentType: format === "jpg" ? "image/jpeg" : "image/png", base64 }] : undefined,
          resultFingerprint: `og:${size.id}:${format}:${title.slice(0, 60)}`,
        };
      },
      [`Download ${fname}`, "PNG/JPG copy emailed to you"]
    );
  };

  const downloadAll = async () => {
    const runZip = async () => {
      setBusy(true);
      try {
        const files: Record<string, Uint8Array> = {};
        for (const s of SIZES) {
          const c = document.createElement("canvas");
          c.width = s.width;
          c.height = s.height;
          const ctx = c.getContext("2d");
          if (!ctx) continue;
          renderCard(ctx, specFor(s));
          files[fileName(s, format)] = new Uint8Array(await (await canvasBlob(c, format)).arrayBuffer());
        }
        const { zipSync } = await import("fflate");
        const zipBlob = new Blob([zipSync(files, { level: 0 }) as BlobPart], { type: "application/zip" });
        save(zipBlob, "social-images.zip");
        return zipBlob;
      } finally {
        setBusy(false);
      }
    };

    if (actionGate.isRequired && !actionGate.unlocked) {
      await actionGate.runGated(
        async () => {
          const zipBlob = await runZip();
          const base64 = await blobToEmailBase64(zipBlob);
          void actionGate.sendViaCookie(() => ({
            summaryNote: "Here is your social-images.zip bundle with every platform size.",
            attachments: base64 ? [{ filename: "social-images.zip", contentType: "application/zip", base64 }] : undefined,
            resultFingerprint: `og-zip:${format}:${title.slice(0, 60)}`,
          }));
        },
        () => ({ sendEmail: false }),
        ["Download all social image sizes (ZIP)", "ZIP copy emailed to you (when under 2 MB)"]
      );
      return;
    }

    const zipBlob = await runZip();
    if (gate && gate.mode !== "off") {
      const base64 = await blobToEmailBase64(zipBlob);
      void actionGate.sendViaCookie(() => ({
        summaryNote: "Here is your social-images.zip bundle with every platform size.",
        attachments: base64 ? [{ filename: "social-images.zip", contentType: "application/zip", base64 }] : undefined,
        resultFingerprint: `og-zip:${format}:${title.slice(0, 60)}`,
      }));
    }
  };

  // Meta tags and share previews
  const site = cleanDomain(domain) || "example.com";
  const effTitle = metaTitle.trim() || title;
  const effDescription = metaDescription.trim() || tagline;
  const effPageUrl = pageUrl.trim() || `https://${site}/`;
  const effImageUrl = imageUrl.trim() || `https://${site}/${fileName(size, format)}`;
  const meta = buildMetaTags({
    title: effTitle,
    description: effDescription,
    pageUrl: effPageUrl,
    imageUrl: effImageUrl,
    width: size.width,
    height: size.height,
    siteName: brand,
    handle,
    alt: title,
  });
  const code = metaTab === "html" ? meta.html : meta.next;
  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const contrast = textContrast(templateId, colors);
  const tall = size.height > size.width;
  const grouped = ["Sans serif", "Serif", "Display", "Monospace", "Handwriting"].map((g) => ({ g, fonts: FONTS.filter((f) => f.group === g) }));
  const fontSelect = (id: string, labelText: string, value: FontId, onChange: (v: FontId) => void) => (
    <div>
      <label htmlFor={id} className={labelClass}>
        {labelText}
      </label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value as FontId)} className={`${inputClass} cursor-pointer`}>
        {grouped.map(({ g, fonts }) => (
          <optgroup key={g} label={g}>
            {fonts.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </div>
  );

  const uploadRow = (kind: "background" | "logo") => {
    const current = kind === "background" ? background : logo;
    const set = kind === "background" ? setBackground : setLogo;
    const input = kind === "background" ? bgInput : logoInput;
    const noun = kind === "background" ? "background image" : "logo";
    return (
      <div className="space-y-2">
        <div className={groupTitle}>{kind === "background" ? "Background image" : "Logo"}</div>
        <input
          ref={input}
          type="file"
          accept="image/png, image/jpeg, image/webp, image/gif, image/svg+xml, image/avif"
          className="hidden"
          aria-label={`Upload a ${noun}`}
          data-testid={`${kind}-input`}
          onChange={(e) => {
            void upload(e.target.files?.[0], set);
            e.target.value = "";
          }}
        />
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => input.current?.click()}
            className={`py-2.5 px-4 rounded-xl bg-[#191919] hover:bg-[#222222] border border-white/12 hover:border-[#e40a2d]/60 text-white text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer ${focusRing}`}
          >
            <ImagePlus className="w-4 h-4 text-[#e40a2d]" />
            <span>{current ? `Replace ${noun}` : `Add a ${noun}`}</span>
          </button>
          {current && (
            <>
              <span className="text-xs text-[#b4b8bb] truncate max-w-[12rem]" data-testid={`${kind}-name`}>
                {current.name}
              </span>
              <button
                type="button"
                onClick={() => set(null)}
                aria-label={`Remove the ${noun}`}
                className={`p-1.5 rounded-lg bg-[#222222] hover:bg-slate-700 text-[#b4b8bb] hover:text-white cursor-pointer ${focusRing}`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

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
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#e40a2d]/15 border border-[#e40a2d]/40 text-[#f52b47] text-xs font-semibold mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Share images for Facebook, X, LinkedIn and Pinterest</span>
          </div>
          {heading}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Controls */}
          <div className="lg:col-span-5 workshop-panel p-5 sm:p-6 rounded-2xl border border-white/10 space-y-5 order-2 lg:order-1">
            <Tabs
              label="Image settings"
              idPrefix="og"
              columns="grid-cols-3"
              tabs={[
                { id: "text", label: "Text" },
                { id: "design", label: "Design" },
                { id: "images", label: "Images" },
              ]}
              value={tab}
              onChange={setTab}
            />

            <div role="tabpanel" id="og-panel-text" aria-labelledby="og-tab-text" hidden={tab !== "text"} tabIndex={0} className="space-y-4 focus-visible:outline-none">
              <div>
                <label htmlFor="og-title" className={labelClass}>
                  Headline
                </label>
                <textarea id="og-title" rows={2} value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label htmlFor="og-subtitle" className={labelClass}>
                  Subtitle or author
                </label>
                <input id="og-subtitle" type="text" value={tagline} onChange={(e) => setTagline(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label htmlFor="og-brand" className={labelClass}>
                  Brand name
                </label>
                <input id="og-brand" type="text" value={brand} maxLength={40} onChange={(e) => setBrand(e.target.value)} className={inputClass} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="og-category" className={labelClass}>
                    Category label
                  </label>
                  <input id="og-category" type="text" value={category} onChange={(e) => setCategory(e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label htmlFor="og-domain" className={labelClass}>
                    Website domain
                  </label>
                  <input id="og-domain" type="text" value={domain} onChange={(e) => setDomain(e.target.value)} className={`${inputClass} font-mono`} />
                </div>
              </div>
              <p className="text-[11px] text-[#878c8f]">Leave a field empty to leave it off the image. Long headlines shrink to fit and stop at the template&apos;s line limit with &ldquo;…&rdquo;.</p>
            </div>

            <div role="tabpanel" id="og-panel-design" aria-labelledby="og-tab-design" hidden={tab !== "design"} tabIndex={0} className="space-y-5 focus-visible:outline-none">
              <RadioCards
                label="Template"
                options={TEMPLATES.map((t) => ({
                  value: t.id,
                  label: t.label,
                  sample: thumbs[t.id] ? (
                    // eslint-disable-next-line @next/next/no-img-element -- a generated data: PNG thumbnail
                    <img src={thumbs[t.id]} alt={`${t.label} template preview`} width={240} height={126} className="w-full h-auto rounded-md" />
                  ) : (
                    <span className="block w-full aspect-[240/126] rounded-md" style={{ background: `linear-gradient(135deg, ${t.colors.bg}, ${t.colors.bg2})` }} />
                  ),
                }))}
                value={templateId}
                onChange={chooseTemplate}
                columns="grid-cols-2 sm:grid-cols-3"
              />
              <p className="text-[11px] text-[#878c8f] -mt-2">{template.hint} Choosing a template sets its colors and fonts; change them below.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {fontSelect("og-title-font", "Headline font", titleFontId, setTitleFontId)}
                {fontSelect("og-body-font", "Text font", bodyFontId, setBodyFontId)}
              </div>
              <p className="text-[11px] text-[#878c8f] -mt-2">Google Fonts, served from this site and downloaded only when you choose one.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <ColorField label="Background" value={colors.bg} onChange={(bg) => setColors((c) => ({ ...c, bg }))} />
                {template.bg2 && <ColorField label={template.bg2} value={colors.bg2} onChange={(bg2) => setColors((c) => ({ ...c, bg2 }))} />}
                <ColorField label="Text" value={colors.text} onChange={(text) => setColors((c) => ({ ...c, text }))} />
                <ColorField label="Accent" value={colors.accent} onChange={(accent) => setColors((c) => ({ ...c, accent }))} />
              </div>
              {contrast < 4.5 && (
                <p role="status" data-testid="contrast-warning" className="flex gap-2 text-xs p-3 rounded-xl border border-amber-700/70 bg-amber-950/40 text-amber-200">
                  <TriangleAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Text contrast is {contrast.toFixed(2)}:1, which is hard to read in a small preview. Aim for 4.5:1 or more.</span>
                </p>
              )}
              <ResetLink
                onClick={() => {
                  setColors(template.colors);
                  setTitleFontId(template.titleFont);
                  setBodyFontId(template.bodyFont);
                }}
              >
                Reset colors and fonts to the template&apos;s
              </ResetLink>
            </div>

            <div role="tabpanel" id="og-panel-images" aria-labelledby="og-tab-images" hidden={tab !== "images"} tabIndex={0} className="space-y-5 focus-visible:outline-none">
              {uploadRow("background")}
              {(background || templateId === "photo") && (
                <Slider
                  label={templateId === "photo" ? "Shade behind the text" : "Background color over the photo"}
                  value={overlay}
                  min={0}
                  max={95}
                  step={5}
                  unit="%"
                  onChange={setOverlay}
                  hint={<p className="text-[11px] text-[#878c8f] mt-1">More shade makes the text easier to read on a busy photo.</p>}
                />
              )}
              {uploadRow("logo")}
              {uploadError && (
                <p role="alert" className="text-xs text-rose-300 font-semibold">
                  {uploadError}
                </p>
              )}
              <p className="text-[11px] text-[#878c8f]">
                Images are read in your browser and never uploaded. The Split template shows the background image in its side panel, or your logo when there is no photo. Transparent PNG or SVG logos look best.
              </p>
            </div>
          </div>

          {/* Preview and download */}
          <div className="lg:col-span-7 lg:sticky lg:top-24 workshop-panel p-5 sm:p-6 rounded-2xl border border-white/10 space-y-4 order-1 lg:order-2">
            <RadioCards
              label="Size"
              options={SIZES.map((s) => ({ value: s.id, label: `${s.label} ${s.width}×${s.height}` }))}
              value={sizeId}
              onChange={setSizeId}
              columns="grid-cols-2 sm:grid-cols-4"
              size="sm"
            />
            <p className="text-[11px] text-[#878c8f] -mt-2">{size.use}.</p>
            <div className="p-2 rounded-xl bg-[#0d0d0d] border border-white/10 overflow-hidden shadow-2xl">
              <canvas
                ref={canvasRef}
                width={size.width}
                height={size.height}
                role="img"
                aria-label={`Preview of the ${size.width}×${size.height} image: ${title}`}
                className={`block mx-auto rounded-lg ${tall ? "h-auto w-auto max-w-full max-h-[70vh]" : "w-full h-auto"}`}
              />
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <div className="w-40">
                <RadioCards
                  label="Format"
                  options={[
                    { value: "png", label: "PNG" },
                    { value: "jpg", label: "JPG" },
                  ]}
                  value={format}
                  onChange={setFormat}
                  columns="grid-cols-2"
                  size="sm"
                />
              </div>
              <button
                type="button"
                onClick={() => void download()}
                className={`flex-1 min-w-[12rem] py-3 px-4 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-lg shadow-purple-600/30 transition-all cursor-pointer ${focusRing}`}
              >
                <Download className="w-4 h-4" />
                <span>
                  Download {size.width}×{size.height} {format.toUpperCase()}
                </span>
              </button>
              <button
                type="button"
                onClick={() => void downloadAll()}
                disabled={busy}
                className={`py-3 px-4 rounded-xl bg-[#191919] hover:bg-[#222222] border border-white/12 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 ${focusRing}`}
              >
                <FileArchive className="w-4 h-4 text-[#e40a2d]" />
                <span>{busy ? "Making ZIP…" : "All 4 sizes (ZIP)"}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Share previews */}
        <section aria-labelledby="og-previews-heading" className="mt-10 workshop-panel p-5 sm:p-6 rounded-2xl border border-white/10 space-y-5">
          <div>
            <h2 id="og-previews-heading" className="text-sm font-bold text-white">
              How your link will look when shared
            </h2>
            <p className="text-xs text-[#878c8f]">
              Approximate previews: each platform styles link cards its own way and changes them from time to time. Most show a 1.91:1 crop of og:image
              {sizeId !== "og" ? `, so your ${size.width}×${size.height} image is cropped here; use the 1200×630 size for og:image` : ""}.
            </p>
          </div>
          <SharePreviews image={preview} title={effTitle} description={effDescription} host={hostOf(effPageUrl)} siteName={brand} />
        </section>

        {/* Meta tags */}
        <section aria-labelledby="og-meta-heading" className="mt-8 workshop-panel p-5 sm:p-6 rounded-2xl border border-white/10 space-y-5 mb-12">
          <div>
            <h2 id="og-meta-heading" className="text-sm font-bold text-white">
              Meta tags for your page
            </h2>
            <p className="text-xs text-[#878c8f]">Upload the image to your site, put its address under Image URL, and paste the tags into your page&apos;s &lt;head&gt; (or the metadata export in Next.js).</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label htmlFor="og-meta-title" className={labelClass}>
                Page title
              </label>
              <input id="og-meta-title" type="text" value={metaTitle} placeholder={title} onChange={(e) => setMetaTitle(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="og-meta-description" className={labelClass}>
                Description
              </label>
              <input id="og-meta-description" type="text" value={metaDescription} placeholder={tagline} onChange={(e) => setMetaDescription(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="og-page-url" className={labelClass}>
                Page URL
              </label>
              <input id="og-page-url" type="url" inputMode="url" value={pageUrl} placeholder={`https://${site}/`} onChange={(e) => setPageUrl(e.target.value)} className={`${inputClass} font-mono`} />
            </div>
            <div>
              <label htmlFor="og-image-url" className={labelClass}>
                Image URL
              </label>
              <input id="og-image-url" type="url" inputMode="url" value={imageUrl} placeholder={`https://${site}/${fileName(size, format)}`} onChange={(e) => setImageUrl(e.target.value)} className={`${inputClass} font-mono`} />
            </div>
            <div>
              <label htmlFor="og-handle" className={labelClass}>
                X username (optional)
              </label>
              <input id="og-handle" type="text" value={handle} placeholder="@yourname" onChange={(e) => setHandle(e.target.value)} className={`${inputClass} font-mono`} />
            </div>
          </div>
          {sizeId === "pinterest" && <p className="text-xs text-amber-200">When people save a page to Pinterest, they choose from the images on the page, so add the pin there. For og:image, download the 1200×630 size.</p>}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="w-56">
              <Tabs
                label="Meta tag format"
                idPrefix="og-meta"
                columns="grid-cols-2"
                tabs={[
                  { id: "html", label: "HTML" },
                  { id: "next", label: "Next.js" },
                ]}
                value={metaTab}
                onChange={setMetaTab}
              />
            </div>
            <button
              type="button"
              onClick={() => void copyCode()}
              className={`py-2 px-4 rounded-xl bg-[#e40a2d] hover:bg-[#ff1e42] text-white text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer ${focusRing}`}
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? "Copied" : "Copy tags"}</span>
            </button>
          </div>
          {(["html", "next"] as const).map((id) => (
            <pre
              key={id}
              id={`og-meta-panel-${id}`}
              role="tabpanel"
              aria-labelledby={`og-meta-tab-${id}`}
              hidden={metaTab !== id}
              tabIndex={0}
              data-testid={`meta-${id}`}
              className="p-4 rounded-xl bg-[#0d0d0d] border border-white/10 text-xs text-emerald-300 font-mono overflow-auto max-h-96 whitespace-pre"
            >
              {id === "html" ? meta.html : meta.next}
            </pre>
          ))}
        </section>
      </div>
    </div>
  );
}
