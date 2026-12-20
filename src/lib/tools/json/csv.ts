/**
 * JSON ↔ CSV without changing a number.
 *
 * toCsv turns a list of objects into rows: nested objects become dotted
 * columns (address.city), lists inside a row are written as JSON text, and
 * numbers are copied exactly as typed. A top-level object that holds a list
 * of objects (as in {"data": [...]}) uses that list.
 *
 * fromCsv reads RFC 4180 CSV (quoted fields, line breaks inside quotes,
 * comma, semicolon or tab separators) with the first row as the header.
 * With `detectTypes`, JSON numbers, true/false and JSON lists/objects become
 * real values, and dotted headers become nested objects again, so a file made
 * by toCsv reads back to the same data.
 */

import type { JsonEntry, JsonNode } from "./lossless.ts";
import { JsonSyntaxError, isJsonNumber, parseJson, printJson } from "./lossless.ts";

export interface CsvResult {
  text: string;
  notes: string[];
}

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

/** Spreadsheets run cells starting with these as formulas. */
const FORMULA_START = /^[=+\-@\t\r]/;

function cell(value: string): string {
  return /[",\r\n]/.test(value) || /^\s|\s$/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** Flattens one row: nested objects → dotted keys; lists and empty objects → JSON text. */
function flatten(node: JsonNode, prefix: string, out: Map<string, JsonNode>, depth: number) {
  if (node.type === "object" && node.entries.length > 0 && depth < 50) {
    for (const e of node.entries) flatten(e.value, prefix ? `${prefix}.${e.key}` : e.key, out, depth + 1);
  } else out.set(prefix, node);
}

function rowsOf(node: JsonNode): { rows: JsonNode[]; note?: string } {
  if (node.type === "array") return { rows: node.items };
  if (node.type === "object") {
    // {"data": [{...}, ...]}: use the first list of objects.
    const list = node.entries.find((e) => e.value.type === "array" && e.value.items.length > 0 && e.value.items.every((i) => i.type === "object"));
    if (list && list.value.type === "array") return { rows: list.value.items, note: `Used the "${list.key}" list (${plural(list.value.items.length, "row")})` };
    return { rows: [node] };
  }
  return { rows: [node] };
}

export function toCsv(node: JsonNode, options: { excelSafe?: boolean } = {}): CsvResult {
  const { rows, note } = rowsOf(node);
  const notes: string[] = note ? [note] : [];
  let guarded = 0;
  const text = (v: JsonNode | undefined): string => {
    if (!v) return "";
    switch (v.type) {
      case "string": {
        if (options.excelSafe && FORMULA_START.test(v.value)) {
          guarded++;
          return `'${v.value}`;
        }
        return v.value;
      }
      case "number":
        return v.raw;
      case "boolean":
        return v.value ? "true" : "false";
      case "null":
        return "";
      default:
        return printJson(v);
    }
  };

  if (rows.length === 0) return { text: "", notes: [...notes, "The list is empty, so there are no rows"] };
  const lines: string[] = [];
  if (rows.every((r) => r.type === "array")) {
    // A list of lists: each inner list is a row, no header.
    for (const r of rows) if (r.type === "array") lines.push(r.items.map((v) => cell(text(v))).join(","));
  } else {
    const columns: string[] = [];
    const seen = new Set<string>();
    const flat = rows.map((r) => {
      const m = new Map<string, JsonNode>();
      if (r.type === "object") flatten(r, "", m, 0);
      else m.set("value", r);
      for (const k of m.keys()) {
        if (!seen.has(k)) {
          seen.add(k);
          columns.push(k);
        }
      }
      return m;
    });
    if (columns.length === 0) columns.push("value");
    lines.push(columns.map((c) => cell(c)).join(","));
    for (const m of flat) lines.push(columns.map((c) => cell(text(m.get(c)))).join(","));
  }
  if (guarded) notes.push(`Put a ' before ${plural(guarded, "cell")} starting with = + - or @, so spreadsheets don't run them as formulas`);
  return { text: `${lines.join("\r\n")}\r\n`, notes };
}

/** Picks the separator used most in the first line (outside quotes). */
export function detectDelimiter(text: string): "," | ";" | "\t" {
  const counts = { ",": 0, ";": 0, "\t": 0 };
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') quoted = !quoted;
    else if (!quoted && (ch === "\n" || ch === "\r")) break;
    else if (!quoted && ch in counts) counts[ch as keyof typeof counts]++;
  }
  if (counts["\t"] > counts[","] && counts["\t"] >= counts[";"]) return "\t";
  if (counts[";"] > counts[","]) return ";";
  return ",";
}

/** RFC 4180 rows. Throws JsonSyntaxError for a quote that never closes. */
export function parseCsvRows(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  let fieldStarted = false;
  const endRow = () => {
    // Skip lines with nothing on them.
    if (row.length > 0 || field !== "" || fieldStarted) {
      row.push(field);
      rows.push(row);
    }
    row = [];
    field = "";
    fieldStarted = false;
  };
  while (i < text.length) {
    const ch = text[i];
    if (ch === '"' && field === "" && !fieldStarted) {
      const open = i;
      i++;
      fieldStarted = true;
      for (;;) {
        const next = text.indexOf('"', i);
        if (next < 0) throw new JsonSyntaxError("This quoted field is never closed (a \" is missing).", text, open);
        field += text.slice(i, next);
        if (text[next + 1] === '"') {
          field += '"';
          i = next + 2;
        } else {
          i = next + 1;
          break;
        }
      }
      continue;
    }
    if (ch === delimiter) {
      row.push(field);
      field = "";
      fieldStarted = false;
      i++;
    } else if (ch === "\n" || ch === "\r") {
      endRow();
      i += ch === "\r" && text[i + 1] === "\n" ? 2 : 1;
    } else {
      field += ch;
      fieldStarted = true;
      i++;
    }
  }
  endRow();
  return rows;
}

export interface CsvReadResult {
  node: JsonNode;
  notes: string[];
}

/** One cell as a JSON value: numbers, true/false and JSON lists/objects when `detectTypes`. */
function value(raw: string, detectTypes: boolean): JsonNode {
  if (!detectTypes) return { type: "string", value: raw };
  if (raw === "true" || raw === "false") return { type: "boolean", value: raw === "true" };
  if (isJsonNumber(raw)) return { type: "number", raw };
  if ((raw.startsWith("[") && raw.endsWith("]")) || (raw.startsWith("{") && raw.endsWith("}"))) {
    try {
      return parseJson(raw).node;
    } catch {
      // Not JSON after all: keep the text.
    }
  }
  return { type: "string", value: raw };
}

/** Sets a dotted path in nested entries; false when it would clash with an existing value. */
function setPath(entries: JsonEntry[], parts: string[], v: JsonNode): boolean {
  let level = entries;
  for (let p = 0; p < parts.length - 1; p++) {
    let e = level.find((x) => x.key === parts[p]);
    if (!e) {
      e = { key: parts[p], value: { type: "object", entries: [] } };
      level.push(e);
    }
    if (e.value.type !== "object") return false;
    level = e.value.entries;
  }
  if (level.some((x) => x.key === parts[parts.length - 1])) return false;
  level.push({ key: parts[parts.length - 1], value: v });
  return true;
}

export function fromCsv(text: string, options: { detectTypes?: boolean } = {}): CsvReadResult {
  const detectTypes = options.detectTypes !== false;
  const delimiter = detectDelimiter(text);
  const rows = parseCsvRows(text, delimiter);
  if (rows.length === 0) throw new JsonSyntaxError("There's no CSV here to convert.", text, 0);
  const notes: string[] = [];
  if (delimiter !== ",") notes.push(`Read ${delimiter === ";" ? "semicolons" : "tabs"} as the separator`);

  // Header names: blanks get column_N, repeats get _2, _3.
  const used = new Map<string, number>();
  const header = rows[0].map((h, i) => {
    let name = h.trim() || `column_${i + 1}`;
    const n = used.get(name) ?? 0;
    used.set(name, n + 1);
    if (n > 0) name = `${name}_${n + 1}`;
    return name;
  });
  // Dotted headers nest only when no column is both a value and a parent (a and a.b).
  const nest =
    detectTypes &&
    header.some((h) => h.includes(".")) &&
    header.every((h) => !h.startsWith(".") && !h.endsWith(".") && !h.includes("..")) &&
    !header.some((h) => header.some((o) => o !== h && o.startsWith(`${h}.`)));

  let ragged = 0;
  const items: JsonNode[] = rows.slice(1).map((r) => {
    if (r.length !== header.length) ragged++;
    const entries: JsonEntry[] = [];
    const width = Math.max(header.length, r.length);
    for (let c = 0; c < width; c++) {
      const key = header[c] ?? `column_${c + 1}`;
      const v = value(r[c] ?? "", detectTypes);
      if (!(nest && key.includes(".") && setPath(entries, key.split("."), v))) entries.push({ key, value: v });
    }
    return { type: "object", entries };
  });
  if (nest) notes.push("Turned dotted column names (like address.city) into nested objects");
  if (ragged) notes.push(`${plural(ragged, "row")} had a different number of cells from the header`);
  if (items.length === 0) notes.push("Only a header row: the result is an empty list");
  return { node: { type: "array", items }, notes };
}
