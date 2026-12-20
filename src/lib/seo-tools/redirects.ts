/**
 * Redirect checker: what each status code means and plain-language notes on
 * a chain of hops. Shared by the API route and the page; no imports.
 */

export interface RedirectHop {
  url: string;
  status: number;
  location: string | null;
  headers: Record<string, string>;
  ms: number;
}

export interface RedirectResult {
  /** The address as checked (normalized). */
  url: string;
  hops: RedirectHop[];
  /** Where the chain ended, when it ended at a page. */
  finalUrl: string | null;
  /** Set when the check stopped early: a loop, too many hops, a private address, a timeout. */
  error?: string;
  /** A <meta http-equiv="refresh"> on the final page: where it points and after how many seconds. */
  metaRefresh?: { url: string; seconds: number } | null;
  agent: AgentId;
}

export type AgentId = "bot" | "desktop" | "phone";

export const AGENTS: { id: AgentId; label: string; userAgent: string | null }[] = [
  { id: "bot", label: "Our checker", userAgent: null },
  {
    id: "desktop",
    label: "Desktop browser",
    userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36",
  },
  {
    id: "phone",
    label: "Phone browser",
    userAgent: "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36",
  },
];

export function agentById(id: unknown): (typeof AGENTS)[number] {
  return AGENTS.find((a) => a.id === id) ?? AGENTS[0];
}

const STATUS_TEXT: Record<number, string> = {
  200: "OK",
  201: "Created",
  204: "No Content",
  301: "Moved Permanently",
  302: "Found",
  303: "See Other",
  304: "Not Modified",
  307: "Temporary Redirect",
  308: "Permanent Redirect",
  400: "Bad Request",
  401: "Unauthorized",
  403: "Forbidden",
  404: "Not Found",
  405: "Method Not Allowed",
  410: "Gone",
  429: "Too Many Requests",
  451: "Unavailable For Legal Reasons",
  500: "Internal Server Error",
  502: "Bad Gateway",
  503: "Service Unavailable",
  504: "Gateway Timeout",
};

export function statusText(status: number): string {
  return STATUS_TEXT[status] ?? "";
}

export type RedirectKind = "permanent" | "temporary" | "other";

/** 301 and 308 are permanent; 302, 303 and 307 are temporary. */
export function redirectKind(status: number): RedirectKind {
  if (status === 301 || status === 308) return "permanent";
  if (status === 302 || status === 303 || status === 307) return "temporary";
  return "other";
}

export function isRedirect(hop: Pick<RedirectHop, "status" | "location">): boolean {
  return hop.status >= 300 && hop.status < 400 && !!hop.location;
}

/** What a redirect hop changed: "http → https", "adds www", "path", … */
export function hopChange(from: string, to: string): string[] {
  let a: URL;
  let b: URL;
  try {
    a = new URL(from);
    b = new URL(to);
  } catch {
    return [];
  }
  const changes: string[] = [];
  if (a.protocol !== b.protocol) changes.push(`${a.protocol.replace(":", "")} → ${b.protocol.replace(":", "")}`);
  const hostA = a.hostname.toLowerCase();
  const hostB = b.hostname.toLowerCase();
  if (hostA !== hostB) {
    if (`www.${hostA}` === hostB) changes.push("adds www");
    else if (`www.${hostB}` === hostA) changes.push("removes www");
    else changes.push(`new domain (${hostB})`);
  }
  if (a.pathname !== b.pathname) {
    if (`${a.pathname}/` === b.pathname) changes.push("adds a trailing slash");
    else if (`${b.pathname}/` === a.pathname) changes.push("removes the trailing slash");
    else if (a.pathname.toLowerCase() === b.pathname.toLowerCase()) changes.push("changes letter case");
    else changes.push("new path");
  }
  if (a.search !== b.search) changes.push(b.search ? "changes the query string" : "drops the query string");
  return changes;
}

export type NoteLevel = "good" | "warning" | "critical" | "info";

export interface RedirectNote {
  level: NoteLevel;
  text: string;
}

/** Plain-language findings for a finished check, most important first. */
export function redirectNotes(result: RedirectResult): RedirectNote[] {
  const notes: RedirectNote[] = [];
  const redirects = result.hops.filter(isRedirect);
  const last = result.hops[result.hops.length - 1];
  if (result.error) notes.push({ level: "critical", text: result.error });
  if (!result.error && last) {
    if (last.status >= 400) notes.push({ level: "critical", text: `The chain ends at an error page (${last.status} ${statusText(last.status)}). Point the redirect at a page that loads.` });
    else if (last.status >= 200 && last.status < 300 && redirects.length === 0) notes.push({ level: "good", text: `No redirect: the address answers ${last.status} ${statusText(last.status)} directly.` });
    else if (last.status >= 200 && last.status < 300) notes.push({ level: "good", text: `The chain ends at a working page (${last.status} ${statusText(last.status)}).` });
  }
  if (redirects.length > 1) {
    notes.push({
      level: redirects.length > 2 ? "warning" : "info",
      text: `${redirects.length} redirects in a row. Each one adds a round trip, and Google follows up to 10 before giving up. Point links and the first redirect straight at the final address.`,
    });
  }
  const temporary = redirects.filter((h) => redirectKind(h.status) === "temporary");
  if (temporary.length > 0) {
    notes.push({
      level: "info",
      text: `${temporary.length === 1 ? "One redirect is" : `${temporary.length} redirects are`} temporary (${[...new Set(temporary.map((h) => h.status))].join(", ")}). If the move is permanent, use 301 or 308 so search engines show the new address.`,
    });
  }
  const toHttp = redirects.some((h) => {
    try {
      return new URL(h.url).protocol === "https:" && new URL(h.location!, h.url).protocol === "http:";
    } catch {
      return false;
    }
  });
  if (toHttp) notes.push({ level: "warning", text: "A redirect goes from https back to http, which is less secure and slower. Redirect to the https address instead." });
  if (result.metaRefresh) {
    notes.push({
      level: "warning",
      text: `The final page also redirects with a meta refresh to ${result.metaRefresh.url} after ${result.metaRefresh.seconds} second${result.metaRefresh.seconds === 1 ? "" : "s"}. Search engines handle a server redirect (301) better.`,
    });
  }
  const order: NoteLevel[] = ["critical", "warning", "info", "good"];
  return notes.sort((a, b) => order.indexOf(a.level) - order.indexOf(b.level));
}

/** The target of a <meta http-equiv="refresh"> in HTML, resolved against the page address. */
export function findMetaRefresh(html: string, pageUrl: string): { url: string; seconds: number } | null {
  const head = html.slice(0, 200_000);
  for (const match of head.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = match[0];
    if (!/http-equiv\s*=\s*["']?refresh/i.test(tag)) continue;
    const content = /content\s*=\s*(["'])(.*?)\1/i.exec(tag)?.[2] ?? /content\s*=\s*([^\s>]+)/i.exec(tag)?.[1];
    if (!content) continue;
    const m = /^\s*(\d+(?:\.\d+)?)\s*(?:[;,]\s*(?:url\s*=\s*)?["']?([^"']+)["']?)?/i.exec(content);
    if (!m || !m[2]) continue;
    try {
      return { url: new URL(m[2].trim(), pageUrl).href, seconds: Math.round(Number(m[1])) };
    } catch {
      return null;
    }
  }
  return null;
}
