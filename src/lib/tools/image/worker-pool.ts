/**
 * A small pool of Web Workers for the image tools, started on first use
 * (two workers at most, one on single-core devices). Jobs from an older
 * run can be dropped before they start. If workers can't draw (no
 * OffscreenCanvas) or fail to start, jobs run on the page instead.
 *
 * The caller creates each Worker itself, because Turbopack only bundles a
 * worker written as `new Worker(new URL("./x.worker.ts", import.meta.url))`.
 * Workers answer with serve() from worker-serve.ts.
 */

export type Outcome<Res> = { ok: true; result: Res } | { ok: false; error: string } | { ok: false; cancelled: true };

interface Job<Req, Res> {
  id: number;
  run: number;
  req: Req;
  resolve: (o: Outcome<Res>) => void;
}

export interface Reply<Res> {
  id: number;
  ok: boolean;
  result?: Res;
  error?: string;
  unsupported?: boolean;
}

export interface Pool<Req, Res> {
  /** Runs a job; with `run`, it is cancelled if a newer run starts before a worker picks it up. */
  run(req: Req, run?: number): Promise<Outcome<Res>>;
  /** Drops queued jobs older than `run`. */
  cancelBefore(run: number): void;
}

export function createPool<Req, Res>(make: () => Worker, local: (req: Req) => Promise<Res>, fallbackError: string): Pool<Req, Res> {
  const queue: Job<Req, Res>[] = [];
  const idle: Worker[] = [];
  const busy = new Map<Worker, Job<Req, Res>>();
  let started = false;
  let useWorkers = true;
  let nextId = 0;
  let latestRun = 0;

  async function runLocally(job: Job<Req, Res>) {
    try {
      job.resolve({ ok: true, result: await local(job.req) });
    } catch (err) {
      job.resolve({ ok: false, error: err instanceof Error ? err.message : fallbackError });
    }
  }

  function giveUp() {
    useWorkers = false;
    for (const w of [...idle, ...busy.keys()]) w.terminate();
    const unfinished = [...busy.values(), ...queue.splice(0)];
    idle.length = 0;
    busy.clear();
    for (const job of unfinished) void runLocally(job);
  }

  function pump() {
    while (useWorkers && idle.length && queue.length) {
      const job = queue.shift() as Job<Req, Res>;
      if (job.run < latestRun) {
        job.resolve({ ok: false, cancelled: true });
        continue;
      }
      const w = idle.pop() as Worker;
      busy.set(w, job);
      w.postMessage({ id: job.id, req: job.req });
    }
  }

  function start() {
    if (started) return;
    started = true;
    const size = Math.max(1, Math.min(2, (globalThis.navigator?.hardwareConcurrency ?? 2) - 1));
    try {
      for (let i = 0; i < size; i++) {
        const w = make();
        w.onmessage = (event: MessageEvent<Reply<Res>>) => {
          const job = busy.get(w);
          busy.delete(w);
          idle.push(w);
          if (event.data.unsupported) {
            if (job) queue.unshift(job);
            giveUp();
            return;
          }
          if (job) job.resolve(event.data.ok ? { ok: true, result: event.data.result as Res } : { ok: false, error: event.data.error ?? fallbackError });
          pump();
        };
        w.onerror = (event) => {
          event.preventDefault();
          giveUp();
        };
        idle.push(w);
      }
    } catch {
      giveUp();
    }
  }

  return {
    run(req, run = 0) {
      latestRun = Math.max(latestRun, run);
      return new Promise((resolve) => {
        const job: Job<Req, Res> = { id: ++nextId, run, req, resolve };
        if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") useWorkers = false;
        if (useWorkers) start();
        if (!useWorkers) {
          void runLocally(job);
          return;
        }
        queue.push(job);
        pump();
      });
    },
    cancelBefore(run) {
      latestRun = Math.max(latestRun, run);
      for (let i = queue.length - 1; i >= 0; i--) {
        if (queue[i].run < run) queue.splice(i, 1)[0].resolve({ ok: false, cancelled: true });
      }
    },
  };
}
