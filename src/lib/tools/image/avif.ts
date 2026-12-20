/**
 * AVIF encoding with jSquash's libavif build (Apache-2.0), single-threaded
 * (threads would need cross-origin isolation, which this site doesn't use).
 * Browsers can show AVIF but their canvas can't write it, so this
 * WebAssembly module (about 3.5 MB) does, loaded the first time AVIF is
 * chosen. Runs in the image compressor's worker.
 */
import factory from "@jsquash/avif/codec/enc/avif_enc.js";
import type { AVIFModule } from "@jsquash/avif/codec/enc/avif_enc.d.ts";
import { defaultOptions } from "@jsquash/avif/meta.js";

let ready: Promise<AVIFModule> | null = null;

export async function encodeAvif(image: ImageData, quality: number, speed = 8): Promise<Uint8Array> {
  ready ??= factory({ noInitialRun: true }) as Promise<AVIFModule>;
  const avif = await ready;
  const out = avif.encode(new Uint8Array(image.data.buffer, image.data.byteOffset, image.data.byteLength), image.width, image.height, {
    ...defaultOptions,
    quality: Math.max(0, Math.min(100, Math.round(quality))),
    speed,
  });
  if (!out) throw new Error("This image could not be saved as AVIF.");
  // A copy: the result is a view into the module's memory.
  return out.slice();
}
