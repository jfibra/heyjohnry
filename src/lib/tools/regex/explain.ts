/**
 * Explains a JavaScript regular expression in plain English, one line per
 * part, indented inside groups. Only called for patterns the browser has
 * already accepted (see compile in run.ts), so it can trust the syntax; it
 * still never throws, and anything it doesn't recognise is shown as-is.
 */

export type ExplainKind = "text" | "class" | "set" | "any" | "anchor" | "group" | "look" | "option" | "backref";

export interface ExplainItem {
  /** The part of the pattern this line is about. */
  token: string;
  text: string;
  depth: number;
  kind: ExplainKind;
}

export interface Explained {
  items: ExplainItem[];
  /** Capturing groups in order: the name, or null for an unnamed group. */
  groups: (string | null)[];
}

type Quant = { min: number; max: number; lazy: boolean; src: string };
type Node =
  | { t: "char"; ch: string; src: string }
  | { t: "atom"; src: string; text: string; kind: ExplainKind }
  | { t: "group"; open: string; src: string; kind: "capture" | "plain" | "ahead" | "not-ahead" | "behind" | "not-behind" | "flags"; name?: string; index?: number; flags?: string; body: Node[][] }
  | { t: "quant"; node: Node; q: Quant; src: string };

/** What each flag the tester offers does. */
export const FLAG_INFO: Record<string, { name: string; text: string }> = {
  g: { name: "global", text: "Find every match, not just the first." },
  i: { name: "ignore case", text: "Upper and lower case letters match each other." },
  m: { name: "multiline", text: "^ and $ match at the start and end of every line, not just of the whole text." },
  s: { name: "dotAll", text: "The dot matches line breaks too." },
  u: { name: "unicode", text: "Reads the text as Unicode characters, so an emoji counts as one, and allows \\p{…} and \\u{…}." },
  y: { name: "sticky", text: "Each match has to start exactly where the last one ended." },
};

const SHORTHAND: Record<string, string> = {
  d: "any digit (0–9)",
  D: "any character except a digit",
  w: "a letter, digit or underscore (A–Z, a–z, 0–9, _)",
  W: "any character except a letter, digit or underscore",
  s: "any whitespace (space, tab, line break and similar)",
  S: "any character except whitespace",
};
const CONTROL: Record<string, [string, string]> = {
  n: ["\n", "a line break (\\n)"],
  r: ["\r", "a carriage return (\\r)"],
  t: ["\t", "a tab"],
  v: ["\v", "a vertical tab"],
  f: ["\f", "a form feed"],
};
const PROPERTIES: Record<string, string> = {
  L: "any letter, in any language",
  Letter: "any letter, in any language",
  Lu: "any uppercase letter",
  Uppercase_Letter: "any uppercase letter",
  Ll: "any lowercase letter",
  Lowercase_Letter: "any lowercase letter",
  N: "any number character, in any script",
  Nd: "any decimal digit, in any script",
  P: "any punctuation",
  Punctuation: "any punctuation",
  S: "any symbol",
  Emoji: "any emoji character (digits, # and * count too)",
  Extended_Pictographic: "any pictographic emoji",
  White_Space: "any whitespace",
};

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function quote(ch: string): string {
  if (ch === " ") return "a space";
  for (const [, [c, name]] of Object.entries(CONTROL)) if (c === ch) return name;
  const code = ch.codePointAt(0) ?? 0;
  if (code < 0x20 || code === 0x7f) return `the control character U+${code.toString(16).toUpperCase().padStart(4, "0")}`;
  return `“${ch}”`;
}

function quantText(q: Quant): string {
  const { min, max, lazy } = q;
  let s: string;
  if (min === max) s = min === 1 ? "exactly once" : min === 0 ? "zero times (never)" : `exactly ${min} times`;
  else if (min === 0 && max === Infinity) s = "zero or more times";
  else if (min === 1 && max === Infinity) s = "one or more times";
  else if (min === 0 && max === 1) return lazy ? "optional, left out if possible" : "optional (zero or one time)";
  else if (max === Infinity) s = `${min} or more times`;
  else s = `between ${min} and ${max} times`;
  if (min !== max) s += lazy ? ", as few as possible" : ", as many as possible";
  return s;
}

class Parser {
  i = 0;
  groups: (string | null)[] = [];
  readonly p: string;
  readonly unicode: boolean;
  constructor(p: string, unicode: boolean) {
    this.p = p;
    this.unicode = unicode;
  }

