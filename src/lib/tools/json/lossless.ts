/**
 * A JSON parser and printer that never changes a number.
 *
 * JSON.parse turns every number into a 64-bit float, so
 * 12345678901234567890 comes back as 12345678901234567000 and 1e400 as
 * Infinity (printed as null). Here numbers stay as the text that was typed,
 * so formatting and minifying are exact. The parser is iterative (no
 * recursion), so deeply nested input can't overflow the call stack.
 *
 * Lenient mode (used by Auto-fix) also accepts what people paste from code:
 * // and /* comments, trailing commas, single-quoted strings and unquoted
 * keys, and lists each repair it made.
 */

export type JsonNode =
  | { type: "object"; entries: JsonEntry[] }
  | { type: "array"; items: JsonNode[] }
  | { type: "string"; value: string }
  | { type: "number"; raw: string }
  | { type: "boolean"; value: boolean }
  | { type: "null" };

export interface JsonEntry {
  key: string;
  value: JsonNode;
}

export class JsonSyntaxError extends Error {
  /** 1-based line and column (columns count UTF-16 code units, like editors). */
  readonly line: number;
  readonly column: number;
  /** 0-based offset into the text. */
  readonly offset: number;
  /** A short hint, e.g. that Auto-fix can repair this. */
  readonly hint?: string;

  constructor(message: string, text: string, offset: number, hint?: string) {
    const { line, column } = lineColumn(text, offset);
    super(message);
    this.name = "JsonSyntaxError";
    this.line = line;
    this.column = column;
    this.offset = offset;
    this.hint = hint;
  }
}

export function lineColumn(text: string, offset: number): { line: number; column: number } {
  let line = 1;
  let lineStart = 0;
  const end = Math.min(offset, text.length);
  for (let i = 0; i < end; i++) {
    if (text.charCodeAt(i) === 10) {
      line++;
      lineStart = i + 1;
    }
  }
  return { line, column: end - lineStart + 1 };
}

/** The full text of line `line` (1-based) and where it starts. */
export function lineAt(text: string, line: number): { text: string; start: number } {
  let start = 0;
  for (let l = 1; l < line; l++) {
    const next = text.indexOf("\n", start);
    if (next < 0) return { text: "", start: text.length };
    start = next + 1;
  }
  const end = text.indexOf("\n", start);
  return { text: text.slice(start, end < 0 ? text.length : end).replace(/\r$/, ""), start };
}

export interface ParseOptions {
  lenient?: boolean;
}

export interface ParseResult {
  node: JsonNode;
  /** Repairs made in lenient mode, e.g. "Removed 2 trailing commas". */
  fixes: string[];
}

const NUMBER_RE = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
const LENIENT_NUMBER_RE = /[+-]?(?:0[xX][0-9a-fA-F]+|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?|Infinity|NaN)/y;
const IDENT_RE = /[A-Za-z_$][A-Za-z0-9_$]*/y;

type Frame =
  | { kind: "array"; items: JsonNode[]; node: JsonNode }
  | { kind: "object"; entries: JsonEntry[]; key: string | null; node: JsonNode };

function describe(ch: string): string {
  if (ch === "") return "end of input";
  if (ch === "\n" || ch === "\r") return "a line break";
  if (ch === "\t") return "a tab";
  return `'${ch}'`;
}

