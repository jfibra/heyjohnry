import Link from "next/link";
import type { LeadActivity } from "@/lib/studio/types";
import { formatDateTime, timeAgo } from "@/lib/studio/format";
import { cn } from "@/lib/studio/cn";
import { StudioIcon } from "@/components/studio/icons";
import type { AdminRef } from "@/lib/studio/queries/leads";
import { activityMeta, describeActivity } from "./labels";

const TONE: Record<string, string> = {
  created: "bg-blue-50 text-blue-700",
  status_changed: "bg-violet-50 text-violet-700",
  priority_changed: "bg-amber-50 text-amber-700",
  converted: "bg-emerald-50 text-emerald-700",
  opportunity_created: "bg-emerald-50 text-emerald-700",
  notification_sent: "bg-emerald-50 text-emerald-700",
  notification_failed: "bg-red-50 text-red-700",
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Newest-first lead timeline. Detail payloads are rendered as plain text. */
export function LeadTimeline({
  activities,
  admins,
  websiteLead,
  now,
}: {
  activities: LeadActivity[];
  admins: Record<string, AdminRef>;
  websiteLead: boolean;
  now: number;
}) {
  return (
    <ol className="relative space-y-4 px-5 py-4">
      {activities.map((activity, i) => {
        const meta = activityMeta(activity.type);
        const description = describeActivity(activity.type, activity.detail ?? {});
        const actor = activity.actor_id
          ? (admins[activity.actor_id]?.email ?? "Administrator")
          : activity.type === "created" && websiteLead
            ? "Website contact form"
            : "System";
        const rawClientId = activity.type === "converted" ? activity.detail?.client_id : null;
        const clientId = typeof rawClientId === "string" && UUID.test(rawClientId) ? rawClientId : null;
        return (
          <li key={activity.id} className="relative flex gap-3">
            {i < activities.length - 1 && <span aria-hidden className="absolute left-4 top-9 -ml-px h-[calc(100%-1rem)] w-px bg-zinc-200" />}
            <span className={cn("relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full", TONE[activity.type] ?? "bg-zinc-100 text-zinc-600")}>
              <StudioIcon name={meta.icon} className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <p className="text-sm font-medium text-zinc-900">{meta.label}</p>
              {description && <p className="break-words text-[13px] text-zinc-600">{description}</p>}
              {clientId && (
                <Link href={`/studio/business/clients/${clientId}`} className="text-[13px] text-[#e40a2d] hover:underline">
                  Open client
                </Link>
              )}
              <p className="mt-0.5 text-xs text-zinc-400">
                {actor} ·{" "}
                <time dateTime={activity.created_at} title={formatDateTime(activity.created_at)}>
                  {timeAgo(activity.created_at, now)}
                </time>
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
