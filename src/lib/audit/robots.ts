/**
 * robots.txt, read the way Google documents it: the groups for the most
 * specific matching user agent apply (else "*"), merged when there are
 * several; within them the longest matching rule wins, and allow wins a tie.
 * "*" matches any characters and "$" anchors the end.
 *
 * No imports, so the robots.txt tester can run it in the browser.
 */

export interface RobotsRule {
  allow: boolean;
  path: string;
  /** 1-based line in the file. */
  line?: number;
}

export interface RobotsGroup {
  agents: string[];
  rules: RobotsRule[];
}

export interface Robots {
  groups: RobotsGroup[];
  sitemaps: string[];
}

export function parseRobots(text: string): Robots {
  const groups: RobotsGroup[] = [];
  const sitemaps: string[] = [];
  let current: RobotsGroup | null = null;
  let lastWasAgent = false;
  const lines = text.split(/\r?\n/);
  for (let n = 0; n < lines.length; n++) {
    const line = lines[n].replace(/#.*$/, "").trim();
    if (!line) continue;
    const colon = line.indexOf(":");
    if (colon < 1) continue;
    const key = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (key === "user-agent") {
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (key === "sitemap") {
      if (value) sitemaps.push(value);
      continue;
    }
    if ((key === "allow" || key === "disallow") && current) {
      // An empty Disallow allows everything; it adds no rule.
      if (value) current.rules.push({ allow: key === "allow", path: value, line: n + 1 });
    }
  }
  return { groups, sitemaps };
}

/**
 * The rules that apply to a crawler: every group naming the longest agent
 * token the crawler's name contains, merged into one; else the "*" groups.
 */
export function groupFor(robots: Robots, userAgent: string): RobotsGroup | null {
  const ua = userAgent.toLowerCase().trim();
  let token: string | null = null;
  for (const group of robots.groups) {
    for (const agent of group.agents) {
      if (agent === "*" || !agent || !ua.includes(agent)) continue;
      if (!token || agent.length > token.length) token = agent;
    }
  }
  const name = token ?? "*";
  const matching = robots.groups.filter((g) => g.agents.includes(name));
  if (matching.length === 0) return null;
  return { agents: [name], rules: matching.flatMap((g) => g.rules) };
}

function patternToRegex(path: string): RegExp {
  const anchored = path.endsWith("$");
  const body = (anchored ? path.slice(0, -1) : path)
    .split("*")
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*");
  return new RegExp(`^${body}${anchored ? "$" : ""}`);
}

export interface RobotsDecision {
  allowed: boolean;
  /** The user-agent the rules came from ("googlebot", "*"), or null when no group applies. */
  agent: string | null;
  /** The rule that decided, or null when none matched (allowed by default). */
  rule: RobotsRule | null;
}

/** Whether a crawler may fetch a path ("/page?x=1"), with the group and rule that decided. */
export function explainRobots(robots: Robots, userAgent: string, pathWithQuery: string): RobotsDecision {
  const group = groupFor(robots, userAgent);
  if (!group) return { allowed: true, agent: null, rule: null };
  let best: RobotsRule | null = null;
  for (const rule of group.rules) {
    if (!patternToRegex(rule.path).test(pathWithQuery)) continue;
    if (!best || rule.path.length > best.path.length || (rule.path.length === best.path.length && rule.allow)) best = rule;
  }
  return { allowed: best ? best.allow : true, agent: group.agents[0], rule: best };
}

/** Whether a crawler may fetch a path ("/page?x=1"). */
export function isAllowed(robots: Robots, userAgent: string, pathWithQuery: string): boolean {
  return explainRobots(robots, userAgent, pathWithQuery).allowed;
}
