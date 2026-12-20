/**
 * HeyJohnry first-party analytics tracker (browser only, lazy-loaded).
 *
 * Privacy rules enforced here:
 * - random visitor/session ids only; no fingerprinting, no cookies
 * - paths are sent without query strings or fragments
 * - never reads form field values, tool inputs, generated output or files
 * - click labels come from data attributes or short, known CTA text
 */
import { SESSION_KEY, VISITOR_KEY } from "./consent";

const ENDPOINT = "/api/collect";
const SESSION_TIMEOUT_MS = 30 * 60 * 1000;
const HEARTBEAT_MS = 60 * 1000;
const FLUSH_DELAY_MS = 4000;
const MAX_QUEUE = 25;
const MAX_ERRORS_PER_PAGE = 3;

type Props = Record<string, string | number | boolean | null>;

type Item =
  | { t: "pv"; id: string; path: string; title?: string; at: string }
  | { t: "leave"; pageview_id: string; duration_ms: number; scroll: number; final: boolean }
  | {
      t: "ev";
      id: string;
      pageview_id?: string;
      name: string;
      category?: string;
      label?: string;
      path: string;
      value?: number;
      props?: Props;
      at: string;
    }
  | { t: "ping" }
  | { t: "err"; name?: string; message: string; stack?: string; path: string };

interface SessionContext {
  referrer?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_term?: string;
  utm_content?: string;
  sw?: number;
  sh?: number;
  lang?: string;
}

interface PageState {
  id: string;
  path: string;
  visibleMs: number;
  visibleSince: number | null;
  maxScroll: number;
  toolLaunched: boolean;
  formsStarted: Set<string>;
  errors: number;
}

export interface EventOptions {
  category?: string;
  label?: string;
  value?: number;
  props?: Props;
}

