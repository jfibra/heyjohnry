/**
 * Sends the JSON formatter's jobs to a Web Worker, started on first use.
 * If a worker can't start (or crashes), the same code runs on the page.
 */
import type { JobRequest, JobResponse, JobState } from "./jobs.ts";

export { MAX_BYTES } from "./limits.ts";

let worker: Worker | null = null;
/** Ids on the wire are the client's own, so callers' ids never clash. */
let wireId = 0;
let workerFailed = false;
const waiting = new Map<number, { req: JobRequest; resolve: (r: JobResponse) => void }>();
let local: { handle: (req: JobRequest, state: JobState) => Promise<JobResponse>; state: JobState } | null = null;

async function runLocally(req: JobRequest): Promise<JobResponse> {
  if (!local) {
    const jobs = await import("./jobs.ts");
    local = { handle: jobs.handleJob, state: jobs.createState() };
  }
  return local.handle(req, local.state);
}

function startWorker(): Worker | null {
  if (worker || workerFailed || typeof Worker === "undefined") return worker;
  try {
    // A classic worker: Turbopack's worker bootstrap loads its chunks with importScripts.
    const w = new Worker(new URL("./json.worker.ts", import.meta.url), { name: "json-formatter" });
    w.onmessage = (event: MessageEvent<JobResponse>) => {
      const job = waiting.get(event.data.id);
      waiting.delete(event.data.id);
      job?.resolve({ ...event.data, id: job.req.id } as JobResponse);
    };
    w.onerror = (event) => {
      event.preventDefault();
      workerFailed = true;
      w.terminate();
      worker = null;
      // Finish anything that was waiting on the page instead.
      const jobs = [...waiting.values()];
      waiting.clear();
      for (const job of jobs) void runLocally(job.req).then(job.resolve);
    };
    worker = w;
  } catch {
    workerFailed = true;
  }
  return worker;
}

export function runJob(req: JobRequest): Promise<JobResponse> {
  const w = startWorker();
  if (!w) return runLocally(req);
  return new Promise((resolve) => {
    const id = ++wireId;
    waiting.set(id, { req, resolve });
    w.postMessage({ ...req, id });
  });
}

/** True once jobs run in a worker (for the tests and the status line). */
export const usingWorker = () => worker !== null;
