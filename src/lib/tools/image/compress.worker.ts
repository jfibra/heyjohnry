/// <reference lib="webworker" />
/**
 * Compresses images off the main thread (see compress-job.ts), so a batch
 * of 50 photos never freezes the page. Needs OffscreenCanvas; without it
 * the page does the work itself (compress-client.ts).
 */
import { compressFile, type CompressSettings } from "./compress-job.ts";

const scope = self as unknown as DedicatedWorkerGlobalScope;

scope.onmessage = async (event: MessageEvent<{ id: number; file: Blob; settings: CompressSettings }>) => {
  const { id, file, settings } = event.data;
  if (typeof OffscreenCanvas === "undefined") {
    scope.postMessage({ id, ok: false, unsupported: true });
    return;
  }
  try {
    scope.postMessage({ id, ok: true, result: await compressFile(file, settings) });
  } catch (err) {
    scope.postMessage({ id, ok: false, error: err instanceof Error ? err.message : "Could not compress this image." });
  }
};
