"use client";

import React, { useRef, useState } from "react";
import { ArrowLeftRight, ImagePlus, LoaderCircle, ShieldCheck, Trash2, TriangleAlert } from "lucide-react";
import {
  DOT_LABELS,
  DOT_STYLES,
  MARKER_BORDER_LABELS,
  MARKER_BORDER_STYLES,
  MARKER_CENTER_LABELS,
  MARKER_CENTER_STYLES,
} from "@/lib/qr/shapes";
import { ICON_IDS, type IconId } from "@/lib/qr/icons";
import {
  CTA_PRESETS,
  ECC_LABELS,
  ECC_LEVELS,
  FRAME_FONTS,
  FRAME_FONT_LABELS,
  FRAME_LABELS,
  FRAME_STYLES,
  FRAME_TEXT_MAX,
  FRAME_TEXT_SIZES,
  FRAME_TEXT_SIZE_LABELS,
  IMAGE_BACKDROPS,
  TEMPLATES,
  TEMPLATE_IDS,
  type CenterImage,
  type ContrastReport,
  type Ecc,
  type Fill,
  type QrDesign,
  type TemplateId,
} from "@/lib/qr/style";
import { BackdropSample, DotSample, FrameSample, IconSample, MarkerBorderSample, MarkerCenterSample, TemplateSample, iconLabel } from "./samples";
import { ColorField, RadioCards, ResetLink, Slider, Toggle, focusRing, groupTitle, inputClass, labelClass } from "./ui";

/** Changes the design; `setting` names the change for analytics. */
export type DesignChange = (setting: string, value: string | number | boolean, next: (d: QrDesign) => QrDesign) => void;

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function StylePanel({
  design,
  change,
  template,
  onTemplate,
  hasImage,
  onReset,
}: {
  design: QrDesign;
  change: DesignChange;
  template: TemplateId | null;
  onTemplate: (id: TemplateId) => void;
  hasImage: boolean;
  onReset: () => void;
}) {
  return (
    <div className="space-y-6">
      <RadioCards
        label="Templates"
        name="Template"
        columns="grid-cols-4"
        size="sm"
        options={TEMPLATE_IDS.map((id) => ({ value: id, label: TEMPLATES[id].label, sample: <TemplateSample id={id} /> }))}
        value={template}
        onChange={onTemplate}
      />
      <RadioCards
        label="Dots"
        columns="grid-cols-3 sm:grid-cols-6"
        options={DOT_STYLES.map((s) => ({ value: s, label: DOT_LABELS[s], sample: <DotSample style={s} /> }))}
        value={design.dots}
        onChange={(v) => change("dots", v, (d) => ({ ...d, dots: v }))}
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <RadioCards
          label="Marker border"
          columns="grid-cols-4"
          size="sm"
          options={MARKER_BORDER_STYLES.map((s) => ({ value: s, label: MARKER_BORDER_LABELS[s], sample: <MarkerBorderSample style={s} /> }))}
          value={design.markerBorder}
          onChange={(v) => change("marker_border", v, (d) => ({ ...d, markerBorder: v }))}
        />
        <RadioCards
          label="Marker center"
          columns="grid-cols-3"
          size="sm"
          options={MARKER_CENTER_STYLES.map((s) => ({ value: s, label: MARKER_CENTER_LABELS[s], sample: <MarkerCenterSample style={s} /> }))}
          value={design.markerCenter}
          onChange={(v) => change("marker_center", v, (d) => ({ ...d, markerCenter: v }))}
        />
      </div>
      <Slider
        label="Quiet zone (white margin)"
        value={design.margin}
        min={0}
        max={10}
        unit={design.margin === 1 ? " module" : " modules"}
        onChange={(v) => change("quiet_zone", v, (d) => ({ ...d, margin: v }))}
        hint={
          design.margin < 2 ? (
            <p role="status" className="mt-1.5 flex items-center gap-1.5 text-[11px] text-amber-300">
              <TriangleAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Some scanners need a margin around the code.
            </p>
          ) : null
        }
      />
      <div className="space-y-2">
        <RadioCards
          label="Error correction"
          columns="grid-cols-2 sm:grid-cols-4"
          size="sm"
          options={ECC_LEVELS.map((l) => ({ value: l, label: ECC_LABELS[l] }))}
          value={hasImage ? "H" : design.ecc}
          disabled={hasImage}
          onChange={(v: Ecc) => change("ecc", v, (d) => ({ ...d, ecc: v }))}
        />
        <p className="text-[11px] text-[#878c8f] leading-relaxed">
          {hasImage
            ? "Locked to High while there's a center image, so the code still scans with part of it covered."
            : "Higher levels can be read even when part of the code is dirty or covered, but make the pattern denser."}
        </p>
      </div>
      <ResetLink onClick={onReset}>Reset style</ResetLink>
    </div>
  );
}

