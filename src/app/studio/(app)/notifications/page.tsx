import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/studio/auth";
import { oneOf, type StudioPageProps } from "@/lib/studio/page";
import { NOTIFICATION_TYPES, type AdminNotification } from "@/lib/studio/types";
import { formatDateTime, timeAgo } from "@/lib/studio/format";
import { cn } from "@/lib/studio/cn";
import { StudioIcon } from "@/components/studio/icons";
import { Card, CardHeader, EmptyState, PageHeader } from "@/components/studio/ui/primitives";
import { ActionButton, ActionForm, SubmitButton } from "@/components/studio/ui/forms";
import { Checkbox } from "@/components/studio/ui/fields";
import { LinkTabs } from "@/components/studio/ui/filters";
import { Pagination, pageFromParams } from "@/components/studio/ui/pagination";
import { deleteReadNotifications, markAllNotificationsRead, markNotificationRead, saveNotificationPreferences } from "./actions";

export const metadata: Metadata = { title: "Notifications" };

const PAGE_SIZE = 25;

const SEVERITY = {
  info: { icon: "Info", className: "bg-zinc-100 text-zinc-600", label: "Info" },
  success: { icon: "CheckCircle2", className: "bg-emerald-50 text-[#087a1a]", label: "Success" },
  warning: { icon: "AlertTriangle", className: "bg-amber-50 text-amber-700", label: "Warning" },
  critical: { icon: "XCircle", className: "bg-red-50 text-red-700", label: "Critical" },
} as const;

export default async function NotificationsPage({ searchParams }: StudioPageProps) {
  const { supabase, userId, profile } = await requireAdmin();
  const sp = await searchParams;
  const filter = oneOf(sp, "filter", ["all", "unread"] as const, "all")!;
  const page = pageFromParams(sp);

  let query = supabase
    .from("admin_notifications")
    .select("*", { count: "exact" })
    .eq("recipient_id", userId)
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (filter === "unread") query = query.is("read_at", null);

  const [{ data, count, error }, unread] = await Promise.all([
    query.returns<AdminNotification[]>(),
    supabase.from("admin_notifications").select("id", { count: "exact", head: true }).eq("recipient_id", userId).is("read_at", null),
  ]);
  if (error) throw new Error(`Notifications could not be loaded: ${error.message}`);

  const notifications = data ?? [];
  const prefs = profile.preferences?.notifications ?? {};

  return (
    <>
      <PageHeader
        title="Notifications"
        description="New inquiries, deadlines, follow-ups, payments, monitoring alerts and errors."
        actions={
          <>
            <ActionButton action={markAllNotificationsRead} disabled={!unread.count} size="sm">
              <StudioIcon name="Check" className="h-4 w-4" /> Mark all read
            </ActionButton>
            <ActionButton action={deleteReadNotifications} confirm="Delete all read notifications?" variant="ghost" size="sm">
              Clear read
            </ActionButton>
          </>
        }
      >
        <LinkTabs
          tabs={[
            { label: "All", href: "/studio/notifications" },
            { label: "Unread", href: "/studio/notifications?filter=unread", count: unread.count ?? 0 },
          ]}
        />
      </PageHeader>

      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <Card>
          {notifications.length === 0 ? (
            <EmptyState
              icon="Bell"
              title={filter === "unread" ? "You're all caught up" : "No notifications yet"}
              description="You'll be notified about new leads, upcoming deadlines, overdue payments, monitoring alerts and new errors."
            />
          ) : (
            <ul className="divide-y divide-zinc-100">
              {notifications.map((n) => {
                const sev = SEVERITY[n.severity] ?? SEVERITY.info;
                return (
                  <li key={n.id} className={cn("flex gap-3 px-5 py-4", !n.read_at && "bg-rose-50/30")}>
                    <span className={cn("mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full", sev.className)} title={sev.label}>
                      <StudioIcon name={sev.icon} className="h-4 w-4" />
                      <span className="sr-only">{sev.label}</span>
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                        <p className={cn("text-sm text-zinc-900", !n.read_at && "font-semibold")}>
                          {n.link ? (
                            <Link href={n.link} className="hover:text-[#e40a2d]">
                              {n.title}
                            </Link>
                          ) : (
                            n.title
                          )}
                        </p>
                        <time dateTime={n.created_at} title={formatDateTime(n.created_at)} className="text-xs text-zinc-500">
                          {timeAgo(n.created_at)}
                        </time>
                      </div>
                      {n.body && <p className="mt-0.5 text-[13px] text-zinc-600">{n.body}</p>}
                      <div className="mt-2 flex items-center gap-2 text-xs">
                        <span className="text-zinc-400">{NOTIFICATION_TYPES[n.type as keyof typeof NOTIFICATION_TYPES] ?? n.type}</span>
                        <ActionButton action={markNotificationRead.bind(null, n.id, !n.read_at)} variant="ghost" size="sm" className="h-6 px-2 text-xs">
                          {n.read_at ? "Mark unread" : "Mark read"}
                        </ActionButton>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <Pagination page={page} pageSize={PAGE_SIZE} total={count ?? 0} basePath="/studio/notifications" searchParams={sp} />
        </Card>

        <Card className="h-fit">
          <CardHeader title="Preferences" description="Choose which notifications you receive." />
          <ActionForm action={saveNotificationPreferences} className="space-y-3 px-5 py-4">
            {Object.entries(NOTIFICATION_TYPES).map(([type, label]) => (
              <Checkbox key={type} name="types" value={type} label={label} defaultChecked={prefs[type] !== false} />
            ))}
            <SubmitButton size="sm" pendingLabel="Saving…">
              Save preferences
            </SubmitButton>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
