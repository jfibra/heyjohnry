"use client";

import Link from "next/link";
import { KanbanBoard, type KanbanColumn } from "@/components/studio/ui/kanban";
import { StudioIcon } from "@/components/studio/icons";
import { cn } from "@/lib/studio/cn";
import { moveOpportunity } from "./actions";

/** Pre-formatted on the server so the board renders identically on both sides. */
export interface OpportunityCardData {
  id: string;
  column: string;
  title: string;
  clientName: string | null;
  leadName: string | null;
  valueLabel: string | null;
  probability: number;
  weightedLabel: string | null;
  closeLabel: string | null;
  pastClose: boolean;
}

export function OpportunityBoard({ columns, items }: { columns: KanbanColumn[]; items: OpportunityCardData[] }) {
  return (
    <KanbanBoard
      columns={columns}
      items={items}
      onMove={moveOpportunity}
      emptyLabel="No deals in this stage"
      renderCard={(item) => (
        <div className="space-y-1.5">
          <Link href={`/studio/business/opportunities/${item.id}`} className="block text-sm font-medium leading-snug text-zinc-900 hover:text-[#e40a2d]">
            {item.title}
          </Link>
          {(item.clientName || item.leadName) && (
            <p className="flex items-center gap-1 truncate text-xs text-zinc-500">
              <StudioIcon name={item.clientName ? "Building2" : "Inbox"} className="h-3 w-3 shrink-0" />
              <span className="truncate">{item.clientName ?? `Lead: ${item.leadName}`}</span>
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-x-2 text-xs">
            <span className="font-semibold tabular-nums text-zinc-900">{item.valueLabel ?? <span className="font-normal text-zinc-400">No value</span>}</span>
            <span className="tabular-nums text-zinc-500" title="Probability of winning">
              {item.probability}%
            </span>
          </div>
          {item.weightedLabel && item.column !== "won" && item.column !== "lost" && (
            <p className="text-[11px] tabular-nums text-zinc-500">Weighted {item.weightedLabel}</p>
          )}
          {item.closeLabel && (
            <p className={cn("flex items-center gap-1 text-[11px]", item.pastClose ? "font-medium text-amber-700" : "text-zinc-500")}>
              <StudioIcon name={item.pastClose ? "AlertTriangle" : "Calendar"} className="h-3 w-3" />
              {item.pastClose ? `Past expected close · ${item.closeLabel}` : `Close ${item.closeLabel}`}
            </p>
          )}
        </div>
      )}
    />
  );
}
