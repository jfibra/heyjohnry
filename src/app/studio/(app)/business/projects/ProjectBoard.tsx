"use client";

import Link from "next/link";
import { KanbanBoard, type KanbanColumn } from "@/components/studio/ui/kanban";
import { Meter, StatusBadge } from "@/components/studio/ui/primitives";
import { StudioIcon } from "@/components/studio/icons";
import { cn } from "@/lib/studio/cn";
import { setProjectStatus } from "./actions";

/** Pre-formatted on the server so both render passes match. */
export interface ProjectCardData {
  id: string;
  column: string;
  name: string;
  clientName: string | null;
  deadlineLabel: string | null;
  deadlineState: "none" | "ok" | "soon" | "overdue";
  budget: number;
  paid: number;
  budgetLabel: string | null;
  paidLabel: string;
  paymentTone: string;
  paymentLabel: string;
  hasOverduePayments: boolean;
}

export function ProjectBoard({ columns, items }: { columns: KanbanColumn[]; items: ProjectCardData[] }) {
  return (
    <KanbanBoard
      columns={columns}
      items={items}
      onMove={setProjectStatus}
      emptyLabel="No projects"
      renderCard={(item) => (
        <div className="space-y-2">
          <div>
            <Link href={`/studio/business/projects/${item.id}`} className="block text-sm font-medium leading-snug text-zinc-900 hover:text-[#e40a2d]">
              {item.name}
            </Link>
            <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-zinc-500">
              <StudioIcon name="Building2" className="h-3 w-3 shrink-0" />
              <span className="truncate">{item.clientName ?? "No client"}</span>
            </p>
          </div>
          {item.deadlineLabel && (
            <p
              className={cn(
                "flex items-center gap-1 text-[11px]",
                item.deadlineState === "overdue" ? "font-medium text-red-700" : item.deadlineState === "soon" ? "font-medium text-amber-700" : "text-zinc-500"
              )}
            >
              <StudioIcon name={item.deadlineState === "overdue" ? "AlertTriangle" : item.deadlineState === "soon" ? "AlarmClock" : "Calendar"} className="h-3 w-3" />
              {item.deadlineState === "overdue" ? "Overdue · " : item.deadlineState === "soon" ? "Due soon · " : "Due "}
              {item.deadlineLabel}
            </p>
          )}
          <div>
            <p className="mb-1 flex justify-between gap-2 text-[11px] tabular-nums text-zinc-600">
              <span>{item.budgetLabel ? `${item.paidLabel} of ${item.budgetLabel}` : `${item.paidLabel} paid`}</span>
              {item.budget > 0 && <span>{Math.min(100, Math.round((item.paid / item.budget) * 100))}%</span>}
            </p>
            {item.budget > 0 ? <Meter value={item.paid} max={item.budget} tone="green" /> : <p className="text-[11px] text-zinc-400">No budget set</p>}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <StatusBadge status={item.paymentTone} label={item.paymentLabel} />
            {item.hasOverduePayments && item.paymentTone !== "overdue" && <StatusBadge status="overdue" label="Payment overdue" />}
          </div>
        </div>
      )}
    />
  );
}