  peek(n = 0) {
    return this.p[this.i + n];
  }

  /** One character, or a surrogate pair as one with the u flag. */
  takeChar(): string {
    const c = this.p[this.i++];
    if (this.unicode && c >= "\ud800" && c <= "\udbff" && this.i < this.p.length) {
      const d = this.p[this.i];
      if (d >= "\udc00" && d <= "\udfff") {
        this.i++;
        return c + d;
      }
    }
    return c;
  }

  alternation(): Node[][] {
    const branches: Node[][] = [this.sequence()];
    while (this.peek() === "|") {
      this.i++;
      branches.push(this.sequence());
    }
    return branches;
  }

  sequence(): Node[] {
    const out: Node[] = [];
    while (this.i < this.p.length && this.peek() !== "|" && this.peek() !== ")") {
      const start = this.i;
      const node = this.atom();
      const q = this.quantifier();
      out.push(q ? { t: "quant", node, q, src: this.p.slice(start, this.i) } : node);
    }
    return out;
  }

  quantifier(): Quant | null {
    const start = this.i;
    const c = this.peek();
    let min: number, max: number;
    if (c === "*") [min, max] = [0, Infinity];
    else if (c === "+") [min, max] = [1, Infinity];
    else if (c === "?") [min, max] = [0, 1];
    else if (c === "{") {
      const m = /^\{(\d+)(,(\d*))?\}/.exec(this.p.slice(this.i));
      if (!m) return null;
      min = Number(m[1]);
      max = m[2] ? (m[3] ? Number(m[3]) : Infinity) : min;
      this.i += m[0].length - 1;
    } else return null;
    this.i++;
    let lazy = false;
    if (this.peek() === "?") {
      lazy = true;
      this.i++;
    }
    return { min, max, lazy, src: this.p.slice(start, this.i) };
  }

  atom(): Node {
    const start = this.i;
    const c = this.peek();
    if (c === "(") return this.group();
    if (c === "[") return this.charClass();
    if (c === "\\") return this.escape(false);
    this.i++;
    if (c === "^") return { t: "atom", src: c, text: "@start", kind: "anchor" };
    if (c === "$") return { t: "atom", src: c, text: "@end", kind: "anchor" };
    if (c === ".") return { t: "atom", src: c, text: "@dot", kind: "any" };
    this.i = start;
    const ch = this.takeChar();
    return { t: "char", ch, src: ch };
  }

  group(): Node {
    const start = this.i;
    this.i++; // (
    let kind: Extract<Node, { t: "group" }>["kind"] = "capture";
    let name: string | undefined;
    let flags: string | undefined;
    const rest = this.p.slice(this.i);
    let m: RegExpExecArray | null;
    if (rest.startsWith("?:")) [kind, this.i] = ["plain", this.i + 2];
    else if (rest.startsWith("?=")) [kind, this.i] = ["ahead", this.i + 2];
    else if (rest.startsWith("?!")) [kind, this.i] = ["not-ahead", this.i + 2];
    else if (rest.startsWith("?<=")) [kind, this.i] = ["behind", this.i + 3];
    else if (rest.startsWith("?<!")) [kind, this.i] = ["not-behind", this.i + 3];
    else if ((m = /^\?<([^>]+)>/.exec(rest))) {
      name = m[1];
      this.i += m[0].length;
    } else if ((m = /^\?([ims]*)(?:-([ims]*))?:/.exec(rest))) {
      kind = "flags";
      flags = [m[1] && `${m[1].split("").join(", ")} on`, m[2] && `${m[2].split("").join(", ")} off`].filter(Boolean).join(", ");
      this.i += m[0].length;
    }
    let index: number | undefined;
    if (kind === "capture") {
      this.groups.push(name ?? null);
      index = this.groups.length;
    }
    const open = this.p.slice(start, this.i);
    const body = this.alternation();
    if (this.peek() === ")") this.i++;
    return { t: "group", open, src: this.p.slice(start, this.i), kind, name, index, flags, body };
  }

