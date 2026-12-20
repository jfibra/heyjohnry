/**
 * Google PageSpeed Insights API v5: Lighthouse lab results for mobile and
 * desktop, plus Chrome UX Report field data. Needs PAGESPEED_API_KEY (the
 * keyless quota is shared and almost always used up).
 */
import type { FieldData, PageSpeedFacts, StrategyFacts } from "./facts.ts";

const ENDPOINT = "https://www.googleapis.com/pagespeedonline/v5/runPagespeed";

export function pagespeedKey(): string | null {
  const key = process.env.PAGESPEED_API_KEY?.trim();
  return key ? key : null;
}

type Json = Record<string, unknown>;
const obj = (v: unknown): Json => (v && typeof v === "object" ? (v as Json) : {});
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

function audit(audits: Json, id: string) {
  const a = obj(audits[id]);
  if (!Object.keys(a).length) return null;
  const items = obj(a.details).items;
  return {
    score: num(a.score),
    value: num(a.numericValue),
    mode: typeof a.scoreDisplayMode === "string" ? a.scoreDisplayMode : null,
    items: Array.isArray(items) ? items.length : 0,
    savings: num(obj(a.metricSavings).LCP) ?? num(obj(obj(a.details).overallSavingsMs)) ?? null,
  };
}

/** Turns one PSI lighthouseResult into the numbers the checks use. */
export function strategyFacts(lighthouse: unknown): StrategyFacts | null {
  const lh = obj(lighthouse);
  const perf = num(obj(obj(lh.categories).performance).score);
  if (perf === null) return null;
  const audits = obj(lh.audits);
  const rb = audit(audits, "render-blocking-insight") ?? audit(audits, "render-blocking-resources");
  const target = audit(audits, "target-size") ?? audit(audits, "tap-targets");
  const viewport = audit(audits, "meta-viewport") ?? audit(audits, "viewport");
  const shot = obj(obj(lh.fullPageScreenshot).screenshot);
  const emulation = obj(obj(lh.configSettings).screenEmulation);
  const contentWidth = audit(audits, "content-width");
  const viewportWidth = num(emulation.width);
  let pageWidth = num(shot.width);
  // Older Lighthouse versions report sideways scrolling directly.
  if (contentWidth && contentWidth.score !== null && viewportWidth !== null) {
    pageWidth = contentWidth.score === 1 ? viewportWidth : Math.max(pageWidth ?? 0, viewportWidth + 2);
  }
  const zoom = audit(audits, "viewport-insight");
  const applicable = (a: ReturnType<typeof audit>) => !!a && a.mode !== "notApplicable" && a.mode !== "manual" && a.score !== null;
  return {
    score: Math.round(perf * 100),
    lcpMs: audit(audits, "largest-contentful-paint")?.value ?? null,
    cls: audit(audits, "cumulative-layout-shift")?.value ?? null,
    tbtMs: audit(audits, "total-blocking-time")?.value ?? null,
    totalBytes: audit(audits, "total-byte-weight")?.value ?? null,
    requests: audit(audits, "network-requests")?.items || null,
    renderBlocking: rb ? rb.items : null,
    renderBlockingMs: rb ? (rb.savings ?? rb.value) : null,
    unsizedImages: audit(audits, "unsized-images")?.items ?? null,
    targetSizeOk: applicable(target) ? target!.score === 1 : null,
    viewportOk: applicable(viewport) ? viewport!.score === 1 : null,
    zoomOk: applicable(zoom) ? zoom!.score === 1 : null,
    pageWidth,
    viewportWidth,
  };
}

/** Chrome UX Report numbers: this page's if Google has them, else the whole site's. */
export function fieldFacts(result: unknown): FieldData | null {
  const r = obj(result);
  const page = obj(r.loadingExperience);
  const origin = obj(r.originLoadingExperience);
  const pick = (exp: Json) => {
    const metrics = obj(exp.metrics);
    if (!Object.keys(metrics).length) return null;
    const p = (key: string) => num(obj(metrics[key]).percentile);
    const cls = p("CUMULATIVE_LAYOUT_SHIFT_SCORE");
    return { lcpMs: p("LARGEST_CONTENTFUL_PAINT_MS"), inpMs: p("INTERACTION_TO_NEXT_PAINT"), cls: cls === null ? null : cls / 100 };
  };
  const own = page.origin_fallback === true ? null : pick(page);
  if (own && (own.lcpMs !== null || own.inpMs !== null)) return { origin: false, ...own };
  const site = pick(origin);
  if (site && (site.lcpMs !== null || site.inpMs !== null)) return { origin: true, ...site };
  return null;
}

export interface PageSpeedOutcome {
  facts: PageSpeedFacts | null;
  /** Why there are no results, in plain words. */
  note?: string;
}

async function runOne(url: string, strategy: "mobile" | "desktop", key: string, signal: AbortSignal) {
  const qs = new URLSearchParams({ url, strategy, key });
  qs.append("category", "performance");
  qs.append("category", "accessibility");
  const res = await fetch(`${ENDPOINT}?${qs}`, { signal, headers: { Accept: "application/json" } });
  if (!res.ok) {
    const body = obj(await res.json().catch(() => ({})));
    const message = String(obj(body.error).message ?? res.statusText);
    throw new Error(res.status === 429 ? "quota" : /FAILED_DOCUMENT_REQUEST|ERRORED_DOCUMENT_REQUEST|NO_FCP/i.test(message) ? "unreachable" : `status ${res.status}`);
  }
  return (await res.json()) as Json;
}

export async function runPageSpeed(url: string, opts: { timeoutMs?: number } = {}): Promise<PageSpeedOutcome> {
  const key = pagespeedKey();
  if (!key) return { facts: null, note: "Google PageSpeed isn't set up on this server yet." };
  const signal = AbortSignal.timeout(opts.timeoutMs ?? 70_000);
  const [mobile, desktop] = await Promise.allSettled([runOne(url, "mobile", key, signal), runOne(url, "desktop", key, signal)]);
  if (mobile.status === "rejected" && desktop.status === "rejected") {
    const reason = String((mobile.reason as Error)?.message ?? "");
    const note =
      reason === "quota"
        ? "Google PageSpeed is busy right now; try again in a few minutes."
        : reason === "unreachable"
          ? "Google PageSpeed couldn't load the page."
          : /abort|timeout/i.test(`${(mobile.reason as Error)?.name} ${reason}`)
            ? "Google PageSpeed took too long to answer."
            : "Google PageSpeed didn't answer this time.";
    return { facts: null, note };
  }
  const value = (r: PromiseSettledResult<Json>) => (r.status === "fulfilled" ? r.value : null);
  const m = value(mobile);
  const d = value(desktop);
  return {
    facts: {
      mobile: m ? strategyFacts(m.lighthouseResult) : null,
      desktop: d ? strategyFacts(d.lighthouseResult) : null,
      field: fieldFacts(m ?? d),
    },
  };
}
