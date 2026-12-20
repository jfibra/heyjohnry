"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, ChevronUp, ChevronDown, Copy, Check, Search } from "lucide-react";
import { runJob } from "@/lib/tools/json/client";
import { indexPath, memberPath, type TreeChild, type TreeMatch } from "@/lib/tools/json/path";

/**
 * The Tree view. The parsed data stays in the Web Worker; this asks for the
 * rows it is about to draw, at most 100 at a time. A container with more
 * than 100 children shows them in groups ([0 … 99], [100 … 199], and
 * [0 … 9,999] above 10,000), so no list ever draws more than 100 rows and
 * a 10 MB file opens instantly. Rows are addressed by their "at" key (child
 * positions from the root, see path.ts).
 */

const CHUNK = 100;

const KIND_CLASS: Record<TreeChild["kind"], string> = {
  string: "text-emerald-300",
  number: "text-sky-300",
  boolean: "text-amber-300",
  null: "text-[#a1a6a9] italic",
  object: "text-[#a1a6a9]",
  array: "text-[#a1a6a9]",
};

const childAt = (at: string, i: number) => (at === "" ? String(i) : `${at}/${i}`);
const childPath = (path: string, c: TreeChild, i: number) => (c.isIndex ? indexPath(path, i) : memberPath(path, c.label ?? ""));
/** Group size for `count` children: 100, 10,000, … so there are at most 100 groups. */
function groupSize(count: number): number {
  let g = CHUNK;
  while (count / g > CHUNK) g *= CHUNK;
  return g;
}
const fmt = (n: number) => n.toLocaleString("en-US");

interface TreeState {
  version: number;
  sortKeys: boolean;
  rows: Map<string, TreeChild[]>;
  load: (at: string, start: number, count: number) => void;
  open: Set<string>;
  toggle: (key: string, isOpen: boolean) => void;
  /** Child positions a search revealed, per container. */
  reveal: Map<string, Set<number>>;
  selected: string;
  select: (at: string, path: string) => void;
  matches: Set<string>;
}

const Ctx = createContext<TreeState | null>(null);
const useTree = () => useContext(Ctx) as TreeState;

function Toggle({ isOpen, label, onClick }: { isOpen: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={isOpen}
      aria-label={`${isOpen ? "Collapse" : "Expand"} ${label}`}
      className="w-5 h-5 shrink-0 flex items-center justify-center rounded text-[#a1a6a9] hover:text-white hover:bg-white/10 cursor-pointer"
    >
      <ChevronRight className={`w-3.5 h-3.5 transition-transform ${isOpen ? "rotate-90" : ""}`} aria-hidden="true" />
    </button>
  );
}

function Row({ info, at, path, depth }: { info: TreeChild; at: string; path: string; depth: number }) {
  const t = useTree();
  const container = info.kind === "object" || info.kind === "array";
  const isOpen = container && t.open.has(at);
  const name = info.label === null ? "root" : info.isIndex ? `item ${info.label}` : info.label;
  return (
    <li>
      <div className="flex items-center gap-1 min-w-max" style={{ paddingLeft: depth * 14 }}>
        {container ? <Toggle isOpen={isOpen} label={name} onClick={() => t.toggle(at, isOpen)} /> : <span className="w-5 shrink-0" aria-hidden="true" />}
        <button
          type="button"
          data-at={at}
          onClick={() => t.select(at, path)}
          aria-current={t.selected === at ? "true" : undefined}
          className={`text-left px-1.5 py-0.5 rounded font-mono text-xs leading-relaxed whitespace-pre cursor-pointer hover:bg-white/10 ${
            t.selected === at ? "bg-[#e40a2d]/25 ring-1 ring-[#e40a2d]/70" : t.matches.has(at) ? "bg-amber-500/20" : ""
          }`}
        >
          {info.label !== null && (
            <>
              <span className={info.isIndex ? "text-[#a1a6a9]" : "text-rose-200"}>{info.isIndex ? info.label : JSON.stringify(info.label)}</span>
              <span className="text-[#a1a6a9]">: </span>
            </>
          )}
          <span className={KIND_CLASS[info.kind]}>{info.text}</span>
        </button>
      </div>
      {isOpen && info.size > 0 && <Children at={at} path={path} start={0} end={info.size} depth={depth + 1} />}
    </li>
  );
}

