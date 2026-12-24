"use client";

import type { ToolChromeProps } from "../ToolChrome";
import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight, CircleCheck, CircleX, Download, Link2, LoaderCircle, QrCode, Sparkles, TriangleAlert } from "lucide-react";
import { buildPayload, fileBaseName, isShortLink, tagShortLink, type ContentFields, type ContentType } from "@/lib/qr/content";
import type { IconId } from "@/lib/qr/icons";
import {
  DEFAULT_DESIGN,
  STYLE_STORAGE_KEY,
  applyTemplate,
  contrastReport,
  resetColorsTab,
  resetImageTab,
  resetStyleTab,
  restoreStyle,
  serializeStyle,
  swapColors,
  type CenterImage,
  type QrDesign,
  type TemplateId,
} from "@/lib/qr/style";
import { UploadError, copyPng, loadDecoder, readUpload, saveBlob, scanSvg, svgToPdf, svgToPng } from "@/lib/qr/browser";
import { qrEvent, qrEventOnce } from "@/lib/qr/analytics";
import { ContentPanel, type LinkMode, type TrackedLink } from "./ContentPanel";
import { ColorsPanel, ContrastNote, FramePanel, ImagePanel, StylePanel, type DesignChange } from "./panels";
import { DownloadPanel, GateNotice, type DownloadFormat, type PngSize } from "./DownloadPanel";
import { INITIAL_FIELDS, INITIAL_MODE, INITIAL_TEXT, INITIAL_TYPE } from "./defaults";
import { Tabs, focusRing } from "./ui";
import { blobToEmailBase64, useActionGate } from "@/components/tools/ActionGate";
import type { ToolGateClientConfig } from "@/lib/gate/config";

type Renderer = typeof import("@/lib/qr/render");
type TabId = "content" | "style" | "colors" | "image" | "frame" | "download";

const TABS: { id: TabId; label: string }[] = [
  { id: "content", label: "Content" },
  { id: "style", label: "Style" },
  { id: "colors", label: "Colors" },
  { id: "image", label: "Center image" },
  { id: "frame", label: "Frame" },
  { id: "download", label: "Download" },
];

/** The renderer is loaded on first use (or a few seconds after the page settles); the first preview comes from the server. */
let rendererPromise: Promise<Renderer> | null = null;
const loadRenderer = () => (rendererPromise ??= import("@/lib/qr/render"));

function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

// "Save my style": read from localStorage, kept in sync across tabs.
const STYLE_EVENT = "hj-qr-style";
function subscribeSaved(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(STYLE_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(STYLE_EVENT, cb);
  };
}
function readSaved(): string | null {
  try {
    return localStorage.getItem(STYLE_STORAGE_KEY);
  } catch {
    return null;
  }
}

const svgDataUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

interface Props extends ToolChromeProps {
  /** The default code, rendered on the server. */
  initialSvg: string;
  gate?: ToolGateClientConfig;
}

