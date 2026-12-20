/**
 * Runs compress-job.ts in a small pool of Web Workers (two at most, fewer
 * on single-core devices), started on first use. Jobs from an older run are
 * dropped before they start. If workers can't draw (no OffscreenCanvas) or
 * fail to start, jobs run on the page instead.
 */
import type { CompressResult, CompressSettings } from "./compress-job.ts";

export type JobOutcome = { ok: true; result: CompressResult } | { ok: false; error: string } | { ok: false; cancelled: true };

interface Job {
  id: number;
  run: number;
  file: Blob;
  settings: CompressSettings;
  resolve: (o: JobOutcome) => void;
}

const queue: Job[] = [];
const idle: Worker[] = [];
const busy = new Map<Worker, Job>();
let started = false;
let useWorkers = true;
let nextId = 0;
let latestRun = 0;

async function runLocally(job: Job): Promise<void> {
  try {
    const { compressFile } = await import("./compress-job.ts");
    job.resolve({ ok: true, result: await compressFile(job.file, job.settings) });
  } catch (err) {
    job.resolve({ ok: false, error: err instanceof Error ? err.message : "Could not compress this image." });
  }
}

function giveUpOnWorkers() {
  useWorkers = false;
  for (const w of [...idle, ...busy.keys()]) w.terminate();
  const unfinished = [...busy.values(), ...queue.splice(0)];
  idle.length = 0;
  busy.clear();
  for (const job of unfinished) void runLocally(job);
}

function start() {
  if (started) return;
  started = true;
  const size = Math.max(1, Math.min(2, (globalThis.navigator?.hardwareConcurrency ?? 2) - 1));
  try {
    for (let i = 0; i < size; i++) {
      // A classic worker: Turbopack's worker bootstrap loads its chunks with importScripts.
      const w = new Worker(new URL("./compress.worker.ts", import.meta.url), { name: "image-compressor" });
      w.onmessage = (event: MessageEvent<{ id: number; ok: boolean; result?: CompressResult; error?: string; unsupported?: boolean }>) => {
        const job = busy.get(w);
        busy.delete(w);
        idle.push(w);
        if (event.data.unsupported) {
          if (job) queue.unshift(job);
          giveUpOnWorkers();
          return;
        }
        if (job) job.resolve(event.data.ok ? { ok: true, result: event.data.result as CompressResult } : { ok: false, error: event.data.error ?? "Could not compress this image." });
        pump();
      };
      w.onerror = (event) => {
        event.preventDefault();
        giveUpOnWorkers();
      };
      idle.push(w);
    }
  } catch {
    giveUpOnWorkers();
  }
}

function pump() {
  while (useWorkers && idle.length && queue.length) {
    const job = queue.shift() as Job;
    if (job.run < latestRun) {
      job.resolve({ ok: false, cancelled: true });
      continue;
    }
    const w = idle.pop() as Worker;
    busy.set(w, job);
    w.postMessage({ id: job.id, file: job.file, settings: job.settings });
  }
}

/** Compresses `file`; jobs of runs older than the newest one are cancelled before they start. */
export function compress(file: Blob, settings: CompressSettings, run: number): Promise<JobOutcome> {
  latestRun = Math.max(latestRun, run);
  return new Promise((resolve) => {
    const job: Job = { id: ++nextId, run, file, settings, resolve };
    if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") useWorkers = false;
    if (!useWorkers) {
      void runLocally(job);
      return;
    }
    start();
    if (!useWorkers) {
      void runLocally(job);
      return;
    }
    queue.push(job);
    pump();
  });
}

/** Drops queued jobs older than `run` (a new run replaces them). */
export function cancelBefore(run: number) {
  latestRun = Math.max(latestRun, run);
  for (let i = queue.length - 1; i >= 0; i--) {
    if (queue[i].run < run) queue.splice(i, 1)[0].resolve({ ok: false, cancelled: true });
  }
}