export function parseJson(text: string, options: ParseOptions = {}): ParseResult {
  const lenient = options.lenient === true;
  const counts = { comments: 0, trailingCommas: 0, singleQuotes: 0, unquotedKeys: 0, numbers: 0, missingCommas: 0 };
  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  const n = text.length;

  const fail = (message: string, at = i, hint?: string): never => {
    throw new JsonSyntaxError(message, text, at, hint);
  };

  /** Skips whitespace, and comments in lenient mode. */
  const skip = () => {
    for (;;) {
      const c = text.charCodeAt(i);
      if (c === 32 || c === 9 || c === 10 || c === 13) {
        i++;
        continue;
      }
      if (c === 47 /* / */ && (text[i + 1] === "/" || text[i + 1] === "*")) {
        if (!lenient) fail("Comments aren't allowed in JSON.", i, "Auto-fix removes comments.");
        counts.comments++;
        if (text[i + 1] === "/") {
          const end = text.indexOf("\n", i);
          i = end < 0 ? n : end;
        } else {
          const end = text.indexOf("*/", i + 2);
          if (end < 0) fail("This comment is never closed with */.");
          i = end + 2;
        }
        continue;
      }
      if (lenient && c === 0xa0) {
        i++;
        continue;
      }
      return;
    }
  };

  const readString = (quote: string): string => {
    const start = i;
    i++; // opening quote
    let out = "";
    let chunk = i;
    for (;;) {
      if (i >= n) fail("This string is never closed.", start);
      const ch = text[i];
      if (ch === quote) {
        out += text.slice(chunk, i);
        i++;
        return out;
      }
      if (ch === "\\") {
        out += text.slice(chunk, i);
        const e = text[i + 1];
        switch (e) {
          case '"':
          case "\\":
          case "/":
            out += e;
            i += 2;
            break;
          case "'":
            if (!lenient) fail("\\' isn't a JSON escape: a single quote needs no backslash.", i);
            out += "'";
            i += 2;
            break;
          case "b":
            out += "\b";
            i += 2;
            break;
          case "f":
            out += "\f";
            i += 2;
            break;
          case "n":
            out += "\n";
            i += 2;
            break;
          case "r":
            out += "\r";
            i += 2;
            break;
          case "t":
            out += "\t";
            i += 2;
            break;
          case "u": {
            const hex = text.slice(i + 2, i + 6);
            if (!/^[0-9a-fA-F]{4}$/.test(hex)) fail("\\u must be followed by four hex digits.", i);
            out += String.fromCharCode(parseInt(hex, 16));
            i += 6;
            break;
          }
          default:
            fail(e === undefined ? "This string is never closed." : `\\${e} isn't a valid escape in JSON.`, i);
        }
        chunk = i;
        continue;
      }
      const code = text.charCodeAt(i);
      if (code < 0x20) {
        if (code === 10 || code === 13) fail("Strings can't contain a line break: use \\n.", i);
        fail(`Strings can't contain control characters (U+${code.toString(16).padStart(4, "0").toUpperCase()}): escape it.`, i);
      }
      i++;
    }
  };

  /** A value that isn't an object or array; returns null at '{' or '['. */
  const readScalar = (): JsonNode => {
    const ch = text[i];
    if (ch === '"') return { type: "string", value: readString('"') };
    if (ch === "'") {
      if (!lenient) fail("JSON strings use double quotes, not single quotes.", i, "Auto-fix converts single quotes.");
      counts.singleQuotes++;
      return { type: "string", value: readString("'") };
    }
    if (ch === "-" || (ch >= "0" && ch <= "9")) {
      NUMBER_RE.lastIndex = i;
      const m = NUMBER_RE.exec(text);
      const next = m ? text[i + m[0].length] : undefined;
      if (m && !(next && /[0-9.eExX]/.test(next))) {
        i += m[0].length;
        return { type: "number", raw: m[0] };
      }
      if (!lenient) {
        if (/^-?0\d/.test(text.slice(i, i + 3))) fail("Numbers can't have leading zeros.", i);
        fail("This isn't a valid JSON number.", i);
      }
    }
    if (lenient) {
      LENIENT_NUMBER_RE.lastIndex = i;
      const m = LENIENT_NUMBER_RE.exec(text);
      if (m) {
        const fixed = fixNumber(m[0]);
        if (fixed !== null) {
          i += m[0].length;
          if (fixed !== m[0]) counts.numbers++;
          return fixed === "null" ? { type: "null" } : { type: "number", raw: fixed };
        }
      }
    }
    if (text.startsWith("true", i)) {
      i += 4;
      return { type: "boolean", value: true };
    }
    if (text.startsWith("false", i)) {
      i += 5;
      return { type: "boolean", value: false };
    }
    if (text.startsWith("null", i)) {
      i += 4;
      return { type: "null" };
    }
    if (ch === undefined) fail("The JSON ends too early: a value is missing.");
    const word = /^[A-Za-z_]+/.exec(text.slice(i, i + 20))?.[0];
    if (word === "True" || word === "False" || word === "None" || word === "undefined" || word === "NaN" || word === "Infinity") {
      fail(`${word} isn't JSON: use ${word === "True" ? "true" : word === "False" ? "false" : "null"}.`);
    }
    return fail(`Unexpected ${describe(ch)}: a value was expected here.`);
  };

  const readKey = (): string => {
    const ch = text[i];
    if (ch === '"') return readString('"');
    if (lenient && ch === "'") {
      counts.singleQuotes++;
      return readString("'");
    }
    if (lenient) {
      IDENT_RE.lastIndex = i;
      const m = IDENT_RE.exec(text);
      if (m) {
        counts.unquotedKeys++;
        i += m[0].length;
        return m[0];
      }
    }
    if (/[A-Za-z_$]/.test(ch ?? "")) fail("Property names need double quotes.", i, "Auto-fix adds the quotes.");
    if (ch === "'") fail("Property names need double quotes, not single quotes.", i, "Auto-fix converts single quotes.");
    return fail(`Unexpected ${describe(ch ?? "")}: a property name in double quotes was expected.`);
  };

  const stack: Frame[] = [];
  let root: JsonNode | null = null;

  /** Puts a finished value into its parent, or makes it the root. */
  const attach = (value: JsonNode) => {
    const top = stack[stack.length - 1];
    if (!top) root = value;
    else if (top.kind === "array") top.items.push(value);
    else {
      top.entries.push({ key: top.key as string, value });
      top.key = null;
    }
  };

  /** Opens a container or reads a scalar at the current position. */
  const readValue = () => {
    skip();
    const ch = text[i];
    if (ch === "{") {
      i++;
      const node: JsonNode = { type: "object", entries: [] };
      stack.push({ kind: "object", entries: node.entries, key: null, node });
      return;
    }
    if (ch === "[") {
      i++;
      const node: JsonNode = { type: "array", items: [] };
      stack.push({ kind: "array", items: node.items, node });
      return;
    }
    attach(readScalar());
  };

  readValue();
  // Each turn: we just opened a container or attached a value.
  let justOpened = stack.length > 0;
  while (stack.length > 0) {
    const top = stack[stack.length - 1];
    skip();
    const close = top.kind === "array" ? "]" : "}";
    const ch = text[i];

    if (justOpened) {
      justOpened = false;
      if (ch === close) {
        i++;
        stack.pop();
        attach(top.node);
        continue;
      }
    } else {
      // After a value: ',' or the closing bracket.
      if (ch === close) {
        i++;
        stack.pop();
        attach(top.node);
        continue;
      }
      if (ch === ",") {
        const comma = i;
        i++;
        skip();
        if (text[i] === close) {
          if (!lenient) fail("Trailing comma: remove the last ','.", comma, "Auto-fix removes trailing commas.");
          counts.trailingCommas++;
          continue;
        }
      } else if (lenient && ch !== undefined && (ch === '"' || ch === "'" || ch === "{" || ch === "[" || /[-0-9tfnA-Za-z_$]/.test(ch))) {
        // A missing comma between two values on separate lines.
        counts.missingCommas++;
      } else if (ch === undefined) {
        fail(top.kind === "array" ? "The JSON ends too early: ']' is missing." : "The JSON ends too early: '}' is missing.");
      } else {
        fail(
          top.kind === "array"
            ? `Unexpected ${describe(ch)}: expected ',' or ']' after an array item.`
            : `Unexpected ${describe(ch)}: expected ',' or '}' after a property value.`,
        );
      }
    }

    skip();
    if (top.kind === "object") {
      if (text[i] === undefined) fail("The JSON ends too early: '}' is missing.");
      top.key = readKey();
      skip();
      if (text[i] !== ":") fail(`Unexpected ${describe(text[i] ?? "")}: expected ':' after the property name.`);
      i++;
    }
    const depth = stack.length;
    readValue();
    justOpened = stack.length > depth;
  }

  skip();
  if (i < n) fail(`Unexpected ${describe(text[i])} after the end of the JSON.`, i, "Only one top-level value is allowed.");

  const fixes: string[] = [];
  const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
  if (counts.comments) fixes.push(`Removed ${plural(counts.comments, "comment", "comments")}`);
  if (counts.trailingCommas) fixes.push(`Removed ${plural(counts.trailingCommas, "trailing comma", "trailing commas")}`);
  if (counts.singleQuotes) fixes.push(`Converted ${plural(counts.singleQuotes, "single-quoted string", "single-quoted strings")} to double quotes`);
  if (counts.unquotedKeys) fixes.push(`Quoted ${plural(counts.unquotedKeys, "property name", "property names")}`);
  if (counts.missingCommas) fixes.push(`Added ${plural(counts.missingCommas, "missing comma", "missing commas")}`);
  if (counts.numbers) fixes.push(`Rewrote ${plural(counts.numbers, "number", "numbers")} that JSON doesn't allow`);
  return { node: root as unknown as JsonNode, fixes };
}

