/**
 * IndexNow: tells Bing, Yandex, Seznam, Naver and Yep that pages on
 * heyjohnry.com were published, updated or removed, so they recrawl them
 * right away. One POST to api.indexnow.org reaches every participating engine.
 *
 * Plain TypeScript with no path aliases, so the Next.js app, the scripts in
 * scripts/indexnow and the unit tests (plain `node`) all import this file.
 *
 * Never throws: a failed submission is logged and must not break a publish,
 * a webhook or a deploy step.
 */

export const INDEXNOW_HOST = "heyjohnry.com";
export const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";
/** IndexNow accepts at most 10,000 URLs per request. */
export const INDEXNOW_MAX_URLS = 10_000;

const SITE_ORIGIN = `https://${INDEXNOW_HOST}`;
/** Our key format: 32 lowercase hex characters (IndexNow allows 8-128 of [a-zA-Z0-9-]). */
const KEY_FORMAT = /^[a-f0-9]{32}$/;
/** Paths that are never public pages (robots.txt blocks /api/ and /studio). */
const PRIVATE_PATH = /^\/(api|studio|_next)(\/|$)/;

type Env = Record<string, string | undefined>;

export interface IndexNowLogger {
  info: (message: string) => void;
  warn: (message: string) => void;
  error: (message: string) => void;
}

export interface SubmitOptions {
  /** Injected in tests; defaults to the global fetch. */
  fetch?: typeof fetch;
  /** Defaults to process.env. */
  env?: Env;
  /** Submit even outside the production deployment (the CLI scripts use this). */
  force?: boolean;
  logger?: IndexNowLogger;
  /** Waits before each retry after a 429 or 5xx/network error. */
  retryDelaysMs?: number[];
  /** Injected in tests so retries don't really wait. */
  sleep?: (ms: number) => Promise<void>;
}

export interface BatchResult {
  status: number | null;
  ok: boolean;
  count: number;
  message: string;
}

export interface SubmitResult {
  submitted: number;
  skipped: string | null;
  rejected: string[];
  batches: BatchResult[];
}

const consoleLogger: IndexNowLogger = {
  info: (m) => console.info(m),
  warn: (m) => console.warn(m),
  error: (m) => console.error(m),
};

/** The configured key, or null when INDEXNOW_KEY is missing or malformed. */
export function getIndexNowKey(env: Env = process.env): string | null {
  const key = env.INDEXNOW_KEY?.trim().toLowerCase();
  return key && KEY_FORMAT.test(key) ? key : null;
}

export function keyLocation(key: string): string {
  return `${SITE_ORIGIN}/${key}.txt`;
}

/**
 * Only the production deployment submits. `next dev`, `next start` on a
 * laptop and Vercel preview deployments only log what they would send.
 */
export function submissionDisabledReason(env: Env = process.env, force = false): string | null {
  if (force) return null;
  if (env.VERCEL_ENV === "production") return null;
  if (env.VERCEL_ENV) return `${env.VERCEL_ENV} deployment`;
  return env.NODE_ENV === "development" ? "development" : "not the production deployment";
}

/**
 * Absolute https://heyjohnry.com URLs, de-duplicated, in input order.
 * Accepts site paths ("/news/x") and absolute URLs on heyjohnry.com or
 * www.heyjohnry.com; anything else (other hosts, mailto:, /api, /studio) is
 * returned in `rejected`.
 */
export function normalizeUrls(input: readonly string[]): { urls: string[]; rejected: string[] } {
  const urls: string[] = [];
  const rejected: string[] = [];
  const seen = new Set<string>();

  for (const raw of input) {
    const value = typeof raw === "string" ? raw.trim() : "";
    let url: URL;
    try {
      url = value.startsWith("/") && !value.startsWith("//") ? new URL(value, SITE_ORIGIN) : new URL(value);
    } catch {
      rejected.push(String(raw));
      continue;
    }
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    if (!/^https?:$/.test(url.protocol) || host !== INDEXNOW_HOST || url.username || url.password || (url.port && url.port !== "443")) {
      rejected.push(String(raw));
      continue;
    }
    let path = url.pathname.replace(/\/{2,}/g, "/");
    if (path.length > 1) path = path.replace(/\/+$/, "");
    if (PRIVATE_PATH.test(path)) {
      rejected.push(String(raw));
      continue;
    }
    const absolute = `${SITE_ORIGIN}${path}${url.search}`;
    if (!seen.has(absolute)) {
      seen.add(absolute);
      urls.push(absolute);
    }
  }
  return { urls, rejected };
}

