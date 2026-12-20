/**
 * robots.txt generator: presets, the AI crawler list and the text builder,
 * plus checks for a file someone pastes or fetches. Runs in the browser.
 *
 * Crawler names and what blocking them does come from each company's own
 * documentation (the `source` links), checked December 2026. Crawlers that
 * fetch pages because a person asked (ChatGPT-User, Claude-User,
 * Perplexity-User) are listed for completeness: their owners say robots.txt
 * may not apply to them.
 *
 * No imports, so the browser bundle stays small and tests can load it directly.
 */

export type RuleType = "allow" | "disallow";

export interface RobotsRuleInput {
  type: RuleType;
  path: string;
}

export interface RobotsGroupInput {
  agents: string[];
  rules: RobotsRuleInput[];
  /** Seconds. Bing and some others honor it; Google ignores it. */
  crawlDelay?: number | null;
  /** Shown as a comment above the group. */
  comment?: string;
}

export interface RobotsConfig {
  groups: RobotsGroupInput[];
  sitemaps: string[];
  /** Shown as a comment at the top of the file. */
  header?: string;
}

export type AiCrawlerKind = "training" | "search" | "user";

export interface AiCrawler {
  token: string;
  company: string;
  kind: AiCrawlerKind;
  /** What it does and what blocking it changes, in a sentence. */
  note: string;
  source: string;
}

export const AI_CRAWLERS: AiCrawler[] = [
  {
    token: "GPTBot",
    company: "OpenAI",
    kind: "training",
    note: "Collects pages that may be used to train OpenAI's models. Blocking it doesn't remove you from ChatGPT search.",
    source: "https://developers.openai.com/api/docs/bots",
  },
  {
    token: "ClaudeBot",
    company: "Anthropic",
    kind: "training",
    note: "Anthropic's training crawler. Blocking it asks that your pages be left out of future training data.",
    source: "https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler",
  },
  {
    token: "Google-Extended",
    company: "Google",
    kind: "training",
    note: "Not a separate crawler: a token that tells Google not to use your pages for Gemini training and grounding. It doesn't affect Google Search.",
    source: "https://developers.google.com/crawling/docs/google-extended",
  },
  {
    token: "Applebot-Extended",
    company: "Apple",
    kind: "training",
    note: "A token that tells Apple not to use pages Applebot crawled to train its models. Pages can still show in Apple search features.",
    source: "https://support.apple.com/en-us/119829",
  },
  {
    token: "meta-externalagent",
    company: "Meta",
    kind: "training",
    note: "Meta's crawler for training AI models and indexing content for its products.",
    source: "https://developers.facebook.com/documentation/sharing/webmasters/web-crawlers",
  },
  {
    token: "CCBot",
    company: "Common Crawl",
    kind: "training",
    note: "Builds the free Common Crawl dataset, which many AI companies train on. It's also used for research and search.",
    source: "https://commoncrawl.org/ccbot",
  },
  {
    token: "OAI-SearchBot",
    company: "OpenAI",
    kind: "search",
    note: "Finds pages for ChatGPT search. Blocking it keeps your pages out of ChatGPT search answers.",
    source: "https://developers.openai.com/api/docs/bots",
  },
  {
    token: "Claude-SearchBot",
    company: "Anthropic",
    kind: "search",
    note: "Indexes pages for Claude's search results. Blocking it can make your site less visible in Claude's answers.",
    source: "https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler",
  },
  {
    token: "PerplexityBot",
    company: "Perplexity",
    kind: "search",
    note: "Finds and links pages in Perplexity's answers. Perplexity says it isn't used to train AI models.",
    source: "https://docs.perplexity.ai/docs/resources/perplexity-crawlers",
  },
  {
    token: "ChatGPT-User",
    company: "OpenAI",
    kind: "user",
    note: "Opens a page when a ChatGPT user asks it to. OpenAI says robots.txt rules may not apply to it.",
    source: "https://developers.openai.com/api/docs/bots",
  },
  {
    token: "Claude-User",
    company: "Anthropic",
    kind: "user",
    note: "Fetches a page when a Claude user asks a question. Blocking it can make your site less visible in Claude's answers.",
    source: "https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler",
  },
  {
    token: "Perplexity-User",
    company: "Perplexity",
    kind: "user",
    note: "Visits a page when a Perplexity user asks a question. Perplexity says it generally ignores robots.txt.",
    source: "https://docs.perplexity.ai/docs/resources/perplexity-crawlers",
  },
];