/** True when `raw` is a number exactly as JSON writes it ("007", "+1" and ".5" are not). */
export function isJsonNumber(raw: string): boolean {
  NUMBER_RE.lastIndex = 0;
  const m = NUMBER_RE.exec(raw);
  return m !== null && m[0] === raw;
}

/**
 * A number literal as JSON: unchanged when it's already valid JSON, otherwise
 * rewritten (+1 → 1, .5 → 0.5, 0x1F → 31). Null when JSON can't hold it
 * (NaN, Infinity, .inf) or it isn't a number at all.
 */
export function toJsonNumber(raw: string): string | null {
  if (isJsonNumber(raw)) return raw;
  try {
    const fixed = fixNumber(raw);
    return fixed === "null" ? null : fixed;
  } catch {
    return null; // e.g. BigInt("0xZZ")
  }
}

/** Lenient number forms → JSON: +1 → 1, .5 → 0.5, 5. → 5, 0x1F → 31, 007 → 7; NaN/Infinity → null. */
function fixNumber(raw: string): string | null {
  let s = raw;
  let sign = "";
  if (s[0] === "+" || s[0] === "-") {
    sign = s[0] === "-" ? "-" : "";
    s = s.slice(1);
  }
  if (s === "NaN" || s === "Infinity") return "null";
  if (/^0[xX]/.test(s)) return sign + BigInt(s).toString();
  const [mantissa, exp] = s.split(/[eE]/);
  let mant = mantissa;
  if (mant.startsWith(".")) mant = `0${mant}`;
  if (mant.endsWith(".")) mant = mant.slice(0, -1);
  const [int, frac] = mant.split(".");
  const intPart = int.replace(/^0+(?=\d)/, "");
  const out = `${sign}${intPart}${frac !== undefined ? `.${frac}` : ""}${exp !== undefined ? `e${exp}` : ""}`;
  NUMBER_RE.lastIndex = 0;
  const m = NUMBER_RE.exec(out);
  return m && m[0] === out ? out : null;
}

