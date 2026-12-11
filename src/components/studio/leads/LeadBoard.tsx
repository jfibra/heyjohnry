"use client";

import Link from "next/link";
import type { ActionResult } from "@/lib/studio/form-state";
import { cn } from "@/lib/studio/cn";
import { StudioIcon } from "@/components/studio/icons";
import { KanbanBoard, type KanbanColumn, type KanbanItem } from "@/components/studio/ui/kanban";

/** Card data with every label preformatted on the server (no clock in the browser). */
export interface BoardLead extends KanbanItem {
  full_name: string;
  company: string | null;
  project_type: string | null;
  budget: string | null;
  is_priority: boolean;
  followUp: { label: string; state: "overdue" | "today" | "upcoming" } | null;
  received: string;
  receivedTitle: string;
  notificationFailed: boolean;
}

export function LeadBoard({
  columns,
  items,
  onMove,
}: {
  columns: KanbanColumn[];
  items: BoardLead[];
  onMove: (id: string, status: string) => Promise<ActionResult<unknown>>;
}) {
  return (
    <KanbanBoard
      columns={columns}
      items={items}
      onMove={onMove}
      emptyLabel="No leads"
      renderCard={(lead) => (
        <div className="min-w-0">
          <div className="flex items-start justify-between gap-2">
            <Link
              href={`/studio/business/leads/${lead.id}`}
              draggable={false}
              className="min-w-0 break-words text-sm font-medium text-zinc-900 hover:text-[#e40a2d]"
            >
              {lead.full_name}
            </Link>
            {lead.is_priority && (
              <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-medium text-amber-700" title="Priority lead">
                <StudioIcon name="Star" className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                <span className="sr-only">Priority</span>
              </span>
            )}
          </div>
          {lead.company && <p className="truncate text-xs text-zinc-500">{lead.company}</p>}
          <dl className="mt-2 space-y-1 text-[11px] text-zinc-600">
            {lead.project_type && (
              <div className="flex items-center gap-1.5">
                <dt className="sr-only">Project type</dt>
                <StudioIcon name="Briefcase" className="h-3 w-3 shrink-0 text-zinc-400" />
                <dd className="truncate">{lead.project_type}</dd>
              </div>
            )}
            {lead.budget && (
              <div className="flex items-center gap-1.5">
                <dt className="sr-only">Budget</dt>
                <StudioIcon name="Wallet" className="h-3 w-3 shrink-0 text-zinc-400" />
                <dd className="truncate tabular-nums">{lead.budget}</dd>
              </div>
            )}
            {lead.followUp && (
              <div
                className={cn(
                  "flex items-center gap-1.5",
                  lead.followUp.state === "overdue" && "font-medium text-red-700",
                  lead.followUp.state === "today" && "font-medium text-amber-700"
                )}
              >
                <dt className="sr-only">Follow-up</dt>
                <StudioIcon name="AlarmClock" className="h-3 w-3 shrink-0" />
                <dd>{lead.followUp.label}</dd>
              </div>
            )}
            {lead.notificationFailed && (
              <div className="flex items-center gap-1.5 font-medium text-red-700">
                <dt className="sr-only">Email notification</dt>
                <StudioIcon name="AlertTriangle" className="h-3 w-3 shrink-0" />
                <dd>Email failed</dd>
              </div>
            )}
            <div className="flex items-center gap-1.5 text-zinc-400">
              <dt className="sr-only">Received</dt>
              <StudioIcon name="Clock" className="h-3 w-3 shrink-0" />
              <dd title={lead.receivedTitle}>{lead.received}</dd>
            </div>
          </dl>
        </div>
      )}
    />
  );
}
