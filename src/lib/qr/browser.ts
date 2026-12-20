/**
 * Browser-only helpers for the QR code generator: PNG from the SVG, the
 * in-browser scan check, safe image uploads, PDF and ZIP. The decoder, PDF
 * and ZIP libraries are loaded only when first needed.
 */
import { SAVED_IMAGE_MAX_BYTES, dataUrlBytes } from "./style.ts";

/** zxing-wasm's decoder, served from this site (see tests/qr.test.ts), never from a CDN. */
export const ZXING_WASM_URL = "/vendor/zxing/zxing_reader-3.1.9.wasm";

export const UPLOAD_TYPES = ["image/png", "image/jpeg", "image/svg+xml", "image/webp"] as const;
export const UPLOAD_MAX_BYTES = 2 * 1024 * 1024;

function viewBoxSize(svg: string): { w: number; h: number } {
  const m = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg);
  return m ? { w: Number(m[1]), h: Number(m[2]) } : { w: 1, h: 1 };
}

/** Pixel size for a given width, keeping the code's (and frame's) proportions. */
export function pixelSize(svg: string, width: number): { width: number; height: number } {
  const vb = viewBoxSize(svg);
  return { width, height: Math.round((width * vb.h) / vb.w) };
}

/** The same SVG with its root width/height set, so browsers rasterize it sharply at that size. */
function sized(svg: string, width: number, height: number): string {
  return svg.replace(/^<svg([^>]*?) width="[^"]*" height="[^"]*"/, `<svg$1 width="${width}" height="${height}"`);
}

async function loadImage(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.decoding = "async";
  img.src = src;
  await img.decode();
  return img;
}

/** Draws the SVG on a canvas `width` px wide. `background` fills behind it (for scanning); leave it out to keep transparency. */
export async function svgToCanvas(svg: string, width: number, background?: string): Promise<HTMLCanvasElement> {
  const size = pixelSize(svg, width);
  const url = URL.createObjectURL(new Blob([sized(svg, size.width, size.height)], { type: "image/svg+xml" }));
  try {
    const img = await loadImage(url);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is not available.");
    if (background) {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, size.width, size.height);
    }
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, size.width, size.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function svgToPng(svg: string, width: number): Promise<Blob> {
  const canvas = await svgToCanvas(svg, width);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("PNG export failed."))), "image/png"));
}

type Zxing = typeof import("zxing-wasm/reader");
let decoder: Promise<Zxing> | null = null;

/** Starts loading the decoder (about 400 KB) in the background. */
export function loadDecoder(): Promise<Zxing> {
  decoder ??= import("zxing-wasm/reader").then(async (z) => {
    await z.prepareZXingModule({
      overrides: { locateFile: (path: string, prefix: string) => (path.endsWith(".wasm") ? ZXING_WASM_URL : prefix + path) },
      fireImmediately: true,
    });
    return z;
  });
  decoder.catch(() => {
    decoder = null;
  });
  return decoder;
}

/**
 * Reads the rendered code back, as a phone would on white paper, without
 * the "inverted" fallback (many phone cameras don't have it). True when it
 * finds exactly the text that was encoded.
 */
export async function scanSvg(svg: string, expected: string): Promise<boolean> {
  const z = await loadDecoder();
  const canvas = await svgToCanvas(svg, 480, "#ffffff");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available.");
  const results = await z.readBarcodes(ctx.getImageData(0, 0, canvas.width, canvas.height), {
    formats: ["QRCode"],
    tryInvert: false,
    maxNumberOfSymbols: 1,
  });
  return results.some((r) => r.isValid && r.text === expected);
}

export class UploadError extends Error {}

/**
 * Turns an uploaded image into a PNG data URL, at most 512 px and under
 * 200 KB. Every format, SVG included, is drawn onto a canvas first: an SVG
 * shown as an image never runs scripts, and the PNG that comes out can't
 * carry any. Nothing leaves the browser.
 */
export async function readUpload(file: File): Promise<{ dataUrl: string; width: number; height: number }> {
  if (!(UPLOAD_TYPES as readonly string[]).includes(file.type)) throw new UploadError("Choose a PNG, JPG, SVG or WebP image.");
  if (file.size > UPLOAD_MAX_BYTES) throw new UploadError("Choose an image under 2 MB.");
  const url = URL.createObjectURL(file);
  try {
    let img: HTMLImageElement;
    try {
      img = await loadImage(url);
    } catch {
      throw new UploadError("This image couldn't be read. Try another file.");
    }
    // An SVG without its own size is drawn as a square.
    const w0 = img.naturalWidth || 512;
    const h0 = img.naturalHeight || 512;
    let scale = Math.min(1, 512 / Math.max(w0, h0));
    for (;;) {
      const width = Math.max(1, Math.round(w0 * scale));
      const height = Math.max(1, Math.round(h0 * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new UploadError("This browser can't read images.");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, width, height);
      const dataUrl = canvas.toDataURL("image/png");
      if (dataUrlBytes(dataUrl) < SAVED_IMAGE_MAX_BYTES || Math.max(width, height) <= 96) return { dataUrl, width, height };
      scale *= 0.75;
    }
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** A vector PDF one code wide (`widthPt` points), transparent background kept. */
export async function svgToPdf(svg: string, widthPt = 360): Promise<Blob> {
  const [{ jsPDF }, { svg2pdf }] = await Promise.all([import("jspdf"), import("svg2pdf.js")]);
  const vb = viewBoxSize(svg);
  const width = widthPt;
  const height = (widthPt * vb.h) / vb.w;
  const doc = new jsPDF({ unit: "pt", format: [width, height], orientation: width >= height ? "landscape" : "portrait", compress: true });
  const holder = document.createElement("div");
  holder.style.cssText = "position:fixed;left:-10000px;top:0;width:0;height:0;overflow:hidden";
  holder.innerHTML = svg;
  document.body.appendChild(holder);
  try {
    const el = holder.querySelector("svg");
    if (!el) throw new Error("PDF export failed.");
    await svg2pdf(el, doc, { x: 0, y: 0, width, height });
  } finally {
    holder.remove();
  }
  return doc.output("blob");
}

export async function makeZip(files: { name: string; data: Uint8Array; compress?: boolean }[]): Promise<Blob> {
  const { zipSync } = await import("fflate");
  const entries: Record<string, [Uint8Array, { level: 0 | 6 }]> = {};
  for (const f of files) entries[f.name] = [f.data, { level: f.compress ? 6 : 0 }];
  const zipped = zipSync(entries);
  return new Blob([zipped.buffer.slice(zipped.byteOffset, zipped.byteOffset + zipped.byteLength) as ArrayBuffer], { type: "application/zip" });
}

export function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function copyPng(blob: Blob) {
  await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
}
