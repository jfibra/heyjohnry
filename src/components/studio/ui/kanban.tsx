"use client";

import { useOptimistic, useState, useTransition, type ReactNode } from "react";
import { cn } from "@/lib/studio/cn";
import type { ActionResult } from "@/lib/studio/form-state";
import { StudioIcon } from "../icons";
import { toast } from "./toast";

export interface KanbanColumn {
  id: string;
  title: string;
  /** Dot colour for the column header (status hue). */
  accent?: string;
  footer?: ReactNode;
}

export interface KanbanItem {
  id: string;
  column: string;
}

/**
 * Drag-and-drop board (HTML5 DnD on desktop, a "Move to" menu everywhere for
 * touch and keyboard users). Moves are applied optimistically and persisted
 * through the given server action.
 */
export function KanbanBoard<T extends KanbanItem>({
  columns,
  items,
  renderCard,
  onMove,
  emptyLabel = "Nothing here",
}: {
  columns: KanbanColumn[];
  items: T[];
  renderCard: (item: T) => ReactNode;
  onMove: (id: string, column: string) => Promise<ActionResult<unknown>>;
  emptyLabel?: string;
}) {
  const [, startTransition] = useTransition();
  const [optimistic, applyMove] = useOptimistic(items, (state, move: { id: string; column: string }) =>
    state.map((item) => (item.id === move.id ? { ...item, column: move.column } : item))
  );
  const [dragOver, setDragOver] = useState<string | null>(null);

  const move = (id: string, column: string) => {
    const item = optimistic.find((i) => i.id === id);
    if (!item || item.column === column) return;
    startTransition(async () => {
      applyMove({ id, column });
      const result = await onMove(id, column);
      if (!result.ok) toast.error(result.error);
    });
  };

  return (
    <div className="flex gap-3 overflow-x-auto pb-3">
      {columns.map((col) => {
        const colItems = optimistic.filter((i) => i.column === col.id);
        return (
          <section
            key={col.id}
            aria-label={col.title}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(col.id);
            }}
            onDragLeave={() => setDragOver((v) => (v === col.id ? null : v))}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(null);
              const id = e.dataTransfer.getData("text/plain");
              if (id) move(id, col.id);
            }}
            className={cn(
              "flex w-72 shrink-0 flex-col rounded-2xl border bg-zinc-100/60 transition-colors",
              dragOver === col.id ? "border-studio/50 bg-studio-wash/70" : "border-zinc-200/70"
            )}
          >
            <header className="flex items-center justify-between px-3 py-2.5">
              <div className="flex items-center gap-2">
                <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: col.accent ?? "#a1a1aa" }} />
                <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-700">{col.title}</h3>
              </div>
              <span className="rounded-full bg-white px-1.5 text-[11px] tabular-nums text-zinc-600 ring-1 ring-zinc-200">{colItems.length}</span>
            </header>
            <div className="flex min-h-24 flex-1 flex-col gap-2 px-2 pb-2">
              {colItems.length === 0 && <p className="px-2 py-6 text-center text-xs text-zinc-400">{emptyLabel}</p>}
              {colItems.map((item) => (
                <article
                  key={item.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData("text/plain", item.id);
                    e.dataTransfer.effectAllowed = "move";
                  }}
                  className="group relative cursor-grab rounded-xl border border-zinc-200/80 bg-white p-3 shadow-[0_1px_2px_rgba(16,22,40,0.05),0_6px_16px_-10px_rgba(16,22,40,0.18)] transition-shadow hover:shadow-[0_1px_2px_rgba(16,22,40,0.05),0_12px_24px_-12px_rgba(16,22,40,0.28)] active:cursor-grabbing"
                >
                  {renderCard(item)}
                  <label className="mt-2 flex items-center gap-1 text-[11px] text-zinc-500">
                    <StudioIcon name="ArrowRight" className="h-3 w-3" />
                    <span className="sr-only">Move to</span>
                    <select
                      value={item.column}
                      onChange={(e) => move(item.id, e.target.value)}
                      className="cursor-pointer rounded border-0 bg-transparent p-0 text-[11px] text-zinc-500 hover:text-zinc-800 focus:ring-0"
                    >
                      {columns.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title}
                        </option>
                      ))}
                    </select>
                  </label>
                </article>
              ))}
            </div>
            {col.footer && <footer className="border-t border-zinc-200 px-3 py-2 text-xs text-zinc-600">{col.footer}</footer>}
          </section>
        );
      })}
    </div>
  );
}
