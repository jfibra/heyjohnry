/**
 * Resizes one image in a Web Worker (resize.worker.ts): the chosen part of
 * the photo is resampled with pica (MIT; its "mks2013" filter resizes and
 * sharpens in one pass, the same in every browser), placed on the new
 * canvas (with padding for "fit") and saved, within a size limit if one
 * was set. Photos are decoded the right way up (EXIF orientation).
 */
import type { Pica } from "pica/pica_main";
import { context2d, encodeImage, makeCanvas, type OutputMime } from "../encode-image.ts";
import type { DrawPlan } from "../resize-geometry.ts";

export interface ResizeRequest {
  file: Blob;
  plan: DrawPlan;
  width: number;
  height: number;
  /** Fills padding (fit mode); null leaves it transparent. */
  background: string | null;
  mime: OutputMime;
  quality: number;
  maxBytes?: number;
}

export interface ResizeResult {
  blob: Blob;
  width: number;
  height: number;
  withinLimit: boolean;
  downscaled: boolean;
}

let picaReady: Promise<Pica> | null = null;
function getPica(): Promise<Pica> {
  // No workers of its own (this runs in one). WebAssembly only in the worker,
  // whose policy allows it; on the page (fallback) plain JavaScript.
  const features: ("js" | "wasm")[] = typeof document === "undefined" ? ["js", "wasm"] : ["js"];
  picaReady ??= import("pica/pica_main").then(({ default: createPica }) => createPica({ features }).init());
  return picaReady;
}

async function decode(file: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    try {
      return await createImageBitmap(file);
    } catch {
      throw new Error("This file could not be read as an image.");
    }
  }
}

export async function resizeFile(req: ResizeRequest): Promise<ResizeResult> {
  const { plan } = req;
  const bmp = await decode(req.file);
  try {
    // The part of the photo to keep, at full resolution.
    const sw = Math.max(1, Math.round(plan.sw));
    const sh = Math.max(1, Math.round(plan.sh));
    const part = makeCanvas(sw, sh);
    context2d(part).drawImage(bmp, plan.sx, plan.sy, plan.sw, plan.sh, 0, 0, sw, sh);

    const dw = Math.max(1, Math.round(plan.dw));
    const dh = Math.max(1, Math.round(plan.dh));
    let scaled = part;
    if (dw !== sw || dh !== sh) {
      scaled = makeCanvas(dw, dh);
      await (await getPica()).resize(part, scaled, { filter: "mks2013" });
    }

    const out = makeCanvas(req.width, req.height);
    const ctx = context2d(out);
    if (plan.padded && req.background) {
      ctx.fillStyle = req.background;
      ctx.fillRect(0, 0, req.width, req.height);
    }
    ctx.drawImage(scaled, Math.round(plan.dx), Math.round(plan.dy));

    const result = await encodeImage(out, {
      width: req.width,
      height: req.height,
      mime: req.mime,
      quality: req.quality,
      maxBytes: req.maxBytes,
      // Padding was painted above; JPEG's white fill only matters for transparent pixels.
      background: req.mime === "image/jpeg" ? req.background ?? "#ffffff" : null,
    });
    return { blob: result.blob, width: result.width, height: result.height, withinLimit: result.withinLimit, downscaled: result.downscaled };
  } finally {
    bmp.close();
  }
}
