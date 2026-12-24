"use client";

import React, { useRef, useState } from "react";
import { Check, Copy, Download, FileArchive, LoaderCircle, RotateCcw, Save, Trash2, TriangleAlert } from "lucide-react";
import { BULK_MAX_ROWS, isShortLink, parseBulkCsv, tagShortLink, type BulkParse } from "@/lib/qr/content";
import type { CenterImage, QrDesign } from "@/lib/qr/style";
import { makeZip, saveBlob, svgToPng } from "@/lib/qr/browser";
import { qrEvent } from "@/lib/qr/analytics";
import type { LinkMode } from "./ContentPanel";
import { RadioCards, focusRing, groupTitle } from "./ui";

export const PNG_SIZES = [512, 1024, 2048, 4096] as const;
export type PngSize = (typeof PNG_SIZES)[number];
export type DownloadFormat = "png" | "svg" | "pdf";

type Renderer = typeof import("@/lib/qr/render");

// The shortener allows 20 new links per 10 minutes per visitor.
const TRACKED_PER_WINDOW = 20;
const WINDOW_MINUTES = 10;
const BULK_PNG_MAX = 1024;

function csvCell(value: string): string {
  // A leading = + - or @ would make a spreadsheet run the cell as a formula.
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

const sleep = (ms: number, signal: { cancelled: boolean }) =>
  new Promise<void>((resolve) => {
    const started = Date.now();
    const tick = () => (signal.cancelled || Date.now() - started >= ms ? resolve() : setTimeout(tick, 250));
    tick();
  });

function duration(minutes: number): string {
  if (minutes < 60) return `${Math.ceil(minutes)} minutes`;
  const h = Math.floor(minutes / 60);
  const m = Math.ceil(minutes % 60);
  return `${h} hour${h === 1 ? "" : "s"}${m ? ` ${m} minutes` : ""}`;
}

export function GateNotice({ needsConfirm, tested, onTested, reason }: { needsConfirm: boolean; tested: boolean; onTested: (v: boolean) => void; reason: string | null }) {
  if (!needsConfirm) return null;
  return (
    <div className="rounded-xl border border-rose-400/40 bg-rose-500/10 p-3 space-y-2">
      <p className="flex items-start gap-1.5 text-[11px] text-rose-200 leading-relaxed">
        <TriangleAlert className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Downloads are paused: {reason}</span>
      </p>
      <label className="flex items-center gap-2 text-xs font-semibold text-white cursor-pointer">
        <input type="checkbox" checked={tested} onChange={(e) => onTested(e.target.checked)} className="h-4 w-4 accent-[#e40a2d] cursor-pointer" />
        I tested this code with my phone
      </label>
    </div>
  );
}

export function DownloadPanel({
  pngSize,
  onPngSize,
  onDownload,
  onCopy,
  busy,
  copied,
  disabledReason,
  gate,
  savedExists,
  justSaved,
  onSave,
  onRestore,
  onForget,
  engine,
  design,
  image,
  mode,
  bulkAllowed,
  onGateBulk,
}: {
  pngSize: PngSize;
  onPngSize: (s: PngSize) => void;
  onDownload: (f: DownloadFormat) => void;
  onCopy: () => void;
  busy: DownloadFormat | "copy" | null;
  copied: boolean;
  /** Why downloads are off right now, or null. */
  disabledReason: string | null;
  gate: React.ReactNode;
  savedExists: boolean;
  justSaved: boolean;
  onSave: () => void;
  onRestore: () => void;
  onForget: () => void;
  engine: Renderer | null;
  design: QrDesign;
  image: CenterImage | null;
  mode: LinkMode;
  bulkAllowed: boolean;
  onGateBulk?: (run: () => void | Promise<void>) => void;
}) {
  const disabled = disabledReason !== null;
  const button = `inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`;

  // ---------------------------------------------------------------- bulk
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [bulk, setBulk] = useState<(BulkParse & { fileName: string }) | null>(null);
  const [bulkFormat, setBulkFormat] = useState<"png" | "svg">("png");
  const [bulkState, setBulkState] = useState<{ running: boolean; done: number; total: number; note: string | null; error: string | null }>({
    running: false,
    done: 0,
    total: 0,
    note: null,
    error: null,
  });
  const cancelRef = useRef({ cancelled: false });

  const tracked = mode === "tracked";
  const toCreate = bulk ? bulk.rows.filter((r) => !isShortLink(r.url)).length : 0;
  const waitMinutes = tracked && toCreate > TRACKED_PER_WINDOW ? Math.floor((toCreate - 1) / TRACKED_PER_WINDOW) * WINDOW_MINUTES : 0;

  const readCsv = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setBulk(null);
      setBulkState((s) => ({ ...s, error: "Choose a CSV file under 1 MB." }));
      return;
    }
    const parsed = parseBulkCsv(await file.text(), BULK_MAX_ROWS);
    setBulk({ ...parsed, fileName: file.name });
    setBulkState({ running: false, done: 0, total: parsed.rows.length, note: null, error: parsed.rows.length ? null : "No usable rows. Use two columns: name,url." });
  };

  const runBulk = async () => {
    if (!engine || !bulk || !bulk.rows.length || disabled) return;
    const signal = { cancelled: false };
    cancelRef.current = signal;
    const rows = bulk.rows;
    setBulkState({ running: true, done: 0, total: rows.length, note: null, error: null });
    const files: { name: string; data: Uint8Array; compress?: boolean }[] = [];
    const sheet: string[][] = [["name", "destination", "code_opens", "short_link", "stats_link", "error"]];
    const encoder = new TextEncoder();
    const px = Math.min(pngSize, BULK_PNG_MAX);
    let made = 0;
    try {
      for (let i = 0; i < rows.length && !signal.cancelled; i++) {
        const row = rows[i];
        let text = row.url;
        let shortUrl = "";
        let statsUrl = "";
        let error = "";
        if (isShortLink(row.url)) text = tagShortLink(row.url);
        else if (tracked) {
          for (;;) {
            const res = await fetch("/api/shorten", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              credentials: "same-origin",
              body: JSON.stringify({ url: row.url, source: "bulk" }),
            });
            if (res.status === 429) {
              const wait = Math.max(5, Number(res.headers.get("Retry-After")) || 60);
              const until = new Date(Date.now() + wait * 1000).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
              setBulkState((s) => ({ ...s, note: `Waiting for the link limit to reset (until about ${until}). Keep this tab open.` }));
              await sleep(wait * 1000, signal);
              if (signal.cancelled) break;
              setBulkState((s) => ({ ...s, note: null }));
              continue;
            }
            const data = (await res.json().catch(() => ({}))) as { short_url?: string; stats_url?: string; error?: string };
            if (!res.ok || !data.short_url) error = data.error || `The short link couldn't be created (error ${res.status}).`;
            else {
              shortUrl = data.short_url;
              statsUrl = data.stats_url ?? "";
              text = tagShortLink(shortUrl);
            }
            break;
          }
          if (signal.cancelled) break;
        }
        if (!error) {
          try {
            const { svg } = engine.renderQr({ text, design, image, idPrefix: `bulk${i}` });
            if (bulkFormat === "svg") files.push({ name: `${row.file}.svg`, data: encoder.encode(svg), compress: true });
            else files.push({ name: `${row.file}.png`, data: new Uint8Array(await (await svgToPng(svg, px)).arrayBuffer()) });
            made++;
          } catch (err) {
            error = err instanceof Error ? err.message : "This code couldn't be drawn.";
          }
        }
        sheet.push([row.name, row.url, error ? "" : text, shortUrl, statsUrl, error]);
        setBulkState((s) => ({ ...s, done: i + 1 }));
      }
      if (made) {
        files.push({ name: "codes.csv", data: encoder.encode(sheet.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n"), compress: true });
        saveBlob(await makeZip(files), `qr-codes-${made}.zip`);
        qrEvent("qr_bulk", { rows: made, format: bulkFormat, mode: tracked ? "tracked" : "static" });
      }
      setBulkState((s) => ({
        ...s,
        running: false,
        note: signal.cancelled ? `Stopped. ${made ? `The ZIP has the ${made} code${made === 1 ? "" : "s"} made so far.` : ""}` : `Done: ${made} code${made === 1 ? "" : "s"} in the ZIP${sheet.length - 1 > made ? `, ${sheet.length - 1 - made} with errors (listed in codes.csv)` : ""}.`,
      }));
    } catch (err) {
      setBulkState((s) => ({ ...s, running: false, error: err instanceof Error ? err.message : "The ZIP couldn't be made." }));
    }
  };

  return (
    <div className="space-y-6">
      <RadioCards
        label="PNG size"
        columns="grid-cols-4"
        size="sm"
        options={PNG_SIZES.map((s) => ({ value: String(s) as `${PngSize}`, label: `${s} px` }))}
        value={String(pngSize) as `${PngSize}`}
        onChange={(v) => onPngSize(Number(v) as PngSize)}
      />

      {gate}

      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button type="button" disabled={disabled || busy !== null} onClick={() => onDownload("png")} className={`${button} bg-[#e40a2d] text-white hover:bg-[#ff1e42] shadow-md shadow-[#e40a2d]/25`}>
            {busy === "png" ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Download className="h-4 w-4" aria-hidden="true" />}
            PNG ({pngSize} px)
          </button>
          <button type="button" disabled={disabled || busy !== null} onClick={() => onDownload("svg")} className={`${button} border border-white/12 bg-[#222222] text-white hover:bg-[#2b2b2b]`}>
            {busy === "svg" ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Download className="h-4 w-4" aria-hidden="true" />}
            SVG (vector)
          </button>
          <button type="button" disabled={disabled || busy !== null} onClick={() => onDownload("pdf")} className={`${button} border border-white/12 bg-[#222222] text-white hover:bg-[#2b2b2b]`}>
            {busy === "pdf" ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Download className="h-4 w-4" aria-hidden="true" />}
            PDF (vector)
          </button>
        </div>
        <button type="button" disabled={disabled || busy !== null} onClick={onCopy} className={`${button} w-full border border-white/10 bg-[#191919] text-[#d6d8da] hover:text-white`}>
          {copied ? <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
          <span aria-live="polite">{copied ? "Copied to clipboard" : "Copy PNG to clipboard"}</span>
        </button>
        {disabledReason && <p className="text-[11px] text-[#b4b8bb]">{disabledReason}</p>}
        <p className="text-[11px] font-semibold text-amber-200">Test it with your phone camera before printing.</p>
      </div>

      <div className="space-y-3 border-t border-white/10 pt-5">
        <div className={groupTitle}>Your style</div>
        <p className="text-[11px] text-[#878c8f] leading-relaxed">
          Saves the shapes, colors, frame and center image (if it&apos;s under 200 KB) in this browser. Your link, text, Wi-Fi password and contact details are never saved.
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onSave} className={`${button} border border-white/12 bg-[#191919] text-white hover:border-white/30`}>
            {justSaved ? <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
            <span aria-live="polite">{justSaved ? "Style saved" : "Save my style"}</span>
          </button>
          {savedExists && (
            <>
              <button type="button" onClick={onRestore} className={`${button} border border-white/12 bg-[#191919] text-white hover:border-white/30`}>
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Restore my saved style
              </button>
              <button type="button" onClick={onForget} className={`${button} text-[#b4b8bb] hover:text-white`}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Delete saved style
              </button>
            </>
          )}
        </div>
      </div>

      <div className="space-y-3 border-t border-white/10 pt-5">
        <div className={groupTitle}>Many codes at once</div>
        <p className="text-[11px] text-[#878c8f] leading-relaxed">
          Upload a CSV with two columns, <code className="font-mono text-[#d6d8da]">name,url</code>, up to {BULK_MAX_ROWS} rows. Every code gets the current style, and the ZIP includes a
          codes.csv list{tracked ? " with each short link and its private stats link" : ""}. {tracked ? "Tracked mode is on, so each link gets a short link." : "Static mode is on."}
        </p>
        <input ref={fileRef} type="file" accept=".csv,text/csv" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => {
          void readCsv(e.target.files?.[0]);
          e.target.value = "";
        }} />
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={bulkState.running} onClick={() => fileRef.current?.click()} className={`${button} border border-white/12 bg-[#191919] text-white hover:border-white/30`}>
            <FileArchive className="h-4 w-4" aria-hidden="true" />
            {bulk ? "Choose another CSV" : "Choose a CSV file"}
          </button>
          {bulk && <span className="text-[11px] text-[#b4b8bb] break-all">{bulk.fileName}</span>}
        </div>
        {bulk && (
          <div className="space-y-3 rounded-xl border border-white/10 bg-[#111111] p-4">
            <p className="text-xs text-white">
              {bulk.rows.length} code{bulk.rows.length === 1 ? "" : "s"} ready
              {bulk.errors.length ? `, ${bulk.errors.length} row${bulk.errors.length === 1 ? "" : "s"} skipped` : ""}
              {bulk.skipped ? `, ${bulk.skipped} past the ${BULK_MAX_ROWS}-row limit left out` : ""}.
            </p>
            {bulk.errors.length > 0 && (
              <ul className="max-h-24 overflow-auto text-[11px] text-amber-200 space-y-0.5">
                {bulk.errors.slice(0, 20).map((e) => (
                  <li key={e.line}>
                    Row {e.line}: {e.message}
                  </li>
                ))}
              </ul>
            )}
            <RadioCards
              label="Files in the ZIP"
              columns="grid-cols-2"
              size="sm"
              options={[
                { value: "png", label: `PNG (${Math.min(pngSize, BULK_PNG_MAX)} px)` },
                { value: "svg", label: "SVG (vector)" },
              ]}
              value={bulkFormat}
              onChange={(v) => setBulkFormat(v as "png" | "svg")}
            />
            {waitMinutes > 0 && (
              <p className="text-[11px] text-amber-200 leading-relaxed">
                Tracked mode creates up to {TRACKED_PER_WINDOW} short links every {WINDOW_MINUTES} minutes, so {toCreate} links take about {duration(waitMinutes)}. Keep this tab open, or switch to
                Static on the Content tab.
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" disabled={!bulkAllowed || disabled || bulkState.running || !bulk.rows.length || !engine} onClick={() => (onGateBulk ? onGateBulk(runBulk) : void runBulk())} className={`${button} bg-[#e40a2d] text-white hover:bg-[#ff1e42]`}>
                {bulkState.running ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <FileArchive className="h-4 w-4" aria-hidden="true" />}
                {bulkState.running ? `Making ${bulkState.done} of ${bulkState.total}…` : `Make ${bulk.rows.length} code${bulk.rows.length === 1 ? "" : "s"} (ZIP)`}
              </button>
              {bulkState.running && (
                <button type="button" onClick={() => (cancelRef.current.cancelled = true)} className={`${button} text-[#b4b8bb] hover:text-white`}>
                  Stop
                </button>
              )}
            </div>
            {bulkState.running && (
              <progress className="w-full accent-[#e40a2d]" max={bulkState.total} value={bulkState.done} aria-label="Codes made" />
            )}
          </div>
        )}
        <div aria-live="polite" className="text-[11px] space-y-1">
          {bulkState.note && <p className="text-[#d6d8da]">{bulkState.note}</p>}
          {bulkState.error && <p className="text-rose-300">{bulkState.error}</p>}
        </div>
      </div>
    </div>
  );
}
