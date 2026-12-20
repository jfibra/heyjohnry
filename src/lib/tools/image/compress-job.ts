/**
 * Compresses one image: in a Web Worker on an OffscreenCanvas
 * (compress.worker.ts), or on the page when workers can't draw.
 *
 * - The photo is decoded the right way up (EXIF orientation applied), so a
 *   re-encoded file needs no metadata to display correctly.
 * - Metadata (camera data, GPS location, XMP, comments) is removed by
 *   default; with keepMetadata, a JPEG saved as JPEG gets its EXIF back.
 * - JPEG can't hold transparency: transparent areas are filled with `fill`
 *   and the result says so. WebP, AVIF and PNG keep it.
 * - Lossy PNG reduces colors (png-quant.ts); AVIF uses jSquash's libavif
 *   build (WebAssembly, loaded the first time AVIF is chosen).
 * - A result bigger than the original is never offered: the original is
 *   kept (without its metadata, unless asked to keep it).
 */

import { context2d, draw, encodeImage, pickSmaller, type AnyCanvas, type Encoder, type OutputMime } from "../encode-image.ts";
import { copyJpegExif, sniff, stripMetadata } from "./meta.ts";
import { colorsForQuality, encodePngColors } from "./png-quant.ts";

export interface CompressSettings {
  /** Target size in bytes, or null to use `quality`. */
  target: number | null;
  /** 20–95. */
  quality: number;
  mime: OutputMime;
  /** PNG: reduce colors (smaller) instead of lossless. */
  pngLossy: boolean;
  /** JPEG background behind transparent areas. */
  fill: string;
  keepMetadata: boolean;
}

export interface CompressResult {
  blob: Blob;
  width: number;
  height: number;
  mime: string;
  withinLimit: boolean;
  downscaled: boolean;
  keptOriginal: boolean;
  /** Why the original was kept: it already fit the target, or the new file came out bigger. */
  keptBecause?: "fits" | "larger";
  /** Size of the converted file when it was bigger than the original (and not offered). */
  rejectedSize?: number;
  hasAlpha: boolean;
  /** Transparent areas were filled (saved as JPEG). */
  filled: boolean;
  /** Metadata the original had ("camera data (EXIF)", "GPS location", …). */
  metadata: string[];
  /** The metadata is in the result (keepMetadata, JPEG to JPEG). */
  metadataKept: boolean;
}

const KIND_MIME = { jpeg: "image/jpeg", png: "image/png", webp: "image/webp" } as const;

interface Decoded {
  source: CanvasImageSource;
  width: number;
  height: number;
  close(): void;
}

async function decode(file: Blob): Promise<Decoded> {
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    try {
      bmp = await createImageBitmap(file);
    } catch {
      throw new Error("This file could not be read as an image.");
    }
  }
  return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
}

/** Any pixel less than fully opaque? Checked on a copy at most 1024 px wide. */
function detectAlpha(src: CanvasImageSource, width: number, height: number): boolean {
  const scale = Math.min(1, 1024 / Math.max(width, height));
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  const data = context2d(draw(src, w, h, null)).getImageData(0, 0, w, h).data;
  for (let i = 3; i < data.length; i += 4) if (data[i] < 255) return true;
  return false;
}

const pixels = (canvas: AnyCanvas) => context2d(canvas).getImageData(0, 0, canvas.width, canvas.height);

const pngLossy: Encoder = async (canvas, q) =>
  new Blob([encodePngColors(pixels(canvas).data, canvas.width, canvas.height, colorsForQuality(q)) as BlobPart], { type: "image/png" });

let avifModule: Promise<typeof import("./avif.ts")> | null = null;
/** Quality 0.1–0.95 → libavif 10–80 (AVIF looks as good as JPEG at a lower number). */
export const avifQuality = (q: number) => Math.round(10 + (Math.min(0.95, Math.max(0.1, q)) - 0.1) * (70 / 0.85));
const avif: Encoder = async (canvas, q) => {
  avifModule ??= import("./avif.ts");
  const { encodeAvif } = await avifModule;
  return new Blob([(await encodeAvif(pixels(canvas) as ImageData, avifQuality(q))) as BlobPart], { type: "image/avif" });
};

export async function compressFile(file: Blob, s: CompressSettings): Promise<CompressResult> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniff(bytes);
  const type = file.type || (kind !== "other" ? KIND_MIME[kind] : "application/octet-stream");
  const stripped = stripMetadata(bytes);
  const metadata = stripped.removed;
  // The original as it would be offered: without metadata unless it's kept.
  const original = s.keepMetadata || stripped.bytes === bytes ? file : new Blob([stripped.bytes as BlobPart], { type });

  const img = await decode(file);
  try {
    const hasAlpha = kind !== "jpeg" && detectAlpha(img.source, img.width, img.height);
    const keep = (because: "fits" | "larger", rejectedSize?: number): CompressResult => ({
      blob: original,
      width: img.width,
      height: img.height,
      mime: type,
      withinLimit: s.target ? original.size <= s.target : true,
      downscaled: false,
      keptOriginal: true,
      keptBecause: because,
      rejectedSize,
      hasAlpha,
      filled: false,
      metadata,
      metadataKept: s.keepMetadata && metadata.length > 0,
    });

    // Already small enough in the chosen format: keep the original bytes.
    if (s.target && original.size <= s.target && type === s.mime) return keep("fits");

    const encode = s.mime === "image/avif" ? avif : s.mime === "image/png" && s.pngLossy ? pngLossy : undefined;
    const out = await encodeImage(img.source, {
      width: img.width,
      height: img.height,
      mime: s.mime,
      quality: s.quality / 100,
      maxBytes: s.target ?? undefined,
      background: s.mime === "image/jpeg" ? s.fill : null,
      encode,
      // AVIF and color reduction are slower: fewer tries when aiming at a size.
      steps: s.mime === "image/avif" ? 4 : encode ? 5 : 7,
    });

    let blob = out.blob;
    const exifBack = s.keepMetadata && s.mime === "image/jpeg" && kind === "jpeg" && metadata.length > 0;
    if (exifBack) blob = new Blob([copyJpegExif(bytes, new Uint8Array(await blob.arrayBuffer())) as BlobPart], { type: "image/jpeg" });

    // Bigger than what the visitor started with: keep the original.
    if (pickSmaller(original.size, blob.size) === "original") return keep("larger", blob.size);

    return {
      blob,
      width: out.width,
      height: out.height,
      mime: s.mime,
      withinLimit: out.withinLimit,
      downscaled: out.downscaled,
      keptOriginal: false,
      hasAlpha,
      filled: hasAlpha && s.mime === "image/jpeg",
      metadata,
      metadataKept: exifBack,
    };
  } finally {
    img.close();
  }
}
