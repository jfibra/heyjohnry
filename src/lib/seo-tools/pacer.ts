/**
 * Paces requests to each site: at most `perSecond` request starts a second
 * per site, counting www.example.com and example.com as one site. The
 * crawlers pass it to fetchUrl as beforeRequest, so redirect hops are paced
 * too. Plain TypeScript, no imports.
 */

export type Pacer = (url: URL, signal?: AbortSignal) => Promise<void>;

export const REQUESTS_PER_SECOND = 2;

export function siteOf(url: URL): string {
  return url.hostname.toLowerCase().replace(/^www\./, "");
}

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal?.aborted) return resolve();
    const timer = setTimeout(done, ms);
    function done() {
      clearTimeout(timer);
      signal?.removeEventListener("abort", done);
      resolve();
    }
    signal?.addEventListener("abort", done, { once: true });
  });
}

export function createPacer(perSecond = REQUESTS_PER_SECOND, now: () => number = () => Date.now(), sleep: (ms: number, signal?: AbortSignal) => Promise<void> = wait): Pacer {
  const interval = 1000 / perSecond;
  const nextSlot = new Map<string, number>();
  return async (url, signal) => {
    const site = siteOf(url);
    const t = now();
    const slot = Math.max(t, nextSlot.get(site) ?? 0);
    nextSlot.set(site, slot + interval);
    if (slot > t) await sleep(slot - t, signal);
  };
}