/** Children start…end-1 of the container at `at`: rows, or groups of rows. */
function Children({ at, path, start, end, depth }: { at: string; path: string; start: number; end: number; depth: number }) {
  const count = end - start;
  if (count <= CHUNK) return <Range at={at} path={path} start={start} end={end} depth={depth} />;
  const g = groupSize(count);
  const groups: [number, number][] = [];
  for (let s = start; s < end; s += g) groups.push([s, Math.min(s + g, end)]);
  return (
    <ul>
      {groups.map(([s, e]) => (
        <Group key={s} at={at} path={path} start={s} end={e} depth={depth} />
      ))}
    </ul>
  );
}

function Group({ at, path, start, end, depth }: { at: string; path: string; start: number; end: number; depth: number }) {
  const t = useTree();
  const key = `${at}#${start}`;
  const revealed = [...(t.reveal.get(at) ?? [])].some((i) => i >= start && i < end);
  // Open when the user opened it, or a search match is inside (unless closed by hand).
  const isOpen = t.open.has(key) || (revealed && !t.open.has(`!${key}`));
  const label = `[${fmt(start)} … ${fmt(end - 1)}]`;
  return (
    <li>
      <div className="flex items-center gap-1 min-w-max" style={{ paddingLeft: depth * 14 }}>
        <Toggle isOpen={isOpen} label={label} onClick={() => t.toggle(key, isOpen)} />
        <span className="px-1.5 py-0.5 font-mono text-xs text-[#a1a6a9]">{label}</span>
      </div>
      {isOpen && <Children at={at} path={path} start={start} end={end} depth={depth + 1} />}
    </li>
  );
}

/** Up to 100 rows, fetched from the worker when first drawn. */
function Range({ at, path, start, end, depth }: { at: string; path: string; start: number; end: number; depth: number }) {
  const t = useTree();
  const rows = t.rows.get(`${at}@${start}`);
  const { load } = t;
  useEffect(() => {
    if (!rows) load(at, start, end - start);
  }, [rows, load, at, start, end]);
  if (!rows) {
    return (
      <ul>
        <li className="text-[11px] text-[#a1a6a9] py-1" style={{ paddingLeft: depth * 14 + 24 }}>
          Loading…
        </li>
      </ul>
    );
  }
  return (
    <ul>
      {rows.map((c, k) => {
        const i = start + k;
        return <Row key={i} info={c} at={childAt(at, i)} path={childPath(path, c, i)} depth={depth} />;
      })}
    </ul>
  );
}