export default function QRCodeGeneratorTool({ breadcrumb, heading, initialSvg, gate: gateConfig }: Props) {
  const actionGate = useActionGate(gateConfig);
  const [type, setType] = useState<ContentType>(INITIAL_TYPE);
  const [fields, setFields] = useState<ContentFields>(INITIAL_FIELDS);
  const [mode, setMode] = useState<LinkMode>(INITIAL_MODE);
  const [tracked, setTracked] = useState<TrackedLink | null>(null);
  const [trackBusy, setTrackBusy] = useState(false);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [design, setDesign] = useState<QrDesign>(DEFAULT_DESIGN);
  const [image, setImage] = useState<CenterImage | null>(null);
  const [template, setTemplate] = useState<TemplateId | null>(null);
  const [tab, setTab] = useState<TabId>("content");
  const [pngSize, setPngSize] = useState<PngSize>(1024);
  const [engine, setEngine] = useState<Renderer | null>(null);
  const [awake, setAwake] = useState(false);
  const [scan, setScan] = useState<{ svg: string; result: "ok" | "fail" | "unavailable" } | null>(null);
  const [testedSvg, setTestedSvg] = useState<string | null>(null);
  const [busy, setBusy] = useState<DownloadFormat | "copy" | null>(null);
  const [copied, setCopied] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const generated = useRef(new Set<string>());

  const savedJson = useSyncExternalStore(subscribeSaved, readSaved, () => null);

  // Load the renderer and the scan checker when the visitor starts using the
  // tool, or a few seconds after the page has loaded.
  const wake = useCallback(() => {
    if (rendererPromise) return;
    void loadRenderer().then((r) => {
      setEngine(() => r);
      setAwake(true);
      void loadDecoder().catch(() => undefined);
    });
  }, []);
  useEffect(() => {
    const idle = setTimeout(wake, 3500);
    return () => clearTimeout(idle);
  }, [wake]);

  // A link passed in the address (?url=…), e.g. from the link shortener's
  // Make QR button, fills the URL field.
  useEffect(() => {
    const shared = new URLSearchParams(window.location.search).get("url");
    if (!shared || !/^https?:\/\//i.test(shared)) return;
    wake();
    const frame = requestAnimationFrame(() => {
      setType("url");
      setFields((f) => ({ ...f, url: shared }));
    });
    return () => cancelAnimationFrame(frame);
  }, [wake]);

  // ---------------------------------------------------------------- what goes in the code
  const typedFields = useDebounced(fields, 100);
  const payload = useMemo(() => buildPayload(type, typedFields), [type, typedFields]);
  const alreadyShort = payload.ok && isShortLink(payload.text);
  const trackable = payload.ok && payload.link && !alreadyShort;
  const useTracking = mode === "tracked" && trackable;
  const trackedReady = useTracking && tracked !== null && payload.ok && tracked.destination === payload.text;
  const needsTrackedLink = useTracking && !trackedReady;
  const encoded = !payload.ok ? null : alreadyShort ? tagShortLink(payload.text) : trackedReady && tracked ? tagShortLink(tracked.shortUrl) : payload.text;

  const rendered = useMemo(() => {
    if (!engine || !encoded) return null;
    try {
      return { ok: true as const, ...engine.renderQr({ text: encoded, design, image, idPrefix: "qrp" }) };
    } catch (err) {
      return { ok: false as const, error: err instanceof engine.QrContentTooLongError ? err.message : "This code couldn't be drawn. Try different content." };
    }
  }, [engine, encoded, design, image]);

  const isDefaultPreview = encoded === INITIAL_TEXT && design === DEFAULT_DESIGN && !image;
  const currentSvg = isDefaultPreview
    ? initialSvg
    : rendered
      ? rendered.ok
        ? rendered.svg
        : null
      : null;
  const report = useMemo(() => contrastReport(design), [design]);

  // ---------------------------------------------------------------- scan check
  useEffect(() => {
    if (!awake || !currentSvg || !encoded) return;
    let cancelled = false;
    const t = setTimeout(() => {
      scanSvg(currentSvg, encoded).then(
        (ok) => !cancelled && setScan({ svg: currentSvg, result: ok ? "ok" : "fail" }),
        () => !cancelled && setScan({ svg: currentSvg, result: "unavailable" }),
      );
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [awake, currentSvg, encoded]);
  const scanState: "waiting" | "checking" | "ok" | "fail" | "unavailable" = !currentSvg ? "waiting" : scan?.svg === currentSvg ? scan.result : "checking";

  useEffect(() => {
    if (scanState === "fail") qrEventOnce("scan:decode", "qr_scan_check_failed", { reason: "decode" });
  }, [scanState]);
  useEffect(() => {
    if (report.level === "block") qrEventOnce("scan:contrast", "qr_scan_check_failed", { reason: "low_contrast" });
    if (report.inverted) qrEventOnce("scan:inverted", "qr_scan_check_failed", { reason: "inverted" });
  }, [report.level, report.inverted]);

  const needsConfirm = report.level === "block" || scanState === "fail";
  const tested = testedSvg !== null && testedSvg === currentSvg;
  const gateReason = scanState === "fail" ? "the code didn't scan in our check. Try more contrast, a smaller image or square markers." : "the contrast is too low for most phones.";

  const disabledReason = !currentSvg
    ? rendered && !rendered.ok
      ? rendered.error
      : payload.ok
        ? "Drawing the code…"
        : payload.error
    : needsTrackedLink
      ? "Create the tracked link on the Content tab first, or switch to Static."
      : fields !== typedFields
        ? "Updating the code…"
        : scanState === "checking" || scanState === "waiting"
          ? "Checking that the code scans…"
          : needsConfirm && !tested
            ? "Tick “I tested this code with my phone” to download it anyway."
            : null;

  // ---------------------------------------------------------------- changes
  const change: DesignChange = (setting, value, next) => {
    wake();
    setDesign((d) => next(d));
    qrEventOnce(`style:${setting}`, "qr_style_change", { setting, value: typeof value === "string" && value.startsWith("#") ? "color" : value });
  };
  const setField = <K extends keyof ContentFields>(key: K, value: ContentFields[K]) => setFields((f) => ({ ...f, [key]: value }));

  const onTemplate = (id: TemplateId) => {
    setTemplate(id);
    change("template", id, (d) => applyTemplate(d, id));
  };

  const onIcon = (id: IconId) => {
    setUploadError(null);
    setImage({ kind: "icon", id });
    qrEvent("qr_image_added", { source: "icon" });
  };
  const onUpload = async (file: File | undefined) => {
    if (!file) return;
    wake();
    setUploadError(null);
    setUploading(true);
    try {
      const up = await readUpload(file);
      setImage({ kind: "upload", ...up });
      qrEvent("qr_image_added", { source: "upload" });
    } catch (err) {
      setUploadError(err instanceof UploadError ? err.message : "This image couldn't be read. Try another file.");
    } finally {
      setUploading(false);
    }
  };

  const performCreateTracked = async () => {
    // What's typed now, not the debounced copy: a quick paste-and-click must not shorten the old link.
    const target = buildPayload(type, fields);
    if (!target.ok) return;
    setTrackBusy(true);
    setTrackError(null);
    try {
      const res = await fetch("/api/shorten", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ url: target.text, source: "qr" }),
      });
      const data = (await res.json().catch(() => ({}))) as { short_url?: string; stats_url?: string; error?: string };
      if (!res.ok || !data.short_url || !data.stats_url) {
        setTrackError(data.error ?? "The tracked link couldn't be created. Try again, or switch to Static.");
        return;
      }
      setTracked({ destination: target.text, shortUrl: data.short_url, statsUrl: data.stats_url });
      qrEvent("qr_generate", { type, mode: "tracked", has_logo: !!image, has_frame: design.frame.style !== "none" });
      if (gateConfig && gateConfig.mode !== "off") {
        void actionGate.sendViaCookie(() => ({
          checkedUrl: target.text,
          summaryNote: "Your tracked QR code link is ready. Save your private stats link below to check scan counts anytime.",
          resultText: `Tracked short link: ${data.short_url}\nDestination: ${target.text}\nPrivate stats link: ${data.stats_url}`,
          resultFingerprint: `qr-tracked:${data.short_url}`,
        }));
      }
    } catch {
      setTrackError("No connection. Check your internet and try again.");
    } finally {
      setTrackBusy(false);
    }
  };

  const createTracked = async () => {
    const target = buildPayload(type, fields);
    if (!target.ok) return;
    if (actionGate.isRequired && !actionGate.unlocked) {
      await actionGate.runGated(
        () => performCreateTracked(),
        () => ({ checkedUrl: target.text, sendEmail: false }),
        ["Create your tracked QR short link", "Private scan-stats link emailed to you"]
      );
      return;
    }
    await performCreateTracked();
  };

  const fileBase = payload.ok ? fileBaseName(type, typedFields, payload) : "qr-code";
  const afterExport = (format: DownloadFormat | "copy") => {
    if (format !== "copy") {
      qrEvent("qr_download", {
        format,
        size: format === "png" ? pngSize : 0,
        has_image: !!image,
        has_frame: design.frame.style !== "none",
        dots_style: design.dots,
        template: template ?? "none",
      });
    }
    if (encoded && !generated.current.has(encoded)) {
      generated.current.add(encoded);
      qrEvent("qr_generate", { type, mode: useTracking ? "tracked" : "static", has_logo: !!image, has_frame: design.frame.style !== "none" });
    }
  };

  const performDownload = async (format: DownloadFormat): Promise<{ blob: Blob; filename: string; contentType: string } | null> => {
    if (!currentSvg || disabledReason) return null;
    setBusy(format);
    setActionError(null);
    try {
      let blob: Blob;
      let filename: string;
      let contentType: string;
      if (format === "png") {
        blob = await svgToPng(currentSvg, pngSize);
        filename = `${fileBase}.png`;
        contentType = "image/png";
      } else if (format === "svg") {
        blob = new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${currentSvg}`], { type: "image/svg+xml" });
        filename = `${fileBase}.svg`;
        contentType = "image/svg+xml";
      } else {
        blob = await svgToPdf(currentSvg);
        filename = `${fileBase}.pdf`;
        contentType = "application/pdf";
      }
      saveBlob(blob, filename);
      afterExport(format);
      return { blob, filename, contentType };
    } catch {
      setActionError(`The ${format.toUpperCase()} couldn't be made in this browser. Try another format.`);
      return null;
    } finally {
      setBusy(null);
    }
  };

  const buildQrEmailPayload = async (exported?: { blob: Blob; filename: string; contentType: string } | null) => {
    if (trackedReady && tracked) {
      return {
        checkedUrl: tracked.destination,
        summaryNote: "Here is your tracked QR code and its private scan-stats link.",
        resultText: `Tracked short link: ${tracked.shortUrl}\nDestination: ${tracked.destination}\nPrivate stats link: ${tracked.statsUrl}`,
        resultFingerprint: `qr-dl-tracked:${tracked.shortUrl}:${exported?.filename ?? "copy"}`,
      };
    }
    const base64 = exported ? await blobToEmailBase64(exported.blob) : null;
    return {
      summaryNote: `Here is your generated QR code (${exported?.filename ?? "PNG"}). Test it with your phone camera before printing.`,
      attachments: base64 && exported ? [{ filename: exported.filename, contentType: exported.contentType, base64 }] : undefined,
      resultFingerprint: `qr-dl:${fileBase}:${exported?.filename ?? "copy"}:${encoded?.slice(0, 60) ?? ""}`,
    };
  };

  const download = async (format: DownloadFormat) => {
    if (!currentSvg || disabledReason) return;
    if (actionGate.isRequired && !actionGate.unlocked) {
      await actionGate.runGated(
        async () => {
          const exported = await performDownload(format);
          if (exported) {
            void actionGate.sendViaCookie(() => buildQrEmailPayload(exported));
          }
        },
        () => ({ sendEmail: false }),
        [`Download QR code (${format.toUpperCase()})`, trackedReady ? "Private scan-stats link emailed to you" : "QR code file emailed to you"]
      );
      return;
    }
    const exported = await performDownload(format);
    if (exported && gateConfig && gateConfig.mode !== "off") {
      void actionGate.sendViaCookie(() => buildQrEmailPayload(exported));
    }
  };

  const copy = async () => {
    if (!currentSvg || disabledReason) return;
    await actionGate.runGated(
      async () => {
        setBusy("copy");
        setActionError(null);
        try {
          const pngBlob = await svgToPng(currentSvg, pngSize);
          await copyPng(pngBlob);
          setCopied(true);
          setTimeout(() => setCopied(false), 2500);
          afterExport("copy");
        } catch {
          setActionError("This browser blocked copying images. Download the PNG instead.");
        } finally {
          setBusy(null);
        }
      },
      async () => {
        const pngBlob = await svgToPng(currentSvg, pngSize);
        return buildQrEmailPayload({ blob: pngBlob, filename: `${fileBase}.png`, contentType: "image/png" });
      },
      ["Copy QR code PNG to clipboard", "QR code file emailed to you"]
    );
  };

  const saveStyle = () => {
    try {
      localStorage.setItem(STYLE_STORAGE_KEY, serializeStyle({ design, image, template }));
      window.dispatchEvent(new Event(STYLE_EVENT));
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 2500);
    } catch {
      setActionError("This browser blocked saving. Your style wasn't saved.");
    }
  };
  const restoreSaved = () => {
    const saved = restoreStyle(savedJson);
    if (!saved) return;
    wake();
    setDesign(saved.design);
    setImage(saved.image);
    setTemplate(saved.template);
  };
  const forgetSaved = () => {
    try {
      localStorage.removeItem(STYLE_STORAGE_KEY);
      window.dispatchEvent(new Event(STYLE_EVENT));
    } catch {
      // nothing saved
    }
  };

  // ---------------------------------------------------------------- preview card
  const badge =
    scanState === "ok" ? (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-400/15 px-3 py-1 text-xs font-bold text-emerald-200">
        <CircleCheck className="h-4 w-4" aria-hidden="true" /> Scans OK
      </span>
    ) : scanState === "fail" ? (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/50 bg-rose-500/15 px-3 py-1 text-xs font-bold text-rose-200 text-left">
        <CircleX className="h-4 w-4 shrink-0" aria-hidden="true" /> Won&apos;t scan – try more contrast, a smaller image or square markers
      </span>
    ) : scanState === "unavailable" ? (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1 text-xs font-semibold text-[#b4b8bb]">
        <TriangleAlert className="h-4 w-4" aria-hidden="true" /> Scan check unavailable in this browser
      </span>
    ) : (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1 text-xs font-semibold text-[#b4b8bb]">
        <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> Checking that it scans…
      </span>
    );

  const gate = <GateNotice needsConfirm={needsConfirm && !!currentSvg} tested={tested} onTested={(v) => setTestedSvg(v ? currentSvg : null)} reason={gateReason} />;

  return (
    <div
      className="relative py-12 sm:py-20 bg-[#0d0d0d] min-h-screen overflow-hidden"
      onPointerDownCapture={wake}
      onKeyDownCapture={wake}
      onFocusCapture={wake}
    >
      <div className="ambient-glow-mesh" />
      <div className="ambient-orb-blue" />
      <div className="ambient-orb-purple" />
      <div className="absolute inset-0 bg-grid-dark opacity-40 pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {actionGate.modal}
        {breadcrumb}

        <div className="max-w-3xl mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#e40a2d]/15 border border-[#e40a2d]/40 text-[#f52b47] text-xs font-semibold mb-3">
            <QrCode className="w-3.5 h-3.5" />
            <span>Custom Styles, Logos &amp; Frames</span>
          </div>
          {heading}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Preview: first on phones, on the right from large screens up. */}
          <section aria-label="QR code preview" className="lg:col-span-5 lg:order-2 lg:sticky lg:top-24">
            <div className="workshop-panel p-5 sm:p-7 rounded-2xl border border-white/10 flex flex-col items-center text-center shadow-xl space-y-4">
              <div className="text-xs font-bold text-[#878c8f] uppercase tracking-wider">Live preview</div>
              <div
                className="w-full max-w-[300px] rounded-2xl border border-white/12 p-3"
                style={
                  design.transparent
                    ? { backgroundColor: "#ffffff", backgroundImage: "repeating-conic-gradient(#d9d9d9 0% 25%, #ffffff 0% 50%)", backgroundSize: "16px 16px" }
                    : { backgroundColor: "#ffffff" }
                }
              >
                {currentSvg ? (
                  // eslint-disable-next-line @next/next/no-img-element -- a generated data: SVG, not a site image
                  <img src={svgDataUrl(currentSvg)} alt={encoded ? `QR code for ${encoded.length > 80 ? `${encoded.slice(0, 80)}…` : encoded}` : "QR code"} className="block h-auto w-full" />
                ) : (
                  <div className="flex aspect-square items-center justify-center text-xs text-slate-500">{rendered && !rendered.ok ? rendered.error : payload.ok ? "…" : payload.error}</div>
                )}
              </div>
              <div aria-live="polite">{badge}</div>
              <ContrastNote
                report={report}
                transparent={design.transparent}
                onSwap={() => {
                  wake();
                  setDesign((d) => swapColors(d));
                }}
              />
              {gate}
              {needsTrackedLink ? (
                <div className="w-full space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={trackBusy || !payload.ok}
                      onClick={() => void createTracked()}
                      className={`inline-flex items-center justify-center gap-2 rounded-xl bg-[#e40a2d] px-3 py-2.5 text-xs font-bold text-white shadow-md shadow-[#e40a2d]/25 hover:bg-[#ff1e42] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer ${focusRing}`}
                    >
                      {trackBusy ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Link2 className="h-4 w-4" aria-hidden="true" />}
                      {trackBusy ? "Creating…" : "Create tracked link"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode("static");
                        setTrackError(null);
                      }}
                      className={`inline-flex items-center justify-center gap-2 rounded-xl border border-white/12 bg-[#222222] px-3 py-2.5 text-xs font-bold text-white hover:bg-[#2b2b2b] cursor-pointer ${focusRing}`}
                    >
                      Use Static instead
                    </button>
                  </div>
                  <p className="text-[11px] text-[#b4b8bb] leading-relaxed">
                    {tracked ? "The link changed, so it needs a new tracked link." : "Tracked codes count scans through a free heyjohnry.com short link. Static codes hold your link directly."}
                  </p>
                  {trackError && (
                    <p role="alert" className="text-[11px] text-rose-300">
                      {trackError}
                    </p>
                  )}
                </div>
              ) : (
              <div className="w-full grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={disabledReason !== null || busy !== null}
                  onClick={() => void download("png")}
                  className={`inline-flex items-center justify-center gap-2 rounded-xl bg-[#e40a2d] px-3 py-2.5 text-xs font-bold text-white shadow-md shadow-[#e40a2d]/25 hover:bg-[#ff1e42] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer ${focusRing}`}
                >
                  {busy === "png" ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Download className="h-4 w-4" aria-hidden="true" />}
                  Download PNG
                </button>
                <button
                  type="button"
                  onClick={() => setTab("download")}
                  className={`inline-flex items-center justify-center gap-2 rounded-xl border border-white/12 bg-[#222222] px-3 py-2.5 text-xs font-bold text-white hover:bg-[#2b2b2b] cursor-pointer ${focusRing}`}
                >
                  SVG, PDF and more
                </button>
              </div>
              )}
              {trackedReady && tracked && (
                <p className="text-[11px] text-emerald-200 leading-relaxed">
                  Tracked: opens {tracked.shortUrl.replace(/^https:\/\//, "")}. Your stats link is on the Content tab.
                </p>
              )}
              {disabledReason && !needsTrackedLink && <p className="text-[11px] text-[#b4b8bb]">{disabledReason}</p>}
              {actionError && (
                <p role="alert" className="text-[11px] text-rose-300">
                  {actionError}
                </p>
              )}
              <p className="text-[11px] font-semibold text-amber-200">Test it with your phone camera before printing.</p>
            </div>
          </section>

          <div className="lg:col-span-7 lg:order-1 space-y-6">
            <div className="workshop-panel p-4 sm:p-6 rounded-2xl border border-white/10 space-y-5">
              <Tabs label="QR code settings" idPrefix="qr" tabs={TABS} value={tab} onChange={setTab} />
              {TABS.map((t) => (
                <div key={t.id} role="tabpanel" id={`qr-panel-${t.id}`} aria-labelledby={`qr-tab-${t.id}`} hidden={tab !== t.id} tabIndex={0} className="focus-visible:outline-none">
                  {tab === t.id && t.id === "content" && (
                    <ContentPanel
                      type={type}
                      onType={setType}
                      fields={fields}
                      setField={setField}
                      payload={payload}
                      mode={mode}
                      onMode={(m) => {
                        setMode(m);
                        setTrackError(null);
                      }}
                      tracked={tracked}
                      trackedReady={trackedReady}
                      alreadyShort={alreadyShort}
                      onCreateTracked={() => void createTracked()}
                      trackBusy={trackBusy}
                      trackError={trackError}
                    />
                  )}
                  {tab === t.id && t.id === "style" && (
                    <StylePanel
                      design={design}
                      change={change}
                      template={template}
                      onTemplate={onTemplate}
                      hasImage={!!image}
                      onReset={() => {
                        setTemplate(null);
                        setDesign((d) => resetStyleTab(d));
                      }}
                    />
                  )}
                  {tab === t.id && t.id === "colors" && (
                    <ColorsPanel
                      design={design}
                      change={change}
                      report={report}
                      onSwap={() => change("swap", true, (d) => swapColors(d))}
                      onReset={() => {
                        setTemplate(null);
                        setDesign((d) => resetColorsTab(d));
                      }}
                    />
                  )}
                  {tab === t.id && t.id === "image" && (
                    <ImagePanel
                      design={design}
                      change={change}
                      image={image}
                      onIcon={onIcon}
                      onUpload={(f) => void onUpload(f)}
                      onRemove={() => setImage(null)}
                      uploading={uploading}
                      uploadError={uploadError}
                      onReset={() => setDesign((d) => resetImageTab(d))}
                    />
                  )}
                  {tab === t.id && t.id === "frame" && <FramePanel design={design} change={change} />}
                  {tab === t.id && t.id === "download" && (
                    <DownloadPanel
                      pngSize={pngSize}
                      onPngSize={setPngSize}
                      onDownload={(f) => void download(f)}
                      onCopy={() => void copy()}
                      busy={busy}
                      copied={copied}
                      disabledReason={disabledReason}
                      gate={gate}
                      savedExists={!!restoreStyle(savedJson)}
                      justSaved={justSaved}
                      onSave={saveStyle}
                      onRestore={restoreSaved}
                      onForget={forgetSaved}
                      engine={engine}
                      design={design}
                      image={image}
                      mode={mode}
                      bulkAllowed={!!engine}
                      onGateBulk={(run) =>
                        void actionGate.runGated(
                          run,
                          () => ({
                            summaryNote: "Your bulk QR code ZIP is generating and downloading in your browser.",
                            resultFingerprint: `qr-bulk:${mode}:${Date.now()}`,
                          }),
                          ["Generate & download bulk QR ZIP", "Email confirmation & tips"]
                        )
                      }
                    />
                  )}
                </div>
              ))}
            </div>

            <div className="p-6 rounded-2xl bg-gradient-to-br from-indigo-950/80 via-slate-900 to-blue-950/80 border border-[#e40a2d]/40 text-left space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#f52b47] uppercase tracking-wider">
                <Sparkles className="w-3.5 h-3.5" /> Need Something Custom?
              </div>
              <h2 className="text-base font-bold text-white">I build custom web apps, calculators &amp; business tools too.</h2>
              <p className="text-xs text-[#878c8f] leading-relaxed">
                Need automated dynamic QR generation for your SaaS, ticketing platform, or retail catalog? Let&apos;s build a custom solution.
              </p>
              <Link href="/contact" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#f52b47] hover:text-[#ff4d6a] pt-1">
                <span>Start a Project</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