export const AI_TRAINING_TOKENS = AI_CRAWLERS.filter((c) => c.kind === "training").map((c) => c.token);

export type PresetId = "allow-all" | "block-all" | "block-ai" | "wordpress" | "shopify";

export interface Preset {
  id: PresetId;
  label: string;
  description: string;
  /** Builds the preset; origin is "https://example.com" (no trailing slash) or "". */
  build(origin: string): RobotsConfig;
}

const sitemapAt = (origin: string, path: string) => (origin ? [`${origin}${path}`] : []);

export const PRESETS: Preset[] = [
  {
    id: "allow-all",
    label: "Allow all",
    description: "Every crawler may visit every page. The usual choice for a small business site.",
    build: (origin) => ({ groups: [{ agents: ["*"], rules: [] }], sitemaps: sitemapAt(origin, "/sitemap.xml") }),
  },
  {
    id: "block-ai",
    label: "Block AI training",
    description: "Search engines and AI search stay allowed; crawlers that collect pages to train AI models are blocked.",
    build: (origin) => ({
      groups: [
        { agents: ["*"], rules: [] },
        { agents: [...AI_TRAINING_TOKENS], rules: [{ type: "disallow", path: "/" }], comment: "AI training crawlers" },
      ],
      sitemaps: sitemapAt(origin, "/sitemap.xml"),
    }),
  },
  {
    id: "wordpress",
    label: "WordPress",
    description: "WordPress's own default: keep crawlers out of /wp-admin/ but allow admin-ajax.php, which themes and plugins use.",
    build: (origin) => ({
      groups: [
        {
          agents: ["*"],
          rules: [
            { type: "disallow", path: "/wp-admin/" },
            { type: "allow", path: "/wp-admin/admin-ajax.php" },
          ],
        },
      ],
      sitemaps: sitemapAt(origin, "/wp-sitemap.xml"),
    }),
  },
  {
    id: "shopify",
    label: "Shopify",
    description:
      "The main rules from Shopify's default file: checkout, cart, account and admin pages, sorted and filtered collection pages, and theme previews stay out of search.",
    build: (origin) => ({
      groups: [
        {
          agents: ["*"],
          rules: [
            { type: "disallow", path: "/admin" },
            { type: "disallow", path: "/cart/" },
            { type: "disallow", path: "/checkout" },
            { type: "disallow", path: "/checkouts/" },
            { type: "disallow", path: "/orders" },
            { type: "allow", path: "/account/login" },
            { type: "disallow", path: "/account" },
            { type: "disallow", path: "/collections/*sort_by*" },
            { type: "disallow", path: "/collections/*filter*&*filter*" },
            { type: "disallow", path: "/*?*preview_theme_id=*" },
          ],
        },
      ],
      sitemaps: sitemapAt(origin, "/sitemap.xml"),
    }),
  },
  {
    id: "block-all",
    label: "Block everything",
    description: "No crawler may visit any page. Only for staging or private sites: it removes a live site from Google over time.",
    build: () => ({ groups: [{ agents: ["*"], rules: [{ type: "disallow", path: "/" }] }], sitemaps: [] }),
  },
];

export function presetById(id: string): Preset | undefined {
  return PRESETS.find((p) => p.id === id);
}

