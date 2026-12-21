/**
 * Runs a JavaScript regular expression over some text: every match with its
 * groups, and the text after a replacement. Called from a Web Worker
 * (regex.worker.ts), so a pattern that backtracks for ever can be stopped.
 */

/** Longest test text, in UTF-16 code units. */
export const MAX_TEXT = 200_000;
/** Matches returned with their details; the rest are only counted. */
export const MAX_MATCHES = 1000;
/** Stop counting here, so a pattern that matches everywhere ends quickly. */
export const MAX_COUNT = 100_000;
/** The flags the tester offers, in the order JavaScript writes them. */
export const FLAGS = ["g", "i", "m", "s", "u", "y"] as const;

export interface RegexMatch {
  index: number;
  end: number;
  text: string;
  /** Numbered groups (group 1 first); undefined when a group took no part. */
  groups: (string | undefined)[];
  /** Named groups by name, if the pattern has any. */
  named: Record<string, string | undefined>;
}

export type RunResult =
  | { ok: true; matches: RegexMatch[]; total: number; truncated: boolean; replaced: string | null }
  | { ok: false; error: string; timedOut?: boolean; stale?: boolean };

/** Puts flags in JavaScript's order and drops unknown or repeated ones. */
export function normalizeFlags(flags: string): string {
  return FLAGS.filter((f) => flags.includes(f)).join("");
}

/** The browser's error message without the repeated pattern in front of it. */
export function cleanError(err: unknown, pattern: string, flags: string): string {
  const message = err instanceof Error ? err.message : String(err);
  for (const prefix of [`Invalid regular expression: /${pattern}/${flags}: `, `Invalid regular expression: /${pattern}/: `]) {
    if (message.startsWith(prefix)) return capitalize(message.slice(prefix.length));
  }
  return capitalize(message.replace(/^Invalid regular expression: /, ""));
}

const capitalize = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** Compiles the pattern, or says why it can't be compiled. */
export function compile(pattern: string, flags: string): { ok: true; re: RegExp } | { ok: false; error: string } {
  const f = normalizeFlags(flags);
  try {
    return { ok: true, re: new RegExp(pattern, f) };
  } catch (err) {
    return { ok: false, error: cleanError(err, pattern, f) };
  }
}

/** After an empty match, step over one character (a whole emoji with the u flag). */
function advance(text: string, at: number, unicode: boolean): number {
  if (unicode && at < text.length - 1) {
    const c = text.charCodeAt(at);
    const next = text.charCodeAt(at + 1);
    if (c >= 0xd800 && c <= 0xdbff && next >= 0xdc00 && next <= 0xdfff) return at + 2;
  }
  return at + 1;
}

function toMatch(m: RegExpExecArray): RegexMatch {
  return {
    index: m.index,
    end: m.index + m[0].length,
    text: m[0],
    groups: m.slice(1),
    named: m.groups ? { ...m.groups } : {},
  };
}

/**
 * Every match of the pattern in the text: all of them with the g flag, as
 * String.prototype.matchAll finds them, otherwise the first, as exec does.
 * With a replacement, also the text after String.prototype.replace.
 */
export function runRegex(pattern: string, flags: string, text: string, replacement: string | null): RunResult {
  const compiled = compile(pattern, flags);
  if (!compiled.ok) return compiled;
  const re = compiled.re;
  if (text.length > MAX_TEXT) return { ok: false, error: `The test text is over ${MAX_TEXT.toLocaleString("en-US")} characters. Try a shorter sample.` };

  const matches: RegexMatch[] = [];
  let total = 0;
  if (re.global) {
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      total++;
      if (matches.length < MAX_MATCHES) matches.push(toMatch(m));
      if (m[0] === "") re.lastIndex = advance(text, re.lastIndex, re.unicode);
      if (total >= MAX_COUNT) break;
    }
  } else {
    const m = re.exec(text);
    if (m) {
      total = 1;
      matches.push(toMatch(m));
    }
  }
  const replaced = replacement === null ? null : text.replace(new RegExp(pattern, re.flags), replacement);
  return { ok: true, matches, total, truncated: total >= MAX_COUNT, replaced };
}

export interface Segment {
  text: string;
  /** Index of the match this part belongs to, or -1 for text between matches. */
  match: number;
}

/** The text cut into plain and matched parts, for highlighting. Empty matches become empty parts. */
export function segments(text: string, matches: RegexMatch[]): Segment[] {
  const out: Segment[] = [];
  let at = 0;
  matches.forEach((m, i) => {
    if (m.index < at || m.end > text.length) return;
    if (m.index > at) out.push({ text: text.slice(at, m.index), match: -1 });
    out.push({ text: m.text, match: i });
    at = m.end;
  });
  if (at < text.length) out.push({ text: text.slice(at), match: -1 });
  return out;
}
