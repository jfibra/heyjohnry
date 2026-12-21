/**
 * Sends regex tester runs to a Web Worker and stops any run that takes
 * longer than the time limit, so a runaway pattern can't freeze the page.
 * Without worker support, runs happen on the page.
 */
import { runRegex, type RunResult } from "./run.ts";

export interface RegexJob {
  id: number;
  pattern: string;
  flags: string;
  text: string;
  replacement: string | null;
}

export const TIME_LIMIT_MS = 1000;

export interface RegexRunner {
  run(job: Omit<RegexJob, "id">): Promise<RunResult>;
  dispose(): void;
}

export function createRegexRunner(limitMs = TIME_LIMIT_MS): RegexRunner {
  let worker: Worker | null = null;
  let failed = false;
  let nextId = 0;
  let pending: { id: number; resolve: (r: RunResult) => void; timer: ReturnType<typeof setTimeout> } | null = null;

  const stop = () => {
    worker?.terminate();
    worker = null;
  };

  const start = (): Worker | null => {
    if (worker || failed || typeof Worker === "undefined") return worker;
    try {
      // A classic worker, as Turbopack's worker bootstrap expects (see json/client.ts).
      const w = new Worker(new URL("./regex.worker.ts", import.meta.url), { name: "regex-tester" });
      w.onmessage = (event: MessageEvent<{ id: number; result: RunResult }>) => {
        if (!pending || event.data.id !== pending.id) return;
        clearTimeout(pending.timer);
        const { resolve } = pending;
        pending = null;
        resolve(event.data.result);
      };
      w.onerror = (event) => {
        event.preventDefault();
        failed = true;
        stop();
        if (pending) {
          clearTimeout(pending.timer);
          const { resolve } = pending;
          pending = null;
          resolve({ ok: false, error: "The tester stopped unexpectedly. Reload the page to try again." });
        }
      };
      worker = w;
    } catch {
      failed = true;
    }
    return worker;
  };

  return {
    run(job) {
      // A newer run replaces one still going: stop the worker, since a
      // running regex can't be interrupted any other way.
      if (pending) {
        clearTimeout(pending.timer);
        pending.resolve({ ok: false, error: "Replaced by a newer run.", stale: true });
        pending = null;
        stop();
      }
      const w = start();
      if (!w) return Promise.resolve(runRegex(job.pattern, job.flags, job.text, job.replacement));
      return new Promise((resolve) => {
        const id = ++nextId;
        const timer = setTimeout(() => {
          if (!pending || pending.id !== id) return;
          pending = null;
          stop();
          resolve({
            ok: false,
            timedOut: true,
            error: `Stopped after ${limitMs / 1000} second: this pattern backtracks too much on this text. Look for nested repeats such as (a+)+ or (.*)*, whose work can double with every extra character of text that doesn't match.`,
          });
        }, limitMs);
        pending = { id, resolve, timer };
        w.postMessage({ ...job, id } satisfies RegexJob);
      });
    },
    dispose() {
      if (pending) clearTimeout(pending.timer);
      pending = null;
      stop();
    },
  };
}