function FillEditor({ fill, onChange }: { fill: Fill; onChange: (setting: string, value: string | number, f: Fill) => void }) {
  return (
    <div className="space-y-4">
      <RadioCards
        label="Dots fill"
        name="Dots fill"
        columns="grid-cols-3"
        size="sm"
        options={[
          { value: "solid", label: "Solid", sample: <span className="h-5 w-8 rounded bg-current" aria-hidden="true" /> },
          { value: "linear", label: "Linear gradient", sample: <span className="h-5 w-8 rounded bg-gradient-to-r from-current to-transparent border border-white/20" aria-hidden="true" /> },
          { value: "radial", label: "Radial gradient", sample: <span className="h-5 w-8 rounded border border-white/20" style={{ background: "radial-gradient(circle, currentColor, transparent)" }} aria-hidden="true" /> },
        ]}
        value={fill.type}
        onChange={(v) => onChange("dots_fill", v, { ...fill, type: v })}
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <ColorField label={fill.type === "solid" ? "Dots color" : "Gradient start"} value={fill.color} onChange={(c) => onChange("dots_color", c, { ...fill, color: c })} />
        {fill.type !== "solid" && <ColorField label="Gradient end" value={fill.color2} onChange={(c) => onChange("dots_color2", c, { ...fill, color2: c })} />}
      </div>
      {fill.type === "linear" && <Slider label="Gradient angle" value={fill.angle} min={0} max={360} unit="°" onChange={(v) => onChange("gradient_angle", v, { ...fill, angle: v })} />}
    </div>
  );
}

export function ContrastNote({ report, transparent, onSwap }: { report: ContrastReport; transparent: boolean; onSwap: () => void }) {
  const ratio = `${report.ratio.toFixed(1)}:1`;
  return (
    <div className="space-y-2" role="status">
      {report.level === "ok" ? (
        <p className="flex items-center gap-1.5 text-[11px] text-emerald-300">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Contrast {ratio}: good for scanning.
        </p>
      ) : (
        <p className="flex items-start gap-1.5 text-[11px] text-rose-300 leading-relaxed">
          <TriangleAlert className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            Low contrast: {ratio} between {report.weakest} and {transparent ? "white paper (the background is transparent)" : "the background"}.{" "}
            {report.level === "block" ? "Most phones won't read this. Aim for at least 4:1." : "Aim for at least 4:1 so every phone reads it."}
          </span>
        </p>
      )}
      {report.inverted && (
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-amber-300">
          <TriangleAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>The dots are lighter than the background. Many phone cameras can&apos;t read inverted codes.</span>
          <button type="button" onClick={onSwap} className={`inline-flex items-center gap-1 rounded-lg border border-amber-300/40 px-2 py-1 font-semibold text-amber-200 hover:bg-amber-300/10 cursor-pointer ${focusRing}`}>
            <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
            Swap colors
          </button>
        </div>
      )}
    </div>
  );
}

