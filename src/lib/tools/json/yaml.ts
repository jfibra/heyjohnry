/**
 * JSON ↔ YAML without changing a number.
 *
 * toYaml prints a parsed JSON tree as block-style YAML. Numbers are written
 * exactly as typed, and any string a YAML reader could take for something
 * else (true, no, 1.0, 2024-01-01, "", text with ": ") is double-quoted, so
 * reading the YAML back gives the same data.
 *
 * fromYaml reads YAML 1.2 with the `yaml` package and builds the same tree.
 * Integers come back as BigInt and other numbers from their source text, so
 * 12345678901234567890 and 1.50 survive. Anchors and aliases are expanded,
 * merge keys (<<) are applied, and several documents become one array.
 */

import type { JsonEntry, JsonNode } from "./lossless.ts";
import { JsonSyntaxError, toJsonNumber } from "./lossless.ts";

/** Deeper than this is refused rather than risking the call stack. */
export const MAX_DEPTH = 1000;
/** Stops "billion laughs" alias bombs: values built by expanding aliases. */
const MAX_ALIAS_NODES = 500_000;

/** Strings safe to write without quotes: plain words, never a YAML keyword. */
const PLAIN = /^[A-Za-z_][A-Za-z0-9_ ./-]*$/;
const RESERVED = /^(?:true|false|null|yes|no|on|off|y|n)$/i;

function yamlString(s: string): string {
  return PLAIN.test(s) && !s.endsWith(" ") && !RESERVED.test(s) ? s : JSON.stringify(s);
}

function inline(node: JsonNode): string | null {
  switch (node.type) {
    case "string":
      return yamlString(node.value);
    case "number":
      return node.raw;
    case "boolean":
      return node.value ? "true" : "false";
    case "null":
      return "null";
    case "object":
      return node.entries.length === 0 ? "{}" : null;
    case "array":
      return node.items.length === 0 ? "[]" : null;
  }
}

/** Block-style YAML, two spaces per level, ending with a newline. */
export function toYaml(node: JsonNode, options: { sortEntries?: (e: JsonEntry[]) => JsonEntry[] } = {}): string {
  const lines: string[] = [];
  const sort = options.sortEntries ?? ((e: JsonEntry[]) => e);

  const emit = (v: JsonNode, depth: number, prefix: string) => {
    if (depth > MAX_DEPTH) throw new Error(`Nested more than ${MAX_DEPTH} levels deep, too deep to write as YAML.`);
    const pad = "  ".repeat(depth);
    // `prefix` replaces the indentation of the first line ("- " for list items).
    let first = true;
    const push = (line: string) => {
      lines.push(first ? prefix + line : pad + line);
      first = false;
    };
    if (v.type === "object") {
      for (const e of sort(v.entries)) {
        const key = yamlString(e.key);
        const simple = inline(e.value);
        if (simple !== null) push(`${key}: ${simple}`);
        else {
          push(`${key}:`);
          emit(e.value, depth + 1, "  ".repeat(depth + 1));
        }
      }
    } else if (v.type === "array") {
      for (const item of v.items) {
        const simple = inline(item);
        if (simple !== null) push(`- ${simple}`);
        else {
          // The item's first line sits after "- "; the rest line up under it.
          const at = lines.length;
          emit(item, depth + 1, "");
          lines[at] = (first ? prefix : pad) + "- " + lines[at];
          first = false;
        }
      }
    }
  };

  const top = inline(node);
  if (top !== null) return `${top}\n`;
  emit(node, 0, "");
  return `${lines.join("\n")}\n`;
}

export interface YamlResult {
  node: JsonNode;
  /** What changed on the way to JSON, e.g. "Expanded 2 aliases". */
  notes: string[];
}

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