  /** \x escapes. In a class, \b is a backspace and \B, \k and backreferences don't apply. */
  escape(inClass: boolean): Node {
    const start = this.i;
    this.i++; // backslash
    const c = this.peek();
    if (c === undefined) return { t: "char", ch: "\\", src: "\\" };
    this.i++;
    const src = () => this.p.slice(start, this.i);
    if (SHORTHAND[c]) return { t: "atom", src: src(), text: SHORTHAND[c], kind: "class" };
    if (CONTROL[c]) return { t: "char", ch: CONTROL[c][0], src: src() };
    if (c === "b") return inClass ? { t: "char", ch: "\b", src: src() } : { t: "atom", src: src(), text: "a word boundary: the edge between a letter, digit or underscore and anything else", kind: "anchor" };
    if (c === "B" && !inClass) return { t: "atom", src: src(), text: "not a word boundary", kind: "anchor" };
    if (c === "0" && !/[0-9]/.test(this.peek() ?? "")) return { t: "char", ch: "\0", src: src() };
    if (c === "x") {
      const m = /^[0-9a-fA-F]{2}/.exec(this.p.slice(this.i));
      if (m) {
        this.i += 2;
        return { t: "char", ch: String.fromCharCode(parseInt(m[0], 16)), src: src() };
      }
    }
    if (c === "u") {
      const rest = this.p.slice(this.i);
      const braced = this.unicode ? /^\{([0-9a-fA-F]+)\}/.exec(rest) : null;
      const four = /^[0-9a-fA-F]{4}/.exec(rest);
      if (braced) {
        this.i += braced[0].length;
        return { t: "char", ch: String.fromCodePoint(parseInt(braced[1], 16)), src: src() };
      }
      if (four) {
        this.i += 4;
        return { t: "char", ch: String.fromCharCode(parseInt(four[0], 16)), src: src() };
      }
    }
    if (c === "c" && /^[A-Za-z]/.test(this.p.slice(this.i))) {
      const letter = this.p[this.i++];
      return { t: "char", ch: String.fromCharCode(letter.toUpperCase().charCodeAt(0) % 32), src: src() };
    }
    if ((c === "p" || c === "P") && this.unicode) {
      const m = /^\{([^}]*)\}/.exec(this.p.slice(this.i));
      if (m) {
        this.i += m[0].length;
        const [key, value] = m[1].split("=");
        const what = value
          ? /^(Script|sc|Script_Extensions|scx)$/.test(key)
            ? `any character in the ${value.replace(/_/g, " ")} script`
            : `any character whose ${key} is ${value}`
          : PROPERTIES[key] ?? `any character with the Unicode property ${key}`;
        return { t: "atom", src: src(), text: c === "p" ? what : `any character that isn't ${what.replace(/^any /, "")}`, kind: "class" };
      }
    }
    if (!inClass && c === "k") {
      const m = /^<([^>]+)>/.exec(this.p.slice(this.i));
      if (m) {
        this.i += m[0].length;
        return { t: "atom", src: src(), text: `the same text the group “${m[1]}” matched`, kind: "backref" };
      }
    }
    if (!inClass && /[1-9]/.test(c)) {
      while (/[0-9]/.test(this.peek() ?? "")) this.i++;
      const n = Number(this.p.slice(start + 1, this.i));
      return { t: "atom", src: src(), text: `the same text group ${n} matched`, kind: "backref" };
    }
    // Anything else escaped stands for itself: \. \* \/ \\ …
    this.i = start + 1;
    const ch = this.takeChar();
    return { t: "char", ch, src: this.p.slice(start, this.i) };
  }

  charClass(): Node {
    const start = this.i;
    this.i++; // [
    let negated = false;
    if (this.peek() === "^") {
      negated = true;
      this.i++;
    }
    const parts: string[] = [];
    const one = (): { label: string; ch: string | null } => {
      if (this.peek() === "\\") {
        const node = this.escape(true);
        return node.t === "char" ? { label: quote(node.ch), ch: node.ch } : { label: node.t === "atom" ? node.text : node.src, ch: null };
      }
      const ch = this.takeChar();
      return { label: quote(ch), ch };
    };
    while (this.i < this.p.length && this.peek() !== "]") {
      const a = one();
      if (this.peek() === "-" && this.peek(1) !== "]" && this.peek(1) !== undefined && a.ch !== null) {
        const save = this.i;
        this.i++;
        const b = one();
        if (b.ch !== null) {
          parts.push(`${a.label} to ${b.label}`);
          continue;
        }
        this.i = save;
      }
      parts.push(a.label);
    }
    if (this.peek() === "]") this.i++;
    const src = this.p.slice(start, this.i);
    let text: string;
    if (!parts.length) text = negated ? "any character at all, including line breaks" : "nothing (an empty set never matches)";
    else text = `${negated ? "any one character except" : "one character from"}: ${parts.join(", ")}`;
    return { t: "atom", src, text, kind: "set" };
  }
}