export function ColorsPanel({ design, change, report, onSwap, onReset }: { design: QrDesign; change: DesignChange; report: ContrastReport; onSwap: () => void; onReset: () => void }) {
  return (
    <div className="space-y-6">
      <FillEditor fill={design.dotsFill} onChange={(setting, value, f) => change(setting, value, (d) => ({ ...d, dotsFill: f }))} />

      <div className="space-y-4">
        <div className={groupTitle}>Corner markers</div>
        <Toggle
          label="Same as dots"
          checked={design.markersSameAsDots}
          onChange={(v) =>
            change("markers_same_as_dots", v, (d) => ({
              ...d,
              markersSameAsDots: v,
              // Start the separate colors from the dots color.
              ...(v ? {} : { markerBorderColor: d.dotsFill.color, markerCenterColor: d.dotsFill.color }),
            }))
          }
        />
        {!design.markersSameAsDots && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <ColorField label="Marker border color" value={design.markerBorderColor} onChange={(c) => change("marker_border_color", c, (d) => ({ ...d, markerBorderColor: c }))} />
            <ColorField label="Marker center color" value={design.markerCenterColor} onChange={(c) => change("marker_center_color", c, (d) => ({ ...d, markerCenterColor: c }))} />
          </div>
        )}
      </div>

      <div className="space-y-4">
        <div className={groupTitle}>Background</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <ColorField label="Background color" value={design.background} disabled={design.transparent} onChange={(c) => change("background", c, (d) => ({ ...d, background: c }))} />
          <Toggle
            label="Transparent"
            checked={design.transparent}
            onChange={(v) => change("transparent", v, (d) => ({ ...d, transparent: v }))}
            description="Kept in PNG, SVG and PDF. Put it on a light surface."
          />
        </div>
        <button type="button" onClick={onSwap} className={`inline-flex items-center gap-2 rounded-xl border border-white/12 bg-[#191919] px-3.5 py-2 text-xs font-semibold text-white hover:border-white/30 cursor-pointer ${focusRing}`}>
          <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
          Swap dots and background
        </button>
      </div>

      <ContrastNote report={report} transparent={design.transparent} onSwap={onSwap} />
      <ResetLink onClick={onReset}>Reset colors</ResetLink>
    </div>
  );
}

export function ImagePanel({
  design,
  change,
  image,
  onIcon,
  onUpload,
  onRemove,
  uploading,
  uploadError,
  onReset,
}: {
  design: QrDesign;
  change: DesignChange;
  image: CenterImage | null;
  onIcon: (id: IconId) => void;
  onUpload: (file: File | undefined) => void;
  onRemove: () => void;
  uploading: boolean;
  uploadError: string | null;
  onReset: () => void;
}) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const img = design.image;
  return (
    <div className="space-y-6">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          onUpload(e.dataTransfer.files?.[0]);
        }}
        className={`rounded-2xl border-2 border-dashed p-5 text-center transition-colors ${dragging ? "border-[#e40a2d] bg-[#e40a2d]/10" : "border-white/15 bg-[#111111]"}`}
      >
        <input
          ref={fileRef}
          id="qr-image-upload"
          type="file"
          accept="image/png,image/jpeg,image/svg+xml,image/webp"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            onUpload(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className={`inline-flex items-center gap-2 rounded-xl bg-[#e40a2d] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#ff1e42] cursor-pointer ${focusRing}`}
        >
          {uploading ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ImagePlus className="h-4 w-4" aria-hidden="true" />}
          {image?.kind === "upload" ? "Upload a different image" : "Upload an image"}
        </button>
        <p className="mt-2 text-[11px] text-[#b4b8bb]">or drag it here. PNG, JPG, SVG or WebP, up to 2 MB.</p>
        <p className="mt-1 text-[11px] text-[#878c8f]">Your image stays in your browser. It&apos;s never uploaded to a server.</p>
        {uploadError && (
          <p role="alert" className="mt-2 text-xs text-rose-300">
            {uploadError}
          </p>
        )}
      </div>

      <RadioCards
        label="Or pick an icon"
        name="Icon"
        columns="grid-cols-5 sm:grid-cols-7"
        size="sm"
        hideLabels
        options={ICON_IDS.map((id) => ({ value: id, label: iconLabel(id), sample: <IconSample id={id} /> }))}
        value={image?.kind === "icon" ? image.id : null}
        onChange={onIcon}
      />

      {image && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-3">
            <p className="flex items-center gap-1.5 text-[11px] text-emerald-200" role="status">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Error correction set to High so the code still scans with an image.
            </p>
            <button type="button" onClick={onRemove} className={`inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:border-white/30 cursor-pointer ${focusRing}`}>
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Remove image
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <Slider label="Size" value={img.size} min={10} max={30} unit="%" onChange={(v) => change("image_size", v, (d) => ({ ...d, image: { ...d.image, size: v } }))} />
            <Slider label="Padding" value={img.padding} min={0} max={10} unit=" px" onChange={(v) => change("image_padding", v, (d) => ({ ...d, image: { ...d.image, padding: v } }))} />
          </div>
          <RadioCards
            label="Background behind the image"
            name="Image background"
            columns="grid-cols-4"
            size="sm"
            options={IMAGE_BACKDROPS.map((b) => ({ value: b, label: b === "rounded" ? "Rounded square" : capitalize(b), sample: <BackdropSample shape={b} /> }))}
            value={img.backdrop}
            onChange={(v) => change("image_backdrop", v, (d) => ({ ...d, image: { ...d.image, backdrop: v } }))}
          />
          {img.backdrop !== "none" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <ColorField
                label="Image background color"
                value={img.backdropColor ?? (design.transparent ? "#ffffff" : design.background)}
                onChange={(c) => change("image_backdrop_color", c, (d) => ({ ...d, image: { ...d.image, backdropColor: c } }))}
              />
              <Toggle
                label="Same as the code's background"
                checked={img.backdropColor === null}
                onChange={(v) => change("image_backdrop_same", v, (d) => ({ ...d, image: { ...d.image, backdropColor: v ? null : d.transparent ? "#ffffff" : d.background } }))}
              />
            </div>
          )}
          <Toggle
            label="Clear dots behind image"
            checked={img.clearDots}
            onChange={(v) => change("image_clear_dots", v, (d) => ({ ...d, image: { ...d.image, clearDots: v } }))}
            description="Removes the dots under the image so it stands out. Keep it on for logos with transparent parts."
          />
          <ResetLink onClick={onReset}>Reset image settings</ResetLink>
        </div>
      )}
    </div>
  );
}

