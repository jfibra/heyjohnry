/**
 * The JSON formatter's work, run in a Web Worker (json.worker.ts) so a 10 MB
 * file doesn't freeze the page, or on the page itself when workers aren't
 * available (client.ts). The last parse is kept, so switching between the
 * JSON, Tree, YAML and CSV views doesn't parse the input again.
 */

import type { JsonEntry, JsonNode, JsonStats } from "./lossless.ts";
import { JsonSyntaxError, analyzeJson, parseJson, printJson, sortEntries, toPlain } from "./lossless.ts";
import { fromYaml, toYaml } from "./yaml.ts";
import { fromCsv, toCsv } from "./csv.ts";
import { childrenAt, describeNode, pointerToPath, searchTree, type TreeChild, type TreeSearch } from "./path.ts";
import { MAX_BYTES } from "./limits.ts";

export type InputFormat = "json" | "yaml" | "csv";
export type View = "json" | "tree" | "yaml" | "csv" | "schema";

export interface RunRequest {
  kind: "run";
  id: number;
  text: string;
  input: InputFormat;
  /** Auto-fix: accept comments, trailing commas, single quotes (JSON input only). */
  lenient: boolean;
  /** CSV input: read numbers, true/false and JSON lists as values. */
  detectTypes: boolean;
  view: View;
  indent: number;
  sortKeys: boolean;
  /** CSV output: put ' before cells that start like a formula. */
  excelSafe: boolean;
}

export interface SchemaRequest {
  kind: "schema";
  id: number;
  schema: string;
}

/** Tree view: rows for some children of one container (see path.ts). */
export interface ChildrenRequest {
  kind: "children";
  id: number;
  /** Which parse the page is showing; stale requests get an error. */
  version: number;
  at: string;
  start: number;
  count: number;
  sortKeys: boolean;
}

export interface SearchRequest {
  kind: "search";
  id: number;
  version: number;
  query: string;
  sortKeys: boolean;
}

export type JobRequest = RunRequest | SchemaRequest | ChildrenRequest | SearchRequest;

/** A JsonSyntaxError as plain data (class instances don't survive postMessage). */
export interface Problem {
  message: string;
  line: number;
  column: number;
  offset: number;
  hint?: string;
}

export interface RunStats extends JsonStats {
  bytes: number;
  lines: number;
}

export type RunResponse =
  | {
      kind: "run";
      id: number;
      ok: true;
      /** The view's text; the formatted JSON for the Tree and Schema views. */
      text: string;
      /** Tree view only: the root row, and the parse to ask for children of. */
      root?: TreeChild;
      version?: number;
      stats: RunStats;
      /** Repairs made by Auto-fix. */
      fixes: string[];
      /** What reading YAML/CSV or writing CSV changed. */
      notes: string[];
    }
  | { kind: "run"; id: number; ok: false; error: Problem };

export interface SchemaError {
  /** JSONPath of the value that failed. */
  path: string;
  message: string;
  keyword: string;
}

export type SchemaResponse =
  | { kind: "schema"; id: number; ok: true; valid: boolean; draft: string; errors: SchemaError[]; total: number; rounded: number }
  | { kind: "schema"; id: number; ok: false; error: Problem; where: "schema" | "data" };

export type ChildrenResponse =
  | { kind: "children"; id: number; ok: true; at: string; start: number; total: number; items: TreeChild[] }
  | { kind: "children"; id: number; ok: false };

export type SearchResponse = ({ kind: "search"; id: number; ok: true } & TreeSearch) | { kind: "search"; id: number; ok: false };

export type JobResponse = RunResponse | SchemaResponse | ChildrenResponse | SearchResponse;

interface Parsed {
  version: number;
  text: string;
  input: InputFormat;
  lenient: boolean;
  detectTypes: boolean;
  node: JsonNode;
  fixes: string[];
  notes: string[];
  stats: JsonStats;
  plain?: unknown;
}

export interface JobState {
  last: Parsed | null;
  versions: number;
}

export const createState = (): JobState => ({ last: null, versions: 0 });

