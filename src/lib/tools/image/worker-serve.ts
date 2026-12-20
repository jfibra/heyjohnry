/// <reference lib="webworker" />
/** The worker side of worker-pool.ts: answers each { id, req } with the handler's result. */
export function serve<Req, Res>(handle: (req: Req) => Promise<Res>, fallbackError: string) {
  const scope = self as unknown as DedicatedWorkerGlobalScope;
  scope.onmessage = async (event: MessageEvent<{ id: number; req: Req }>) => {
    const { id, req } = event.data;
    // Drawing needs OffscreenCanvas; without it the page does the work.
    if (typeof OffscreenCanvas === "undefined") {
      scope.postMessage({ id, ok: false, unsupported: true });
      return;
    }
    try {
      scope.postMessage({ id, ok: true, result: await handle(req) });
    } catch (err) {
      scope.postMessage({ id, ok: false, error: err instanceof Error ? err.message : fallbackError });
    }
  };
}