export function FramePanel({ design, change }: { design: QrDesign; change: DesignChange }) {
  const f = design.frame;
  const set = (setting: string, value: string, patch: Partial<QrDesign["frame"]>) => change(setting, value, (d) => ({ ...d, frame: { ...d.frame, ...patch } }));
  return (
    <div className="space-y-6">
      <RadioCards
        label="Frame"
        columns="grid-cols-4"
        size="sm"
        options={FRAME_STYLES.map((s) => ({ value: s, label: FRAME_LABELS[s], sample: <FrameSample style={s} /> }))}
        value={f.style}
        onChange={(v) => set("frame", v, { style: v })}
      />
      {f.style !== "none" && (
        <>
          <div>
            <label htmlFor="qr-frame-text" className={labelClass}>
              Call to action ({f.text.length}/{FRAME_TEXT_MAX})
            </label>
            <input id="qr-frame-text" type="text" value={f.text} maxLength={FRAME_TEXT_MAX} onChange={(e) => set("frame_text", "custom", { text: e.target.value })} className={inputClass} />
            <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Call to action presets">
              {CTA_PRESETS.map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-pressed={f.text === p}
                  onClick={() => set("frame_text", p, { text: p })}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${focusRing} ${f.text === p ? "border-[#e40a2d] bg-[#e40a2d]/15 text-white" : "border-white/12 text-[#b4b8bb] hover:text-white"}`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <ColorField label="Frame color" value={f.color} onChange={(c) => set("frame_color", c, { color: c })} />
            <ColorField label="Text color" value={f.textColor} onChange={(c) => set("frame_text_color", c, { textColor: c })} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <RadioCards label="Font" columns="grid-cols-3" size="sm" options={FRAME_FONTS.map((x) => ({ value: x, label: FRAME_FONT_LABELS[x] }))} value={f.font} onChange={(v) => set("frame_font", v, { font: v })} />
            <RadioCards
              label="Text size"
              columns="grid-cols-3"
              size="sm"
              options={FRAME_TEXT_SIZES.map((x) => ({ value: x, label: FRAME_TEXT_SIZE_LABELS[x] }))}
              value={f.textSize}
              onChange={(v) => set("frame_text_size", v, { textSize: v })}
            />
          </div>
        </>
      )}
    </div>
  );
}