/** "https://example.com/page" or "example.com" → "https://example.com"; "" when it isn't a web address. */
export function originOf(input: string): string {
  const value = input.trim();
  if (!value) return "";
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`);
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    if (!url.hostname.includes(".") && url.hostname !== "localhost") return "";
    return url.origin;
  } catch {
    return "";
  }
}

const oneLine = (s: string) => s.replace(/[\r\n]+/g, " ").trim();

/** The robots.txt text for a config. Empty agents and blank paths are skipped. */
export function buildRobots(config: RobotsConfig): string {
  const blocks: string[] = [];
  if (config.header?.trim()) {
    blocks.push(
      config.header
        .trim()
        .split(/\r?\n/)
        .map((l) => `# ${l.trim()}`.trimEnd())
        .join("\n"),
    );
  }
  for (const group of config.groups) {
    const agents = group.agents.map(oneLine).filter(Boolean);
    if (agents.length === 0) continue;
    const lines: string[] = [];
    if (group.comment?.trim()) lines.push(`# ${oneLine(group.comment)}`);
    for (const agent of agents) lines.push(`User-agent: ${agent}`);
    const rules = group.rules.map((r) => ({ ...r, path: oneLine(r.path) })).filter((r) => r.path);
    for (const rule of rules) lines.push(`${rule.type === "allow" ? "Allow" : "Disallow"}: ${rule.path}`);
    // A group needs at least one rule; an empty Disallow means "nothing is blocked".
    if (rules.length === 0) lines.push("Disallow:");
    if (group.crawlDelay && group.crawlDelay > 0) lines.push(`Crawl-delay: ${Math.min(60, Math.round(group.crawlDelay))}`);
    blocks.push(lines.join("\n"));
  }
  const sitemaps = config.sitemaps.map(oneLine).filter(Boolean);
  if (sitemaps.length) blocks.push(sitemaps.map((s) => `Sitemap: ${s}`).join("\n"));
  return `${blocks.join("\n\n")}\n`;
}

export type Severity = "error" | "warning" | "info";

export interface RobotsNote {
  severity: Severity;
  message: string;
  /** 1-based line, when the note is about one line. */
  line?: number;
}

const KNOWN = new Set(["user-agent", "allow", "disallow", "sitemap", "crawl-delay", "host", "clean-param"]);
const GOOGLE_LIMIT = 500 * 1024;

/**
 * Problems in a robots.txt file: lines crawlers will skip, rules outside a
 * group, relative sitemap addresses, a site-wide block, and files over
 * Google's 500 KiB limit.
 */
