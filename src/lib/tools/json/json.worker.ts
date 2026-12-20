/// <reference lib="webworker" />
/**
 * Runs the JSON formatter's jobs off the main thread (see jobs.ts), so
 * formatting or converting a 10 MB file never freezes the page.
 */
import { createState, handleJob, type JobRequest, type JobResponse } from "./jobs.ts";

const state = createState();
const scope = self as unknown as DedicatedWorkerGlobalScope;

scope.onmessage = async (event: MessageEvent<JobRequest>) => {
  const req = event.data;
  let res: JobResponse;
  try {
    res = await handleJob(req, state);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    res = { kind: req.kind, id: req.id, ok: false, error: { message, line: 1, column: 1, offset: 0 }, where: "data" } as JobResponse;
  }
  scope.postMessage(res);
};