/** JSON string literal for a value (JSON.stringify escapes lone surrogates too). */
const quote = (s: string) => JSON.stringify(s);

export interface PrintOptions {
  /** Spaces per level, or "\t"; 0 or omitted prints on one line. */
  indent?: number | "\t";
  /** Sort object keys A→Z (stable for equal keys). */
  sortKeys?: boolean;
}

/** Prints a parsed tree. Numbers come out exactly as they went in. Iterative, like the parser. */
export function printJson(node: JsonNode, options: PrintOptions = {}): string {
  const unit = options.indent === "\t" ? "\t" : " ".repeat(Math.max(0, Math.min(10, options.indent ?? 0)));
  const pretty = unit.length > 0;
  const out: string[] = [];
  type Task = { node: JsonNode; depth: number; key?: string; last: boolean } | { close: string; depth: number; last: boolean };
  const tasks: Task[] = [{ node, depth: 0, last: true }];
  const nl = (depth: number) => (pretty ? `\n${unit.repeat(depth)}` : "");
  const sep = pretty ? ": " : ":";

  while (tasks.length > 0) {
    const t = tasks.pop() as Task;
    if ("close" in t) {
      out.push(nl(t.depth), t.close, t.last ? "" : ",");
      continue;
    }
    if (t.depth > 0) out.push(nl(t.depth));
    if (t.key !== undefined) out.push(quote(t.key), sep);
    const v = t.node;
    const comma = t.last ? "" : ",";
    switch (v.type) {
      case "object": {
        if (v.entries.length === 0) {
          out.push("{}", comma);
          break;
        }
        out.push("{");
        tasks.push({ close: "}", depth: t.depth, last: t.last });
        const entries = options.sortKeys ? sortEntries(v.entries) : v.entries;
        for (let k = entries.length - 1; k >= 0; k--) {
          tasks.push({ node: entries[k].value, key: entries[k].key, depth: t.depth + 1, last: k === entries.length - 1 });
        }
        break;
      }
      case "array": {
        if (v.items.length === 0) {
          out.push("[]", comma);
          break;
        }
        out.push("[");
        tasks.push({ close: "]", depth: t.depth, last: t.last });
        for (let k = v.items.length - 1; k >= 0; k--) {
          tasks.push({ node: v.items[k], depth: t.depth + 1, last: k === v.items.length - 1 });
        }
        break;
      }
      case "string":
        out.push(quote(v.value), comma);
        break;
      case "number":
        out.push(v.raw, comma);
        break;
      case "boolean":
        out.push(v.value ? "true" : "false", comma);
        break;
      case "null":
        out.push("null", comma);
        break;
    }
  }
  return out.join("");
}