/** Explains a pattern the browser accepts with these flags. */
export function explainRegex(pattern: string, flags: string): Explained {
  const parser = new Parser(pattern, flags.includes("u") || flags.includes("v"));
  const items: ExplainItem[] = [];
  const multiline = flags.includes("m");
  const dotAll = flags.includes("s");
  const ignoreCase = flags.includes("i");

  const atomText = (node: Extract<Node, { t: "atom" }>): string => {
    if (node.text === "@start") return multiline ? "the start of a line" : "the start of the text";
    if (node.text === "@end") return multiline ? "the end of a line" : "the end of the text";
    if (node.text === "@dot") return dotAll ? "any character, including line breaks" : "any character except a line break";
    return node.text;
  };

  const charText = (chars: string) => {
    const single = [...chars].length === 1;
    const text = single ? (quote(chars).startsWith("“") ? `the character ${quote(chars)}` : quote(chars)) : `the text “${chars}”`;
    return ignoreCase && /[a-z]/i.test(chars) ? `${text}, in upper or lower case` : text;
  };

  const groupText = (g: Extract<Node, { t: "group" }>): [string, ExplainKind] => {
    switch (g.kind) {
      case "capture":
        return [`group ${g.index}${g.name ? `, named “${g.name}”` : ""}: captures what it matches`, "group"];
      case "plain":
        return ["a group that isn't captured, so the parts inside act as one unit", "group"];
      case "ahead":
        return ["lookahead: only if followed by this, which isn't part of the match", "look"];
      case "not-ahead":
        return ["negative lookahead: only if NOT followed by this", "look"];
      case "behind":
        return ["lookbehind: only if preceded by this, which isn't part of the match", "look"];
      case "not-behind":
        return ["negative lookbehind: only if NOT preceded by this", "look"];
      case "flags":
        return [`a group with flags turned ${g.flags || "on"} inside it`, "group"];
    }
  };

  const emitSequence = (nodes: Node[], depth: number) => {
    let run = "";
    let runSrc = "";
    const flush = () => {
      if (!runSrc) return;
      items.push({ token: runSrc, text: cap(charText(run)), depth, kind: "text" });
      run = "";
      runSrc = "";
    };
    for (const node of nodes) {
      if (node.t === "char") {
        run += node.ch;
        runSrc += node.src;
        continue;
      }
      flush();
      emitNode(node, depth, null);
    }
    flush();
  };

  const emitBranches = (branches: Node[][], depth: number) => {
    if (branches.length === 1) return emitSequence(branches[0], depth);
    branches.forEach((branch, k) => {
      const token = branch.map((n) => n.src).join("");
      items.push({
        token: token || "(empty)",
        text: `Option ${k + 1} of ${branches.length}${k === 0 ? ", tried first" : ""}${branch.length ? "" : ": nothing, which always matches"}`,
        depth,
        kind: "option",
      });
      emitSequence(branch, depth + 1);
    });
  };

  const emitNode = (node: Node, depth: number, q: Quant | null) => {
    const suffix = q ? `, ${quantText(q)}` : "";
    if (node.t === "quant") return emitNode(node.node, depth, node.q);
    if (node.t === "char") {
      items.push({ token: node.src + (q?.src ?? ""), text: cap(charText(node.ch)) + suffix, depth, kind: "text" });
      return;
    }
    if (node.t === "atom") {
      items.push({ token: node.src + (q?.src ?? ""), text: cap(atomText(node)) + suffix, depth, kind: node.kind });
      return;
    }
    const [text, kind] = groupText(node);
    const token = node.src.length <= 24 ? node.src : `${node.open}…)`;
    items.push({ token: token + (q?.src ?? ""), text: cap(text) + suffix, depth, kind });
    emitBranches(node.body, depth + 1);
  };

  const branches = parser.alternation();
  emitBranches(branches, 0);
  return { items, groups: parser.groups };
}

/** A sentence for the match count. */
export function countText(total: number, truncated: boolean): string {
  if (truncated) return `More than ${total.toLocaleString("en-US")} matches`;
  return total ? `${plural(total, "match", "matches")}` : "No match";
}
