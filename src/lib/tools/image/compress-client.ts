/** The image compressor's jobs, run in Web Workers (worker-pool.ts). */
import type { CompressResult, CompressSettings } from "./compress-job.ts";
import { createPool, type Outcome } from "./worker-pool.ts";

export type JobOutcome = Outcome<CompressResult>;

const pool = createPool<{ file: Blob; settings: CompressSettings }, CompressResult>(
  // A classic worker: Turbopack's worker bootstrap loads its chunks with importScripts.
  () => new Worker(new URL("./compress.worker.ts", import.meta.url), { name: "image-compressor" }),
  async ({ file, settings }) => (await import("./compress-job.ts")).compressFile(file, settings),
  "Could not compress this image."
);

/** Compresses `file`; jobs of runs older than the newest one are cancelled before they start. */
export const compress = (file: Blob, settings: CompressSettings, run: number) => pool.run({ file, settings }, run);

/** Drops queued jobs older than `run` (a new run replaces them). */
export const cancelBefore = (run: number) => pool.cancelBefore(run);