const CTA_TEXT = /\b(hire|let'?s talk|start a project|work with|get in touch|book a call|schedule|get a quote|contact me)\b/i;
const TOOL_ACTION_TEXT =
  /^(generate|regenerate|copy|download|compress|resize|format|beautify|minify|validate|shorten|reset|clear|upload|convert|create|export|save|random(ize)?|preview|swap|add|remove|apply|build)\b/i;
const SOCIAL_HOSTS = /(^|\.)(github|linkedin|facebook|instagram|twitter|x|tiktok|youtube|dribbble|behance|upwork|fiverr)\.com$/i;

function uuid(): string {
  const c: Crypto = globalThis.crypto;
  if (typeof c.randomUUID === "function") return c.randomUUID();
  const bytes = c.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function cleanPath(path: string): string {
  return (path.split(/[?#]/)[0] || "/").slice(0, 512);
}

function shortText(el: Element | null, max = 60): string | undefined {
  const text = el?.textContent?.replace(/\s+/g, " ").trim();
  return text ? text.slice(0, max) : undefined;
}

function scrollPercent(): number {
  const doc = document.documentElement;
  const scrollable = doc.scrollHeight - window.innerHeight;
  if (scrollable <= 0) return 100;
  return Math.min(100, Math.max(0, Math.round((window.scrollY / scrollable) * 100)));
}

class Tracker {
  private visitorId: string;
  private sessionId: string;
  private ctx: SessionContext;
  private queue: Item[] = [];
  private page: PageState | null = null;
  /** The first page view after the full page load, which web vitals describe. */
  private landing: { id: string; path: string } | null = null;
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeat: ReturnType<typeof setInterval> | null = null;
  private scrollFrame = 0;
  private started = false;
  private stopped = false;
  private readonly cleanups: (() => void)[] = [];

  constructor() {
    this.visitorId = this.loadVisitor();
    const { id, ctx } = this.loadSession(true);
    this.sessionId = id;
    this.ctx = ctx;
  }

  // ---------------------------------------------------------------- identity
  private loadVisitor(): string {
    try {
      const existing = localStorage.getItem(VISITOR_KEY);
      if (existing && /^[0-9a-f-]{36}$/i.test(existing)) return existing;
      const id = uuid();
      localStorage.setItem(VISITOR_KEY, id);
      return id;
    } catch {
      return uuid();
    }
  }

  private buildContext(withReferrer: boolean): SessionContext {
    const params = new URLSearchParams(window.location.search);
    const pick = (key: string) => params.get(key)?.slice(0, 160) || undefined;
    return {
      referrer: withReferrer && document.referrer ? document.referrer.slice(0, 2048) : undefined,
      utm_source: pick("utm_source") ?? (params.has("ref") ? pick("ref") : undefined),
      utm_medium: pick("utm_medium"),
      utm_campaign: pick("utm_campaign"),
      utm_term: pick("utm_term"),
      utm_content: pick("utm_content"),
      sw: window.screen?.width || undefined,
      sh: window.screen?.height || undefined,
      lang: navigator.language?.slice(0, 35) || undefined,
    };
  }

  private loadSession(isPageLoad: boolean): { id: string; ctx: SessionContext } {
    const now = Date.now();
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (raw) {
        const stored = JSON.parse(raw) as { id: string; last: number; ctx?: SessionContext };
        const params = new URLSearchParams(window.location.search);
        const newCampaign = isPageLoad && params.has("utm_source") && params.get("utm_source") !== stored.ctx?.utm_source;
        if (stored.id && now - stored.last < SESSION_TIMEOUT_MS && !newCampaign) {
          return { id: stored.id, ctx: stored.ctx ?? {} };
        }
      }
    } catch {
      /* fall through to a new session */
    }
    const session = { id: uuid(), ctx: this.buildContext(isPageLoad) };
    this.saveSession(session.id, session.ctx, now);
    return session;
  }

  private saveSession(id: string, ctx: SessionContext, last = Date.now()) {
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify({ id, last, ctx }));
    } catch {
      /* storage unavailable: session lives in memory */
    }
  }

  /** Refreshes the inactivity window; rolls over to a new session after 30 min. */
  private touch() {
    let last = 0;
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (raw) {
        const stored = JSON.parse(raw) as { id: string; last: number; ctx?: SessionContext };
        if (stored.id === this.sessionId) last = stored.last;
        else if (Date.now() - stored.last < SESSION_TIMEOUT_MS) {
          // another tab started a new session: join it
          this.sessionId = stored.id;
          this.ctx = stored.ctx ?? {};
          last = stored.last;
        }
      }
    } catch {
      last = Date.now();
    }
    if (last && Date.now() - last >= SESSION_TIMEOUT_MS) {
      this.flush(false);
      this.sessionId = uuid();
      this.ctx = this.buildContext(false);
    }
    this.saveSession(this.sessionId, this.ctx);
  }

  // ---------------------------------------------------------------- lifecycle
  start() {
    if (this.started) return;
    this.started = true;

    const on = <K extends keyof DocumentEventMap>(type: K, handler: (e: DocumentEventMap[K]) => void, capture = true) => {
      document.addEventListener(type, handler, { capture, passive: true });
      this.cleanups.push(() => document.removeEventListener(type, handler, { capture }));
    };
    const onWindow = <K extends keyof WindowEventMap>(type: K, handler: (e: WindowEventMap[K]) => void) => {
      window.addEventListener(type, handler, { passive: true });
      this.cleanups.push(() => window.removeEventListener(type, handler));
    };

    on("click", (e) => this.handleClick(e));
    on("focusin", (e) => this.handleFocus(e));
    on("pointerdown", (e) => this.handleToolInteraction(e.target));
    on("keydown", (e) => this.handleToolInteraction(e.target));
    on("change", (e) => this.handleToolInteraction(e.target));
    on("visibilitychange", () => this.handleVisibility(), false);
    onWindow("scroll", () => this.handleScroll());
    onWindow("pagehide", () => this.end(true));
    onWindow("pageshow", (e) => {
      if (e.persisted) {
        this.resumeVisible();
        this.queue.push({ t: "ping" });
        this.scheduleFlush();
      }
    });
    onWindow("error", (e) => this.captureError(e.error, e.message, e.filename));
    onWindow("unhandledrejection", (e) => this.captureError(e.reason, undefined, undefined));

    this.heartbeat = setInterval(() => {
      if (document.visibilityState !== "visible" || !this.page) return;
      this.touch();
      this.queue.push(this.leaveItem(false), { t: "ping" });
      this.flush(false);
    }, HEARTBEAT_MS);
  }

  /** Stops tracking. After an opt-out (discard), queued items are dropped instead of sent. */
  stop(discard = false) {
    if (discard) this.queue.length = 0;
    else this.end(true);
    this.stopped = true;
    this.cleanups.splice(0).forEach((fn) => fn());
    if (this.heartbeat) clearInterval(this.heartbeat);
    if (this.flushTimer) clearTimeout(this.flushTimer);
  }

  // ---------------------------------------------------------------- pageviews
  pageview(rawPath: string) {
    if (this.stopped) return;
    const path = cleanPath(rawPath);
    if (this.page?.path === path) return;
    if (this.page) this.queue.push(this.leaveItem(false));
    this.touch();

    const id = uuid();
    const visible = document.visibilityState === "visible";
    this.page = {
      id,
      path,
      visibleMs: 0,
      visibleSince: visible ? performance.now() : null,
      maxScroll: 0,
      toolLaunched: false,
      formsStarted: new Set(),
      errors: 0,
    };
    this.landing ??= { id, path };
    const at = new Date().toISOString();
    // Give the router a moment to update document.title for the new route.
    setTimeout(() => {
      this.queue.push({ t: "pv", id, path, title: document.title.slice(0, 300), at });
      this.scheduleFlush(800);
    }, 250);
  }

  private visibleMs(): number {
    if (!this.page) return 0;
    const running = this.page.visibleSince !== null ? performance.now() - this.page.visibleSince : 0;
    return Math.round(this.page.visibleMs + running);
  }

  private leaveItem(final: boolean): Item {
    const page = this.page!;
    page.maxScroll = Math.max(page.maxScroll, scrollPercent());
    return {
      t: "leave",
      pageview_id: page.id,
      duration_ms: Math.min(this.visibleMs(), 30 * 60 * 1000),
      scroll: page.maxScroll,
      final,
    };
  }

  private pauseVisible() {
    if (this.page && this.page.visibleSince !== null) {
      this.page.visibleMs += performance.now() - this.page.visibleSince;
      this.page.visibleSince = null;
    }
  }

  private resumeVisible() {
    if (this.page && this.page.visibleSince === null) this.page.visibleSince = performance.now();
  }

  private handleVisibility() {
    if (document.visibilityState === "hidden") {
      if (this.page) this.queue.push(this.leaveItem(false));
      this.pauseVisible();
      this.flush(true);
    } else {
      this.touch();
      this.resumeVisible();
    }
  }

  private end(final: boolean) {
    if (this.stopped) return;
    if (this.page) this.queue.push(this.leaveItem(final));
    this.pauseVisible();
    this.flush(true);
  }

  private handleScroll() {
    if (this.scrollFrame || !this.page) return;
    this.scrollFrame = requestAnimationFrame(() => {
      this.scrollFrame = 0;
      if (this.page) this.page.maxScroll = Math.max(this.page.maxScroll, scrollPercent());
    });
  }

  // ---------------------------------------------------------------- events
  event(name: string, opts: EventOptions = {}) {
    this.pushEvent(name, opts, this.page);
  }

  private pushEvent(name: string, opts: EventOptions, page: { id: string; path: string } | null) {
    if (this.stopped || !/^[a-z][a-z0-9_]{1,47}$/.test(name)) return;
    this.touch();
    this.queue.push({
      t: "ev",
      id: uuid(),
      pageview_id: page?.id,
      name,
      category: opts.category,
      label: opts.label?.slice(0, 200),
      path: page?.path ?? cleanPath(window.location.pathname),
      value: typeof opts.value === "number" && Number.isFinite(opts.value) ? opts.value : undefined,
      props: opts.props,
      at: new Date().toISOString(),
    });
    this.scheduleFlush();
  }

  private handleClick(e: MouseEvent) {
    const target = e.target instanceof Element ? e.target : null;
    if (!target) return;

    const tracked = target.closest<HTMLElement>("[data-track]");
    if (tracked) {
      this.event(tracked.dataset.track!, {
        category: tracked.dataset.trackCategory || "interaction",
        label: tracked.dataset.trackLabel || shortText(tracked),
      });
      return;
    }

    const anchor = target.closest<HTMLAnchorElement>("a[href]");
    if (anchor) {
      const href = anchor.getAttribute("href") || "";
      if (href.startsWith("mailto:")) return this.event("email_click", { category: "conversion", label: href.slice(7).split("?")[0] });
      if (href.startsWith("tel:")) return this.event("phone_click", { category: "conversion", label: "phone" });

      let url: URL | null = null;
      try {
        url = new URL(anchor.href, window.location.href);
      } catch {
        url = null;
      }
      if (!url) return;
      const ownWhatsApp = url.origin === window.location.origin && /^\/(whatsapp|wa)\/?$/.test(url.pathname);
      if (ownWhatsApp || url.hostname === "wa.me" || url.hostname.endsWith("whatsapp.com")) {
        return this.event("whatsapp_click", { category: "conversion", label: "whatsapp" });
      }
      if (anchor.hasAttribute("download")) {
        return this.event("file_download", { category: "interaction", label: cleanPath(url.pathname).split("/").pop() });
      }
      if (url.origin !== window.location.origin) {
        const host = url.hostname.replace(/^www\./, "");
        return this.event(SOCIAL_HOSTS.test(host) ? "social_click" : "outbound_click", { category: "navigation", label: host });
      }
      const text = shortText(anchor);
      if (text && CTA_TEXT.test(text)) return this.event("hire_me_click", { category: "conversion", label: text });
      if (url.pathname.startsWith("/projects/") && !this.page?.path.startsWith("/projects/")) {
        return this.event("project_click", { category: "navigation", label: url.pathname.split("/")[2] });
      }
      return;
    }

    const button = target.closest<HTMLButtonElement>("button");
    if (button && this.page?.path.startsWith("/tools/")) {
      const label = button.getAttribute("aria-label") || shortText(button, 40) || "";
      const slug = this.page.path.split("/")[2];
      this.event("tool_action", {
        category: "tool",
        label: TOOL_ACTION_TEXT.test(label) ? label.toLowerCase() : "button",
        props: { tool: slug ?? null },
      });
    }
  }

  private handleFocus(e: FocusEvent) {
    const field = e.target instanceof Element ? e.target.closest("input, textarea, select") : null;
    const form = field?.closest("form");
    if (!form || !this.page) return;
    if (this.page.path.startsWith("/tools/")) return; // tool usage is tracked as tool_launch
    const key = form.getAttribute("data-track-form") || form.getAttribute("name") || form.id || "form";
    if (this.page.formsStarted.has(key)) return;
    this.page.formsStarted.add(key);
    this.event("form_start", { category: "form", label: key });
  }

  private handleToolInteraction(target: EventTarget | null) {
    if (!this.page || this.page.toolLaunched || !this.page.path.startsWith("/tools/")) return;
    if (!(target instanceof Element) || !target.closest("main")) return;
    const slug = this.page.path.split("/")[2];
    if (!slug) return;
    this.page.toolLaunched = true;
    this.event("tool_launch", { category: "tool", label: slug });
  }

  /**
   * Web vitals measure the full page load (as Chrome's field data does), so
   * they belong to its first page view even when reported after a client-side
   * navigation: LCP is only final at the first click, CLS and INP when the tab
   * is hidden.
   */
  vital(metric: { name: string; value: number; rating?: string }) {
    this.pushEvent(
      "web_vital",
      {
        category: "performance",
        label: metric.name,
        value: Math.round(metric.value * 1000) / 1000,
        props: metric.rating ? { rating: metric.rating } : undefined,
      },
      this.landing ?? this.page,
    );
  }

  private captureError(error: unknown, message?: string, filename?: string) {
    if (!this.page || this.page.errors >= MAX_ERRORS_PER_PAGE) return;
    if (filename && !filename.startsWith(window.location.origin)) return; // third-party scripts
    const err = error instanceof Error ? error : null;
    const text = (err?.message || message || (typeof error === "string" ? error : "") || "").trim();
    if (!text || text === "Script error.") return;
    this.page.errors += 1;
    this.queue.push({
      t: "err",
      name: err?.name?.slice(0, 80),
      message: text.slice(0, 500),
      stack: err?.stack?.split("\n").slice(1, 6).join("\n").slice(0, 1500),
      path: this.page.path,
    });
    this.scheduleFlush();
  }

  // ---------------------------------------------------------------- transport
  private scheduleFlush(delay = FLUSH_DELAY_MS) {
    if (this.queue.length >= MAX_QUEUE) {
      this.flush(false);
      return;
    }
    if (this.flushTimer) return;
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null;
      this.flush(false);
    }, delay);
  }

  private flush(useBeacon: boolean) {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    if (this.queue.length === 0) return;
    const items = this.queue.splice(0, 60);
    const body = JSON.stringify({ v: this.visitorId, s: this.sessionId, ctx: this.ctx, items });

    let sent = false;
    if (useBeacon && typeof navigator.sendBeacon === "function") {
      try {
        sent = navigator.sendBeacon(ENDPOINT, new Blob([body], { type: "application/json" }));
      } catch {
        sent = false;
      }
    }
    if (!sent) {
      fetch(ENDPOINT, {
        method: "POST",
        body,
        keepalive: true,
        credentials: "omit",
        headers: { "content-type": "application/json" },
      }).catch(() => {
        /* analytics must never break the page */
      });
    }
    if (this.queue.length > 0) this.scheduleFlush(500);
  }

  /** Ids the contact form attaches so a lead can be linked to its visit. */
  ids() {
    return { visitorId: this.visitorId, sessionId: this.sessionId };
  }
}

let instance: Tracker | null = null;

export function getTracker(): Tracker {
  instance ??= new Tracker();
  return instance;
}

export function stopTracker(discard = false) {
  instance?.stop(discard);
  instance = null;
}

export type { Tracker };