/** Sorted entries, kept so paging through a big object doesn't sort it again. */
const sortedCache = new WeakMap<JsonEntry[], JsonEntry[]>();
const sorted = (entries: JsonEntry[]) => {
  let s = sortedCache.get(entries);
  if (!s) {
    s = sortEntries(entries);
    sortedCache.set(entries, s);
  }
  return s;
};

const problem = (err: JsonSyntaxError): Problem => ({ message: err.message, line: err.line, column: err.column, offset: err.offset, hint: err.hint });

async function parse(req: RunRequest, state: JobState): Promise<Parsed> {
  const last = state.last;
  if (last && last.text === req.text && last.input === req.input && last.lenient === req.lenient && last.detectTypes === req.detectTypes) return last;
  let node: JsonNode;
  let fixes: string[] = [];
  let notes: string[] = [];
  if (req.input === "yaml") ({ node, notes } = await fromYaml(req.text));
  else if (req.input === "csv") ({ node, notes } = fromCsv(req.text, { detectTypes: req.detectTypes }));
  else ({ node, fixes } = parseJson(req.text, { lenient: req.lenient }));
  const parsed: Parsed = { version: ++state.versions, text: req.text, input: req.input, lenient: req.lenient, detectTypes: req.detectTypes, node, fixes, notes, stats: analyzeJson(node) };
  state.last = parsed;
  return parsed;
}

function countLines(text: string): number {
  let n = 1;
  for (let i = text.indexOf("\n"); i >= 0; i = text.indexOf("\n", i + 1)) n++;
  return text.endsWith("\n") ? n - 1 : n;
}

async function run(req: RunRequest, state: JobState): Promise<RunResponse> {
  if (req.text.length > MAX_BYTES) {
    return { kind: "run", id: req.id, ok: false, error: { message: "This is over 10 MB, the most the formatter takes.", line: 1, column: 1, offset: 0 } };
  }
  try {
    const parsed = await parse(req, state);
    const notes = [...parsed.notes];
    let text: string;
    if (req.view === "yaml") text = toYaml(parsed.node, { sortEntries: req.sortKeys ? sortEntries : undefined });
    else if (req.view === "csv") {
      const csv = toCsv(req.sortKeys ? sortDeep(parsed.node) : parsed.node, { excelSafe: req.excelSafe });
      text = csv.text;
      notes.push(...csv.notes);
    } else text = printJson(parsed.node, { indent: req.indent, sortKeys: req.sortKeys });
    return {
      kind: "run",
      id: req.id,
      ok: true,
      text,
      root: req.view === "tree" ? describeNode(parsed.node, null, false) : undefined,
      version: req.view === "tree" ? parsed.version : undefined,
      stats: { ...parsed.stats, bytes: new TextEncoder().encode(text).length, lines: countLines(text) },
      fixes: parsed.fixes,
      notes,
    };
  } catch (err) {
    if (err instanceof JsonSyntaxError) return { kind: "run", id: req.id, ok: false, error: problem(err) };
    const message = err instanceof RangeError ? "Nested too deeply to convert." : err instanceof Error ? err.message : String(err);
    return { kind: "run", id: req.id, ok: false, error: { message, line: 1, column: 1, offset: 0 } };
  }
}

/** A copy with every object's keys sorted (for CSV columns). */
function sortDeep(node: JsonNode): JsonNode {
  if (node.type === "object") return { type: "object", entries: sortEntries(node.entries).map((e) => ({ key: e.key, value: sortDeep(e.value) })) };
  if (node.type === "array") return { type: "array", items: node.items.map(sortDeep) };
  return node;
}

/** Errors that only say "a child failed" when the child's own error is listed. */
const WRAPPERS = new Set([
  "properties",
  "patternProperties",
  "items",
  "prefixItems",
  "additionalItems",
  "unevaluatedItems",
  "$ref",
  "$dynamicRef",
  "$recursiveRef",
  "allOf",
  "anyOf",
  "oneOf",
  "if",
  "then",
  "else",
  "dependentSchemas",
  "propertyNames",
]);