/** Entries sorted by key A→Z, stable for equal keys (as printJson's sortKeys). */
export function sortEntries(entries: JsonEntry[]): JsonEntry[] {
  return entries
    .map((e, index) => ({ e, index }))
    .sort((a, b) => (a.e.key < b.e.key ? -1 : a.e.key > b.e.key ? 1 : a.index - b.index))
    .map(({ e }) => e);
}

/**
 * Splits a decimal literal into sign, significant digits and exponent so two
 * spellings of the same value compare equal ("1.50" and "15e-1").
 */
function canonicalDecimal(raw: string): string {
  const m = /^(-?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/.exec(raw);
  if (!m) return raw;
  const [, sign, int = "", frac = "", exp = "0"] = m;
  const all = int + frac;
  const stripped = all.replace(/^0+/, "");
  if (stripped === "") return "0";
  // Value = 0.<all> × 10^(int.length + exp); dropping leading zeros moves the exponent.
  const e = BigInt(int.length) + BigInt(exp) - BigInt(all.length - stripped.length);
  return `${sign}0.${stripped.replace(/0+$/, "")}e${e}`;
}

/** True when JavaScript's JSON.parse would change this number (precision lost or out of range). */
export function isLossyNumber(raw: string): boolean {
  const value = Number(raw);
  if (!Number.isFinite(value)) return true;
  return canonicalDecimal(raw) !== canonicalDecimal(String(value).replace("e+", "e"));
}

export interface JsonStats {
  /** Numbers JSON.parse would change, in document order (first 5). */
  lossyNumbers: string[];
  lossyCount: number;
  keys: number;
  /** Deepest nesting level (0 for a scalar). */
  depth: number;
  duplicateKeys: number;
}

/** Walks the tree once (iteratively) for the notices and stats. */
export function analyzeJson(node: JsonNode): JsonStats {
  const stats: JsonStats = { lossyNumbers: [], lossyCount: 0, keys: 0, depth: 0, duplicateKeys: 0 };
  const stack: { node: JsonNode; depth: number }[] = [{ node, depth: 0 }];
  while (stack.length > 0) {
    const { node: v, depth } = stack.pop() as { node: JsonNode; depth: number };
    if (v.type === "object" || v.type === "array") stats.depth = Math.max(stats.depth, depth + 1);
    if (v.type === "number" && isLossyNumber(v.raw)) {
      stats.lossyCount++;
      if (stats.lossyNumbers.length < 5) stats.lossyNumbers.push(v.raw);
    } else if (v.type === "object") {
      stats.keys += v.entries.length;
      const seen = new Set<string>();
      for (const e of v.entries) {
        if (seen.has(e.key)) stats.duplicateKeys++;
        seen.add(e.key);
      }
      for (let k = v.entries.length - 1; k >= 0; k--) stack.push({ node: v.entries[k].value, depth: depth + 1 });
    } else if (v.type === "array") {
      for (let k = v.items.length - 1; k >= 0; k--) stack.push({ node: v.items[k], depth: depth + 1 });
    }
  }
  // Document order: the walk above visits values in order.
  return stats;
}

/** Plain JavaScript value (numbers may lose precision: only for ajv, YAML and CSV). */
export function toPlain(node: JsonNode): unknown {
  switch (node.type) {
    case "object": {
      const o: Record<string, unknown> = {};
      // defineProperty, like JSON.parse: a "__proto__" key stays a plain key.
      for (const e of node.entries) Object.defineProperty(o, e.key, { value: toPlain(e.value), enumerable: true, writable: true, configurable: true });
      return o;
    }
    case "array":
      return node.items.map(toPlain);
    case "string":
      return node.value;
    case "number":
      return Number(node.raw);
    case "boolean":
      return node.value;
    case "null":
      return null;
  }
}