export function checkRobots(text: string): RobotsNote[] {
  const notes: RobotsNote[] = [];
  const bytes = new TextEncoder().encode(text).length;
  if (bytes > GOOGLE_LIMIT) {
    notes.push({ severity: "warning", message: `The file is ${Math.round(bytes / 1024)} KB. Google reads only the first 500 KiB and ignores the rest.` });
  }
  let inGroup = false;
  let groupAgents: string[] = [];
  let groupBlocksAll = false;
  const flushGroup = () => {
    if (groupBlocksAll && groupAgents.includes("*")) {
      notes.push({ severity: "warning", message: "User-agent: * with Disallow: / blocks every crawler from the whole site, Google included. Only use it on a staging or private site." });
    }
  };
  let lastWasAgent = false;
  const lines = text.split(/\r?\n/);
  for (let n = 0; n < lines.length; n++) {
    const line = lines[n].replace(/#.*$/, "").trim();
    if (!line) continue;
    const colon = line.indexOf(":");
    if (colon < 1) {
      notes.push({ severity: "warning", line: n + 1, message: `Line ${n + 1} has no "name: value" form, so crawlers skip it.` });
      continue;
    }
    const key = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (!KNOWN.has(key)) {
      notes.push({ severity: "warning", line: n + 1, message: `Line ${n + 1}: "${line.slice(0, colon).trim()}" isn't a robots.txt directive, so crawlers skip it.` });
      lastWasAgent = false;
      continue;
    }
    if (key === "user-agent") {
      if (!lastWasAgent) {
        flushGroup();
        groupAgents = [];
        groupBlocksAll = false;
      }
      groupAgents.push(value.toLowerCase());
      inGroup = true;
      lastWasAgent = true;
      if (!value) notes.push({ severity: "warning", line: n + 1, message: `Line ${n + 1}: User-agent has no name.` });
      continue;
    }
    lastWasAgent = false;
    if (key === "sitemap") {
      if (!/^https?:\/\//i.test(value)) notes.push({ severity: "error", line: n + 1, message: `Line ${n + 1}: the Sitemap address must be a full URL starting with https://.` });
      continue;
    }
    if (key === "allow" || key === "disallow") {
      if (!inGroup) {
        notes.push({ severity: "error", line: n + 1, message: `Line ${n + 1}: this rule comes before any User-agent line, so crawlers ignore it.` });
        continue;
      }
      if (value && !value.startsWith("/") && !value.startsWith("*")) {
        notes.push({ severity: "warning", line: n + 1, message: `Line ${n + 1}: paths should start with / (for example /${value}).` });
      }
      if (key === "disallow" && value === "/") groupBlocksAll = true;
      continue;
    }
    if (key === "crawl-delay") {
      notes.push({ severity: "info", line: n + 1, message: `Line ${n + 1}: Google ignores Crawl-delay. Bing and some other crawlers follow it.` });
      continue;
    }
    if (key === "host" || key === "clean-param") {
      notes.push({ severity: "info", line: n + 1, message: `Line ${n + 1}: ${line.slice(0, colon).trim()} is only read by Yandex. Google and Bing ignore it.` });
    }
  }
  flushGroup();
  return notes;
}

/** Notes on a config before it's built: things that are easy to get wrong in the form. */
export function checkConfig(config: RobotsConfig): RobotsNote[] {
  const notes: RobotsNote[] = [];
  const named = config.groups.filter((g) => g.agents.some((a) => a.trim()));
  if (named.length === 0) notes.push({ severity: "error", message: "Add at least one user agent. Use * for every crawler." });
  const seen = new Map<string, number>();
  for (const group of named) {
    for (const agent of group.agents.map((a) => a.trim().toLowerCase()).filter(Boolean)) seen.set(agent, (seen.get(agent) ?? 0) + 1);
    for (const rule of group.rules) {
      const path = rule.path.trim();
      if (path && !path.startsWith("/") && !path.startsWith("*")) {
        notes.push({ severity: "warning", message: `"${path}" should start with /, like /${path}.` });
      }
    }
    if (group.agents.some((a) => a.trim() === "*") && group.rules.some((r) => r.type === "disallow" && r.path.trim() === "/")) {
      notes.push({ severity: "warning", message: "This blocks every crawler from the whole site, Google included. Only use it on a staging or private site." });
    }
  }
  for (const [agent, count] of seen) {
    if (count > 1) notes.push({ severity: "info", message: `${agent} appears in ${count} groups. Google merges them, but other crawlers may only read the first, so it's safer to keep one group per crawler.` });
  }
  for (const sitemap of config.sitemaps.map((s) => s.trim()).filter(Boolean)) {
    if (!/^https?:\/\/[^/\s]+\.[^/\s]+/i.test(sitemap)) notes.push({ severity: "error", message: `"${sitemap}" isn't a full address. Sitemap lines need the whole URL, like https://example.com/sitemap.xml.` });
  }
  return notes;
}

/** Crawlers offered in the tester's list, by robots.txt token. */
export const TEST_AGENTS: { token: string; label: string }[] = [
  { token: "Googlebot", label: "Googlebot (Google Search)" },
  { token: "Googlebot-Image", label: "Googlebot-Image" },
  { token: "Bingbot", label: "Bingbot (Bing)" },
  { token: "Google-Extended", label: "Google-Extended (Gemini training)" },
  { token: "GPTBot", label: "GPTBot (OpenAI training)" },
  { token: "OAI-SearchBot", label: "OAI-SearchBot (ChatGPT search)" },
  { token: "ClaudeBot", label: "ClaudeBot (Anthropic training)" },
  { token: "Claude-SearchBot", label: "Claude-SearchBot" },
  { token: "PerplexityBot", label: "PerplexityBot" },
  { token: "Applebot", label: "Applebot (Apple)" },
  { token: "CCBot", label: "CCBot (Common Crawl)" },
  { token: "meta-externalagent", label: "meta-externalagent (Meta)" },
];

/** "/path?x=1" from a full URL or a path someone typed. */
export function pathOf(input: string): string {
  const value = input.trim();
  if (!value) return "/";
  if (value.startsWith("/")) return value.replace(/#.*$/, "");
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`);
    return `${url.pathname}${url.search}`;
  } catch {
    return `/${value.replace(/#.*$/, "")}`;
  }
}
