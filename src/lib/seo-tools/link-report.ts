/**
 * The broken link checker's results, shared by the API (broken-links.ts) and
 * the page: types and the CSV download. No imports, so the browser can use it.
 */

export type LinkState = "ok" | "broken" | "unverified";

export interface LinkSource {
  page: string;
  text: string;
}

export interface LinkResult {
  url: string;
  internal: boolean;
  state: Exclude<LinkState, "ok">;
  /** The HTTP status, or 0 when there was no answer. */
  status: number;
  note: string;
  /** Pages the link is on (the first 25). */
  sources: LinkSource[];
  sourceCount: number;
}

export interface LinkCheckSummary {
  baseUrl: string;
  robotsTxt: "found" | "missing" | "error";
  pagesCrawled: number;
  crawlStopped: "finished" | "page-limit" | "time-limit" | "cancelled" | "site-busy";
  /** Different addresses linked from the crawled pages. */
  linksFound: number;
  ok: number;
  broken: number;
  unverified: number;
  /** Same-site addresses robots.txt keeps crawlers out of (not checked). */
  blockedByRobots: number;
  /** Addresses left unchecked by the limits, a stop or a busy site. */
  notChecked: number;
  /** Sites that answered 429 or 503: their other links weren't checked. */
  busySites: string[];
  checksStopped: "finished" | "link-limit" | "time-limit" | "cancelled";
  checkOtherSites: boolean;
}

/** CSV of the broken and unchecked links, one row per link and page. */
export function linksCsv(links: LinkResult[]): string {
  const cell = (value: string | number) => {
    const text = String(value);
    // Quote everything; neutralise spreadsheet formulas.
    const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const rows = [["Link", "Result", "Status", "Details", "Same site", "Found on page", "Link text"].map(cell).join(",")];
  for (const link of links) {
    for (const source of link.sources) {
      rows.push(
        [link.url, link.state === "broken" ? "Broken" : "Couldn't check", link.status || "", link.note, link.internal ? "Yes" : "No", source.page, source.text].map(cell).join(","),
      );
    }
  }
  return `${rows.join("\r\n")}\r\n`;
}