/** Parses YAML into the lossless JSON tree. Throws JsonSyntaxError with line and column. */
export async function fromYaml(text: string): Promise<YamlResult> {
  const YAML = await import("yaml");
  const docs = YAML.parseAllDocuments(text, { intAsBigInt: true, prettyErrors: false, uniqueKeys: false });
  const list = Array.isArray(docs) ? docs : [];
  for (const doc of list) {
    const err = doc.errors[0];
    if (err) throw new JsonSyntaxError(`${err.message.replace(/\.$/, "")}.`, text, err.pos[0]);
  }
  if (list.length === 0) throw new JsonSyntaxError("There's no YAML here to convert.", text, 0);

  const counts = { aliases: 0, merges: 0, notJson: 0, keys: 0 };
  let aliasNodes = 0;

  type YNode = unknown;
  const convert = (doc: (typeof list)[number], y: YNode, depth: number, offset: number, viaAlias = false): JsonNode => {
    if (depth > MAX_DEPTH) throw new JsonSyntaxError(`Nested more than ${MAX_DEPTH} levels deep (or an alias refers to itself).`, text, offset);
    if (viaAlias && ++aliasNodes > MAX_ALIAS_NODES) throw new JsonSyntaxError("Too many aliases: expanding them would build more than 500,000 values.", text, offset);
    const at = (n: unknown) => ((n as { range?: [number, number, number] }).range?.[0] ?? offset);
    if (y === null || y === undefined) return { type: "null" };
    if (YAML.isAlias(y)) {
      counts.aliases++;
      const target = y.resolve(doc);
      if (!target) throw new JsonSyntaxError(`The alias *${y.source} has no matching anchor.`, text, at(y));
      return convert(doc, target, depth + 1, at(y), true);
    }
    if (YAML.isScalar(y)) {
      const v = y.value;
      if (v === null || v === undefined) return { type: "null" };
      if (typeof v === "string") return { type: "string", value: v };
      if (typeof v === "boolean") return { type: "boolean", value: v };
      if (typeof v === "bigint") return { type: "number", raw: v.toString() };
      if (typeof v === "number") {
        if (!Number.isFinite(v)) {
          counts.notJson++;
          return { type: "null" };
        }
        const raw = (y.source !== undefined ? toJsonNumber(y.source) : null) ?? String(v);
        return { type: "number", raw };
      }
      return { type: "string", value: y.source ?? String(v) };
    }
    if (YAML.isSeq(y)) return { type: "array", items: y.items.map((item) => convert(doc, item, depth + 1, at(y), viaAlias)) };
    if (YAML.isMap(y)) {
      const explicit: JsonEntry[] = [];
      const merged: JsonEntry[][] = [];
      for (const pair of y.items) {
        const k = pair.key;
        if (YAML.isScalar(k) && k.value === "<<" && k.type === "PLAIN") {
          counts.merges++;
          const sources = YAML.isSeq(pair.value) ? pair.value.items : [pair.value];
          for (const src of sources) {
            const value = convert(doc, src, depth + 1, at(y), viaAlias);
            if (value.type !== "object") throw new JsonSyntaxError("A merge key (<<) has to point at a map.", text, at(pair.value ?? y));
            merged.push(value.entries);
          }
          continue;
        }
        let key: string;
        if (k === null || k === undefined) key = "";
        else if (YAML.isScalar(k)) {
          if (typeof k.value === "string") key = k.value;
          else {
            counts.keys++;
            key = k.value === null ? "null" : (k.source ?? String(k.value));
          }
        } else throw new JsonSyntaxError("This map uses a list or a map as a key, which JSON can't hold.", text, at(k));
        explicit.push({ key, value: convert(doc, pair.value, depth + 1, at(y), viaAlias) });
      }
      if (merged.length === 0) return { type: "object", entries: explicit };
      // Keys written in the map win; among merged maps, the first one listed wins.
      const seen = new Set(explicit.map((e) => e.key));
      const entries: JsonEntry[] = [];
      for (const source of merged) {
        for (const e of source) {
          if (seen.has(e.key)) continue;
          seen.add(e.key);
          entries.push(e);
        }
      }
      return { type: "object", entries: [...entries, ...explicit] };
    }
    if (YAML.isPair(y)) throw new JsonSyntaxError("Unexpected key-value pair.", text, offset);
    return { type: "string", value: String(y) };
  };

  const roots = list.map((doc) => convert(doc, doc.contents, 0, 0));
  const notes: string[] = [];
  if (counts.aliases) notes.push(`Expanded ${plural(counts.aliases, "alias", "aliases")}`);
  if (counts.merges) notes.push(`Applied ${plural(counts.merges, "merge key")} (<<)`);
  if (counts.keys) notes.push(`Turned ${plural(counts.keys, "non-text key")} into text`);
  if (counts.notJson) notes.push(`${plural(counts.notJson, "value")} JSON can't hold (.inf, .nan) became null`);
  if (roots.length > 1) notes.push(`${roots.length} YAML documents became one JSON array`);
  return { node: roots.length === 1 ? roots[0] : { type: "array", items: roots }, notes };
}
