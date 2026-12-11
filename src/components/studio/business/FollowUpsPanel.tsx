import Link from "next/link";
import type { FollowUp } from "@/lib/studio/types";
import { formatDateTime, timeAgo } from "@/lib/studio/format";
import { cn } from "@/lib/studio/cn";
import { StudioIcon } from "@/components/studio/icons";
import { Badge, Card, CardHeader } from "@/components/studio/ui/primitives";
import { ActionButton } from "@/components/studio/ui/forms";
import { completeFollowUp } from "@/app/studio/(app)/business/follow-ups/actions";
import { QuickFollowUpForm } from "./QuickFollowUpForm";
import { nowMs } from "./dates";

const PRIORITY = {
  high: { tone: "red", label: "High" },
  normal: { tone: "neutral", label: "Normal" },
  low: { tone: "neutral", label: "Low" },
} as const;

/** Open follow-ups for one record plus a quick-add form linked to it. */
export function FollowUpsPanel({
  followUps,
  link,
  className,
}: {
  followUps: FollowUp[];
  link: { client_id?: string | null; opportunity_id?: string | null; project_id?: string | null };
  className?: string;
}) {
  const now = nowMs();
  return (
    <Card className={className}>
      <CardHeader
        title="Open follow-ups"
        description="Reminders appear in Notifications when they are due."
        actions={
          <Link href="/studio/business/follow-ups" className="text-xs font-medium text-zinc-500 hover:text-zinc-900">
            View all
          </Link>
        }
      />
      {followUps.length === 0 ? (
        <p className="px-5 py-4 text-xs text-zinc-500">No open follow-ups. Add one below to get reminded.</p>
      ) : (
        <ul className="divide-y divide-zinc-100">
          {followUps.map((f) => {
            const overdue = new Date(f.due_at).getTime() < now;
            const priority = PRIORITY[f.priority] ?? PRIORITY.normal;
            return (
              <li key={f.id} className="flex items-start gap-3 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-zinc-900">{f.title}</p>
                  <p className={cn("mt-0.5 flex flex-wrap items-center gap-1.5 text-xs", overdue ? "text-red-700" : "text-zinc-500")}>
                    {overdue && <StudioIcon name="AlertTriangle" className="h-3.5 w-3.5" />}
                    <time dateTime={f.due_at} title={formatDateTime(f.due_at)}>
                      {overdue ? "Overdue · " : "Due "}
                      {formatDateTime(f.due_at)} ({timeAgo(f.due_at, now)})
                    </time>
                    {f.priority !== "normal" && <Badge tone={priority.tone}>{priority.label} priority</Badge>}
                  </p>
                  {f.notes && <p className="mt-1 whitespace-pre-wrap text-xs text-zinc-600">{f.notes}</p>}
                </div>
                <ActionButton action={completeFollowUp.bind(null, f.id, true)} size="sm" variant="ghost" className="h-7 px-2 text-xs" title={`Mark "${f.title}" done`}>
                  <StudioIcon name="Check" className="h-3.5 w-3.5" /> Done
                </ActionButton>
              </li>
            );
          })}
        </ul>
      )}
      <div className="border-t border-zinc-100 px-5 py-4">
        <QuickFollowUpForm link={link} />
      </div>
    </Card>
  );
}