export function chunk<T>(items: readonly T[], size = INDEXNOW_MAX_URLS): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

const STATUS_MEANING: Record<number, string> = {
  200: "accepted",
  202: "accepted (key validation pending)",
  400: "bad request: invalid format",
  403: "forbidden: the key is not valid (key file missing or different from INDEXNOW_KEY)",
  422: "unprocessable: URLs don't belong to the host, or the key doesn't match",
  429: "too many requests: backing off",
};

function retryAfterMs(response: Response): number | null {
  const header = response.headers.get("retry-after");
  if (!header) return null;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.min(seconds * 1000, 60_000);
  const date = Date.parse(header);
  return Number.isFinite(date) ? Math.min(Math.max(date - Date.now(), 0), 60_000) : null;
}

/**
 * Submits URLs that were published, updated or deleted. Resolves with a
 * summary; never rejects.
 */
export async function submitToIndexNow(input: readonly string[], options: SubmitOptions = {}): Promise<SubmitResult> {
  const log = options.logger ?? consoleLogger;
  const result: SubmitResult = { submitted: 0, skipped: null, rejected: [], batches: [] };
  try {
    const env = options.env ?? process.env;
    const { urls, rejected } = normalizeUrls(input);
    result.rejected = rejected;
    if (rejected.length) log.warn(`[indexnow] ignored ${rejected.length} URL(s) not on ${INDEXNOW_HOST}: ${rejected.slice(0, 5).join(", ")}`);
    if (urls.length === 0) {
      result.skipped = "no URLs";
      return result;
    }

    const disabled = submissionDisabledReason(env, options.force);
    if (disabled) {
      result.skipped = disabled;
      log.info(`[indexnow] skipped (${disabled}); would submit ${urls.length} URL(s): ${urls.slice(0, 5).join(", ")}${urls.length > 5 ? ", …" : ""}`);
      return result;
    }
    const key = getIndexNowKey(env);
    if (!key) {
      result.skipped = "INDEXNOW_KEY is not set";
      log.warn("[indexnow] skipped: INDEXNOW_KEY is missing or not 32 lowercase hex characters");
      return result;
    }

    const doFetch = options.fetch ?? fetch;
    const sleep = options.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
    const delays = options.retryDelaysMs ?? [2_000, 10_000];

    for (const batch of chunk(urls)) {
      const body = JSON.stringify({ host: INDEXNOW_HOST, key, keyLocation: keyLocation(key), urlList: batch });
      let outcome: BatchResult = { status: null, ok: false, count: batch.length, message: "not sent" };

      for (let attempt = 0; attempt <= delays.length; attempt++) {
        let wait: number | null = null;
        try {
          const response = await doFetch(INDEXNOW_ENDPOINT, {
            method: "POST",
            headers: { "Content-Type": "application/json; charset=utf-8" },
            body,
            signal: AbortSignal.timeout(15_000),
          });
          const ok = response.status === 200 || response.status === 202;
          outcome = { status: response.status, ok, count: batch.length, message: STATUS_MEANING[response.status] ?? `unexpected status ${response.status}` };
          if (ok || (response.status < 500 && response.status !== 429)) break;
          wait = retryAfterMs(response);
        } catch (err) {
          outcome = { status: null, ok: false, count: batch.length, message: `network error: ${err instanceof Error ? err.message : String(err)}` };
        }
        if (attempt === delays.length) break;
        const delay = Math.max(wait ?? 0, delays[attempt]);
        log.warn(`[indexnow] ${outcome.message}; retrying in ${Math.round(delay / 1000)}s`);
        await sleep(delay);
      }

      result.batches.push(outcome);
      if (outcome.ok) {
        result.submitted += batch.length;
        log.info(`[indexnow] ${outcome.status} ${outcome.message}: ${batch.length} URL(s)${batch.length <= 5 ? ` ${batch.join(", ")}` : ""}`);
      } else {
        log.error(`[indexnow] failed (${outcome.status ?? "no response"}) ${outcome.message}: ${batch.length} URL(s) not submitted`);
      }
    }
  } catch (err) {
    log.error(`[indexnow] unexpected error: ${err instanceof Error ? err.message : String(err)}`);
  }
  return result;
}
