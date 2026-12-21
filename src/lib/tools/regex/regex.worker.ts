/// <reference lib="webworker" />
/**
 * Runs the regex tester's patterns off the main thread. A pattern that
 * backtracks for ever only blocks this worker, which the page then stops.
 */
import { runRegex } from "./run.ts";
import type { RegexJob } from "./client.ts";

const scope = self as unknown as DedicatedWorkerGlobalScope;

scope.onmessage = (event: MessageEvent<RegexJob>) => {
  const { id, pattern, flags, text, replacement } = event.data;
  let result;
  try {
    result = runRegex(pattern, flags, text, replacement);
  } catch (err) {
    result = { ok: false as const, error: err instanceof Error ? err.message : String(err) };
  }
  scope.postMessage({ id, result });
};
