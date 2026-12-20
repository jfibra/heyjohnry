/**
 * JSONPath for the tree view and schema errors, and the tree search.
 *
 * Paths follow RFC 9535: $.name for plain names, $['first name'] otherwise,
 * $.list[0] for list items.
 */

import type { JsonEntry, JsonNode } from "./lossless.ts";

const SHORTHAND = /^[A-Za-z_][A-Za-z0-9_]*$/;

const ESCAPES: Record<string, string> = { "\\": "\\\\", "'": "\\'", "\b": "\\b", "\f": "\\f", "\n": "\\n", "\r": "\\r", "\t": "\\t" };

export function memberPath(parent: string, key: string): string {
  if (SHORTHAND.test(key)) return `${parent}.${key}`;
  const escaped = key.replace(/[\\'\u0000-\u001f]/g, (c) => ESCAPES[c] ?? `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);
  return `${parent}['${escaped}']`;
}

export const indexPath = (parent: string, index: number) => `${parent}[${index}]`;

/**
 * A JSON Pointer from a schema validator ("#/tags/1", URI-encoded segments)
 * as a JSONPath, using the data to tell list indexes from keys.
 */
export function pointerToPath(pointer: string, data: unknown): string {
  const body = pointer.replace(/^#/, "");
  if (body === "") return "$";
  let path = "$";
  let at: unknown = data;
  for (const seg of body.slice(1).split("/")) {
    let key: string;
    try {
      key = decodeURI(seg.replace(/%23/g, "#"));
    } catch {
      key = seg;
    }
    key = key.replace(/~1/g, "/").replace(/~0/g, "~");
    if (Array.isArray(at) && /^\d+$/.test(key)) {
      path = indexPath(path, Number(key));
      at = at[Number(key)];
    } else {
      path = memberPath(path, key);
      at = at !== null && typeof at === "object" ? (at as Record<string, unknown>)[key] : undefined;
    }
  }
  return path;
}

/*
 * The tree view. The data stays where it was parsed (the Web Worker), and the
 * page asks for one container's children at a time, so a 10 MB file never has
 * to be copied to the page. A container is addressed by its "at" key: the
 * child positions from the root, as shown (sorted or not), joined with "/"
 * ("" is the root). Positions, not names, because JSON can repeat a key.
 */

export type NodeKind = JsonNode["type"];

/** One row of the tree, as the page draws it. */
export interface TreeChild {
  /** Key, or the index for list items; null for the root. */
  label: string | null;
  isIndex: boolean;
  kind: NodeKind;
  /** The value as shown (strings quoted and shortened), or "{3 keys}". */
  text: string;
  /** Children of an object or list. */
  size: number;
}

const VALUE_MAX = 140;

/** Text a value is searched as. */
export function scalarText(node: JsonNode): string {
  switch (node.type) {
    case "string":
      return node.value;
    case "number":
      return node.raw;
    case "boolean":
      return node.value ? "true" : "false";
    case "null":
      return "null";
    default:
      return "";
  }
}

export function describeNode(node: JsonNode, label: string | null, isIndex: boolean): TreeChild {
  let text: string;
  let size = 0;
  if (node.type === "object") {
    size = node.entries.length;
    text = `{${size.toLocaleString("en-US")} ${size === 1 ? "key" : "keys"}}`;
  } else if (node.type === "array") {
    size = node.items.length;
    text = `[${size.toLocaleString("en-US")} ${size === 1 ? "item" : "items"}]`;
  } else if (node.type === "string") {
    const q = JSON.stringify(node.value);
    text = q.length > VALUE_MAX ? `${q.slice(0, VALUE_MAX)}…"` : q;
  } else text = scalarText(node);
  return { label, isIndex, kind: node.type, text, size };
}

type Sort = (e: JsonEntry[]) => JsonEntry[];
const asIs: Sort = (e) => e;

/** The node at an "at" key, or null when it doesn't exist. */
export function nodeAt(root: JsonNode, at: string, sort: Sort = asIs): JsonNode | null {
  let node: JsonNode = root;
  if (at === "") return node;
  for (const part of at.split("/")) {
    const i = Number(part);
    if (node.type === "object") {
      const e = sort(node.entries)[i];
      if (!e) return null;
      node = e.value;
    } else if (node.type === "array") {
      const v = node.items[i];
      if (!v) return null;
      node = v;
    } else return null;
  }
  return node;
}

/** Rows for children start…start+count of the container at `at`. */
export function childrenAt(root: JsonNode, at: string, start: number, count: number, sort: Sort = asIs): { total: number; items: TreeChild[] } | null {
  const node = nodeAt(root, at, sort);
  if (!node) return null;
  if (node.type === "object") {
    const entries = sort(node.entries);
    return { total: entries.length, items: entries.slice(start, start + count).map((e) => describeNode(e.value, e.key, false)) };
  }
  if (node.type === "array") {
    return { total: node.items.length, items: node.items.slice(start, start + count).map((v, i) => describeNode(v, String(start + i), true)) };
  }
  return { total: 0, items: [] };
}

export interface TreeMatch {
  /** JSONPath, to show and copy. */
  path: string;
  /** Where it is in the tree ("at" key). */
  at: string;
}

export interface TreeSearch {
  /** Matches in document order (at most `limit`). */
  matches: TreeMatch[];
  /** All matches, including those past `limit`. */
  total: number;
  /** Containers to open so the listed matches show: "at" key → child positions to reveal. */
  open: [string, number[]][];
}

/**
 * Finds keys and values containing `query` (any case). Iterative, so a
 * deeply nested 10 MB file can't overflow the stack.
 */
export function searchTree(root: JsonNode, query: string, options: { limit?: number; sort?: Sort } = {}): TreeSearch {
  const q = query.trim().toLowerCase();
  const limit = options.limit ?? 1000;
  const sort = options.sort ?? asIs;
  const result: TreeSearch = { matches: [], total: 0, open: [] };
  if (!q) return result;
  const open = new Map<string, Set<number>>();

  // Each item links to its parent, so paths are only built for matches.
  type Item = { node: JsonNode; key: string | null; index: number; parent: Item | null };
  const stack: Item[] = [{ node: root, key: null, index: 0, parent: null }];

  const describe = (item: Item): TreeMatch => {
    const chain: Item[] = [];
    for (let it: Item | null = item; it?.parent; it = it.parent) chain.push(it);
    chain.reverse();
    let path = "$";
    const at: number[] = [];
    for (const it of chain) {
      path = it.key === null ? indexPath(path, it.index) : memberPath(path, it.key);
      at.push(it.index);
    }
    return { path, at: at.join("/") };
  };

  while (stack.length > 0) {
    const item = stack.pop() as Item;
    const { node } = item;
    const hit = (item.key !== null && item.key.toLowerCase().includes(q)) || (node.type !== "object" && node.type !== "array" && scalarText(node).toLowerCase().includes(q));
    if (hit) {
      result.total++;
      if (result.matches.length < limit) {
        const match = describe(item);
        result.matches.push(match);
        // Open every ancestor, revealing the next step down.
        const parts = match.at === "" ? [] : match.at.split("/").map(Number);
        for (let d = 0; d < parts.length; d++) {
          const key = parts.slice(0, d).join("/");
          let set = open.get(key);
          if (!set) open.set(key, (set = new Set()));
          set.add(parts[d]);
        }
      }
    }
    if (node.type === "object") {
      const entries = sort(node.entries);
      for (let k = entries.length - 1; k >= 0; k--) stack.push({ node: entries[k].value, key: entries[k].key, index: k, parent: item });
    } else if (node.type === "array") {
      for (let k = node.items.length - 1; k >= 0; k--) stack.push({ node: node.items[k], key: null, index: k, parent: item });
    }
  }
  result.open = [...open].map(([at, set]) => [at, [...set]]);
  return result;
}