export function draftOf(schema: unknown): { draft: "4" | "7" | "2019-09" | "2020-12"; label: string } {
  const id = schema && typeof schema === "object" && typeof (schema as { $schema?: unknown }).$schema === "string" ? (schema as { $schema: string }).$schema : "";
  if (/draft-04/.test(id)) return { draft: "4", label: "Draft 4" };
  if (/draft-0[67]/.test(id)) return { draft: "7", label: id.includes("06") ? "Draft 6 (checked as Draft 7)" : "Draft 7" };
  if (/2019-09/.test(id)) return { draft: "2019-09", label: "Draft 2019-09" };
  return { draft: "2020-12", label: id ? "Draft 2020-12" : "Draft 2020-12 (no $schema given)" };
}

const SCHEMA_ERROR_LIMIT = 100;

async function schema(req: SchemaRequest, state: JobState): Promise<SchemaResponse> {
  const last = state.last;
  if (!last) return { kind: "schema", id: req.id, ok: false, where: "data", error: { message: "Format your data first, then check it against a schema.", line: 1, column: 1, offset: 0 } };
  let schemaValue: unknown;
  try {
    schemaValue = toPlain(parseJson(req.schema).node);
  } catch (err) {
    if (err instanceof JsonSyntaxError) return { kind: "schema", id: req.id, ok: false, where: "schema", error: problem(err) };
    throw err;
  }
  if (typeof schemaValue !== "boolean" && (schemaValue === null || typeof schemaValue !== "object" || Array.isArray(schemaValue))) {
    return { kind: "schema", id: req.id, ok: false, where: "schema", error: { message: "A JSON Schema is an object (or true/false).", line: 1, column: 1, offset: 0 } };
  }
  const { draft, label } = draftOf(schemaValue);
  try {
    const { Validator } = await import("@cfworker/json-schema");
    last.plain ??= toPlain(last.node);
    const result = new Validator(schemaValue as object, draft, false).validate(last.plain);
    const raw = result.errors;
    const deeper = (e: (typeof raw)[number], o: (typeof raw)[number]) =>
      o !== e && (o.keywordLocation.startsWith(`${e.keywordLocation}/`) || o.instanceLocation.startsWith(`${e.instanceLocation}/`));
    const kept = raw.filter((e) => {
      if (e.keyword === "false" && raw.length > 1) return false;
      return !(WRAPPERS.has(e.keyword) && raw.some((o) => deeper(e, o)));
    });
    // The same message for the same value can come from several branches.
    const seen = new Set<string>();
    const errors: SchemaError[] = [];
    for (const e of kept) {
      const path = pointerToPath(e.instanceLocation, last.plain);
      const sig = `${path}\u0000${e.error}`;
      if (seen.has(sig)) continue;
      seen.add(sig);
      errors.push({ path, message: e.error, keyword: e.keyword });
    }
    return { kind: "schema", id: req.id, ok: true, valid: result.valid, draft: label, errors: errors.slice(0, SCHEMA_ERROR_LIMIT), total: errors.length, rounded: last.stats.lossyCount };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      kind: "schema",
      id: req.id,
      ok: false,
      where: "schema",
      error: { message: /\$ref|resolve/i.test(message) ? `This schema points to another file ($ref), which isn't loaded here. Put that part under $defs instead. (${message})` : message, line: 1, column: 1, offset: 0 },
    };
  }
}

function children(req: ChildrenRequest, state: JobState): ChildrenResponse {
  const last = state.last;
  if (!last || last.version !== req.version) return { kind: "children", id: req.id, ok: false };
  const rows = childrenAt(last.node, req.at, req.start, Math.min(req.count, 1000), req.sortKeys ? sorted : undefined);
  return rows ? { kind: "children", id: req.id, ok: true, at: req.at, start: req.start, ...rows } : { kind: "children", id: req.id, ok: false };
}

function search(req: SearchRequest, state: JobState): SearchResponse {
  const last = state.last;
  if (!last || last.version !== req.version) return { kind: "search", id: req.id, ok: false };
  return { kind: "search", id: req.id, ok: true, ...searchTree(last.node, req.query, { sort: req.sortKeys ? sorted : undefined }) };
}

export async function handleJob(req: JobRequest, state: JobState): Promise<JobResponse> {
  switch (req.kind) {
    case "schema":
      return schema(req, state);
    case "children":
      return children(req, state);
    case "search":
      return search(req, state);
    default:
      return run(req, state);
  }
}