export default function JsonTree({ root, version, sortKeys }: { root: TreeChild; version: number; sortKeys: boolean }) {
  // The root opens, and so do its children when there are only a few.
  const [open, setOpen] = useState<Set<string>>(() => new Set([""]));
  const [rows, setRows] = useState<Map<string, TreeChild[]>>(() => new Map());
  const [reveal, setReveal] = useState<Map<string, Set<number>>>(() => new Map());
  const [selected, setSelected] = useState<{ at: string; path: string }>({ at: "", path: "$" });
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<{ matches: TreeMatch[]; total: number } | null>(null);
  const [current, setCurrent] = useState(-1);
  const [copied, setCopied] = useState(false);
  const [stale, setStale] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const loading = useRef(new Set<string>());
  const autoOpened = useRef(false);

  const load = useCallback(
    async (at: string, start: number, count: number) => {
      const key = `${at}@${start}`;
      if (loading.current.has(key)) return;
      loading.current.add(key);
      const res = await runJob({ kind: "children", id: 0, version, at, start, count, sortKeys });
      if (res.kind !== "children") return;
      if (!res.ok) {
        setStale(true);
        return;
      }
      setRows((prev) => new Map(prev).set(key, res.items));
      if (at === "" && !autoOpened.current) {
        autoOpened.current = true;
        if (root.size <= 10) {
          setOpen((prev) => {
            const next = new Set(prev);
            res.items.forEach((c, i) => {
              if (c.kind === "object" || c.kind === "array") next.add(String(i));
            });
            return next;
          });
        }
      }
    },
    [version, sortKeys, root.size],
  );

  const toggle = useCallback((key: string, isOpen: boolean) => {
    setOpen((prev) => {
      const next = new Set(prev);
      if (isOpen) {
        next.delete(key);
        if (key.includes("#")) next.add(`!${key}`);
      } else {
        next.add(key);
        next.delete(`!${key}`);
      }
      return next;
    });
  }, []);

  // Search in the worker after a short pause in typing.
  useEffect(() => {
    const q = query.trim();
    let cancelled = false;
    const timer = setTimeout(async () => {
      if (!q) {
        setFound(null);
        setCurrent(-1);
        setReveal(new Map());
        return;
      }
      const res = await runJob({ kind: "search", id: 0, version, query: q, sortKeys });
      if (cancelled || res.kind !== "search") return;
      if (!res.ok) {
        setStale(true);
        return;
      }
      setFound({ matches: res.matches, total: res.total });
      setCurrent(res.matches.length ? 0 : -1);
      if (res.matches.length) setSelected(res.matches[0]);
      setReveal(new Map(res.open.map(([at, list]) => [at, new Set(list)])));
      setOpen((prev) => {
        const next = new Set(prev);
        for (const [at] of res.open) next.add(at);
        // Groups a match is in open again, even if closed by hand before.
        for (const k of [...next]) if (k.startsWith("!")) next.delete(k);
        return next;
      });
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, version, sortKeys]);

  // Keep the selected row in view (once it has loaded).
  useEffect(() => {
    const el = scrollRef.current?.querySelector<HTMLElement>(`[data-at="${CSS.escape(selected.at)}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [selected, rows, open]);

  const matches = useMemo(() => new Set(found?.matches.map((m) => m.at) ?? []), [found]);

  const step = (by: number) => {
    if (!found || found.matches.length === 0) return;
    const i = (current + by + found.matches.length) % found.matches.length;
    setCurrent(i);
    setSelected(found.matches[i]);
  };

  const copyPath = () => {
    navigator.clipboard.writeText(selected.path);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const state: TreeState = {
    version,
    sortKeys,
    rows,
    load,
    open,
    toggle,
    reveal,
    selected: selected.at,
    select: (at, path) => setSelected({ at, path }),
    matches,
  };

  return (
    <div className="flex flex-col h-[27rem]">
      <div className="p-3 border-b border-white/10 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-auto sm:flex-1 sm:min-w-[12rem]">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#a1a6a9]" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  step(e.shiftKey ? -1 : 1);
                }
              }}
              aria-label="Search keys and values"
              placeholder="Search keys and values"
              className="w-full pl-8 pr-2 py-1.5 rounded-lg bg-[#0d0d0d] border border-white/12 text-xs text-slate-200 focus:outline-none focus:border-[#e40a2d]"
            />
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <span className="flex-1 sm:flex-none text-[11px] text-[#a1a6a9] sm:min-w-[6rem]" aria-live="polite" data-testid="tree-match-count">
              {found
                ? found.total === 0
                  ? "No matches"
                  : `${current + 1} of ${fmt(found.total)}${found.total > found.matches.length ? ` (first ${fmt(found.matches.length)} shown)` : ""}`
                : ""}
            </span>
            <button type="button" onClick={() => step(-1)} disabled={!found?.matches.length} aria-label="Previous match" className="p-1.5 rounded-lg bg-[#222222] hover:bg-slate-700 disabled:opacity-40 text-slate-200 cursor-pointer disabled:cursor-default">
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button type="button" onClick={() => step(1)} disabled={!found?.matches.length} aria-label="Next match" className="p-1.5 rounded-lg bg-[#222222] hover:bg-slate-700 disabled:opacity-40 text-slate-200 cursor-pointer disabled:cursor-default">
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(new Set([""]));
                setReveal(new Map());
              }}
              className="py-1.5 px-2.5 rounded-lg bg-[#222222] hover:bg-slate-700 text-[11px] font-semibold text-slate-200 cursor-pointer"
            >
              Collapse all
            </button>
          </div>
        </div>
        <div className="flex items-center gap-2 text-[11px]">
          <span className="text-[#a1a6a9] shrink-0">Path</span>
          <code className="flex-1 min-w-0 truncate font-mono text-slate-100 bg-black/40 rounded px-2 py-1" data-testid="tree-path" title={selected.path}>
            {selected.path}
          </code>
          <button type="button" onClick={copyPath} className="shrink-0 py-1 px-2.5 rounded-lg bg-[#191919] border border-white/12 hover:border-slate-600 font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer">
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
            {copied ? "Copied" : "Copy JSONPath"}
          </button>
        </div>
        {stale && <p className="text-[11px] text-amber-300">The data changed. Open the Tree tab again to see the new version.</p>}
      </div>
      <div ref={scrollRef} className="flex-1 overflow-auto p-3" data-testid="json-tree">
        <Ctx.Provider value={state}>
          <ul aria-label="JSON tree">
            <Row info={root} at="" path="$" depth={0} />
          </ul>
        </Ctx.Provider>
      </div>
    </div>
  );
}
