/** The image resizer's jobs, run in Web Workers (worker-pool.ts). */
import type { ResizeRequest, ResizeResult } from "./resize-job.ts";
import { createPool } from "./worker-pool.ts";

const pool = createPool<ResizeRequest, ResizeResult>(
  // A classic worker: Turbopack's worker bootstrap loads its chunks with importScripts.
  () => new Worker(new URL("./resize.worker.ts", import.meta.url), { name: "image-resizer" }),
  async (req) => (await import("./resize-job.ts")).resizeFile(req),
  "Could not resize this image."
);

export const resizeInWorker = (req: ResizeRequest) => pool.run(req);
