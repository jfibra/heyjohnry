/**
 * Browser-only image encoding shared by the image compressor and resizer.
 * Everything runs on a canvas in the visitor's browser (an OffscreenCanvas
 * inside a Web Worker); nothing is uploaded.
 */

export type OutputMime = "image/jpeg" | "image/webp" | "image/png" | "image/avif";

export const EXTENSION: Record<OutputMime, string> = {
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/png": "png",
  "image/avif": "avif",
};

export type AnyCanvas = HTMLCanvasElement | OffscreenCanvas;

/** An OffscreenCanvas in a worker (no document there), a <canvas> on the page. */
export function makeCanvas(width: number, height: number): AnyCanvas {
  if (typeof document === "undefined") return new OffscreenCanvas(width, height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export function context2d(canvas: AnyCanvas): CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D {
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!ctx) throw new Error("Canvas is not supported in this browser.");
  return ctx;
}

/** Encodes a whole canvas to a custom format (lossy PNG, AVIF) at a quality from 0 to 1. */
export type Encoder = (canvas: AnyCanvas, quality: number) => Promise<Blob>;

/** 1 KB = 1,000 bytes here, so a "100 KB" result also passes forms that count 1 KB as 1,024 bytes. */
export const KB = 1000;
export const MB = 1000 * KB;

export interface EncodeResult {
  blob: Blob;
  width: number;
  height: number;
  /** Quality used (0–1); 1 for PNG. */
  quality: number;
  /** True when a size limit was given and the result is within it. */
  withinLimit: boolean;
  /** True when the dimensions had to shrink to meet the size limit. */
  downscaled: boolean;
}

/** Loads a File into an <img>, through an object URL that is revoked afterwards. */
export function loadImage(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("This file could not be read as an image."));
    };
    img.src = url;
  });
}

export function toBlob(canvas: AnyCanvas, mime: string, quality: number): Promise<Blob> {
  if ("convertToBlob" in canvas) return canvas.convertToBlob({ type: mime, quality });
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Your browser could not encode this image."))),
      mime,
      quality
    );
  });
}

/** The image at width × height; `background` fills behind it (null keeps transparency). */
export function draw(img: CanvasImageSource, width: number, height: number, background: string | null): AnyCanvas {
  const canvas = makeCanvas(width, height);
  const ctx = context2d(canvas);
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, width, height);
  return canvas;
}

const MIN_QUALITY = 0.1;
const MAX_QUALITY = 0.92;
const MIN_SIDE = 32;

/**
 * Encodes an image at the given size. With `maxBytes`, it searches for the
 * highest quality that fits (binary search, 7 steps by default), and when
 * even the lowest quality is too big it shrinks the dimensions and tries
 * again. Lossless PNG has no quality setting, so it can only shrink; lossy
 * PNG and AVIF pass their own `encode`.
 */
export async function encodeImage(
  img: CanvasImageSource,
  opts: {
    width: number;
    height: number;
    mime: OutputMime;
    /** Fixed quality (0–1) when there is no size limit. */
    quality?: number;
    maxBytes?: number;
    /** Painted behind the image. Default: white for JPEG (no transparency), none otherwise. */
    background?: string | null;
    /** A custom encoder with a quality setting (lossy PNG, AVIF). */
    encode?: Encoder;
    /** Binary search steps (fewer for slow encoders). */
    steps?: number;
  }
): Promise<EncodeResult> {
  const { mime, maxBytes } = opts;
  const background = opts.background !== undefined ? opts.background : mime === "image/jpeg" ? "#ffffff" : null;
  const encode: Encoder = opts.encode ?? ((canvas, q) => toBlob(canvas, mime, q));
  const lossless = mime === "image/png" && !opts.encode;
  let width = Math.max(1, Math.round(opts.width));
  let height = Math.max(1, Math.round(opts.height));

  if (!maxBytes) {
    const quality = lossless ? 1 : opts.quality ?? 0.8;
    const blob = await encode(draw(img, width, height, background), quality);
    return { blob, width, height, quality, withinLimit: true, downscaled: false };
  }

  let downscaled = false;
  let smallest: EncodeResult | null = null;

  for (let round = 0; round < 10; round++) {
    const canvas = draw(img, width, height, background);

    if (lossless) {
      const blob = await toBlob(canvas, mime, 1);
      const result = { blob, width, height, quality: 1, withinLimit: blob.size <= maxBytes, downscaled };
      if (result.withinLimit) return result;
      smallest = result;
    } else {
      let lo = MIN_QUALITY;
      let hi = MAX_QUALITY;
      let best: Blob | null = null;
      let bestQ = lo;
      // Try the top quality first: many images already fit.
      const top = await encode(canvas, hi);
      if (top.size <= maxBytes) {
        return { blob: top, width, height, quality: hi, withinLimit: true, downscaled };
      }
      for (let step = 0; step < (opts.steps ?? 7); step++) {
        const q = (lo + hi) / 2;
        const blob = await encode(canvas, q);
        if (blob.size <= maxBytes) {
          best = blob;
          bestQ = q;
          lo = q;
        } else {
          hi = q;
        }
      }
      if (!best) {
        const floor = await encode(canvas, MIN_QUALITY);
        if (floor.size <= maxBytes) {
          best = floor;
          bestQ = MIN_QUALITY;
        } else {
          smallest = { blob: floor, width, height, quality: MIN_QUALITY, withinLimit: false, downscaled };
        }
      }
      if (best) return { blob: best, width, height, quality: bestQ, withinLimit: true, downscaled };
    }

    // Too big even at the lowest quality: shrink by the square root of the
    // overshoot (file size scales roughly with pixel count), with a margin.
    const overshoot = (smallest?.blob.size ?? maxBytes * 2) / maxBytes;
    const scale = Math.min(0.9, Math.sqrt(1 / overshoot) * 0.95);
    const nextWidth = Math.round(width * scale);
    const nextHeight = Math.round(height * scale);
    if (Math.min(nextWidth, nextHeight) < MIN_SIDE) break;
    width = nextWidth;
    height = nextHeight;
    downscaled = true;
  }

  // Could not reach the limit: return the smallest file produced.
  return smallest as EncodeResult;
}

/** "84.2 KB", "1.36 MB" (1 KB = 1,000 bytes, matching the size limits). */
export function formatBytes(bytes: number): string {
  if (bytes < KB) return `${bytes} bytes`;
  if (bytes < MB) return `${(bytes / KB).toFixed(1).replace(/\.0$/, "")} KB`;
  return `${(bytes / MB).toFixed(2).replace(/\.?0+$/, "")} MB`;
}

/**
 * Which file to offer after compressing: the new one only when it's
 * actually smaller. A re-encode can grow an already optimized image (a
 * 235 KB PNG became a 436 KB JPG), and that must never be offered.
 */
export function pickSmaller(originalBytes: number, outputBytes: number): "output" | "original" {
  return outputBytes < originalBytes ? "output" : "original";
}

/**
 * The image drawn at the target size following a crop / fit / stretch plan
 * (see resize-geometry.ts). `background` fills the padding of a fitted
 * image; null leaves it transparent.
 */
export function composeImage(
  img: CanvasImageSource,
  plan: { sx: number; sy: number; sw: number; sh: number; dx: number; dy: number; dw: number; dh: number; padded: boolean },
  width: number,
  height: number,
  background: string | null,
  target?: HTMLCanvasElement,
): HTMLCanvasElement {
  const canvas = target ?? document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not supported in this browser.");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (plan.padded && background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, plan.sx, plan.sy, plan.sw, plan.sh, plan.dx, plan.dy, plan.dw, plan.dh);
  return canvas;
}
