import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/studio/auth";
import { oneOf, type StudioPageProps } from "@/lib/studio/page";
import { formatDateTime, timeAgo } from "@/lib/studio/format";
import { cn } from "@/lib/studio/cn";
import { toDateTimeLocal } from "@/components/studio/ui/fields";
import {
  ATTENTION_LIMIT,
  countOpenFollowUps,
  fetchCompletedFollowUps,
  fetchOpenFollowUps,
  fetchOpenLeadOptions,
  type FollowUpWithLinks,
  type LeadFollowUpRow,
} from "@/lib/studio/queries/leads";
import type { FollowUp } from "@/lib/studio/types";
import { StudioIcon, type StudioIconName } from "@/components/studio/icons";
import { Badge, ButtonLink, Card, CardHeader, EmptyState, Notice, PageHeader } from "@/components/studio/ui/primitives";
import { ActionButton } from "@/components/studio/ui/forms";
import { LinkTabs } from "@/components/studio/ui/filters";
import { FOLLOW_UP_PRIORITY_META, leadStatusLabel } from "@/components/studio/leads/labels";
import { dayBoundaries, dueBucket, dueLabel, type DayBoundaries, type DueBucket } from "@/components/studio/leads/due";
import { FollowUpDialog } from "@/components/studio/leads/FollowUpDialog";
import { clearLeadFollowUp } from "../leads/actions";
import { completeFollowUp, createFollowUp, removeFollowUp, updateFollowUp } from "./actions";

export const metadata: Metadata = { title: "Follow-ups" };

const BASE = "/studio/business/follow-ups";

const GROUPS: { key: DueBucket; title: string; icon: StudioIconName; tone: string; description: string }[] = [
  { key: "overdue", title: "Overdue", icon: "AlertTriangle", tone: "text-red-700", description: "Past their due time." },
  { key: "today", title: "Today", icon: "AlarmClock", tone: "text-amber-700", description: "Due before midnight (Manila time)." },
  { key: "week", title: "Next 7 days", icon: "CalendarClock", tone: "text-zinc-700", description: "Due from tomorrow through the coming week." },
  { key: "later", title: "Later", icon: "Calendar", tone: "text-zinc-500", description: "Scheduled further ahead." },
];

interface EntityLink {
  type: string;
  label: string;
  href: string;
  icon: StudioIconName;
}

type AttentionItem =
  | { kind: "task"; key: string; dueAt: string; task: FollowUpWithLinks; links: EntityLink[] }
  | { kind: "lead"; key: string; dueAt: string; lead: LeadFollowUpRow };

function taskLinks(task: FollowUpWithLinks): EntityLink[] {
  const links: EntityLink[] = [];
  if (task.lead) links.push({ type: "Lead", label: task.lead.full_name, href: `/studio/business/leads/${task.lead.id}`, icon: "Inbox" });
  if (task.client) links.push({ type: "Client", label: task.client.name, href: `/studio/business/clients/${task.client.id}`, icon: "Users" });
  if (task.opportunity) links.push({ type: "Opportunity", label: task.opportunity.title, href: "/studio/business/opportunities", icon: "Target" });
  if (task.project) links.push({ type: "Project", label: task.project.name, href: `/studio/business/projects/${task.project.id}`, icon: "Briefcase" });
  return links;
}

export default async function FollowUpsPage({ searchParams }: StudioPageProps) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const view = oneOf(sp, "view", ["open", "completed"] as const, "open")!;
  const bounds = dayBoundaries();

  const [leadOptions, openCount, open, completed] = await Promise.all([
    fetchOpenLeadOptions(supabase),
    countOpenFollowUps(supabase),
    view === "open" ? fetchOpenFollowUps(supabase) : null,
    view === "completed" ? fetchCompletedFollowUps(supabase) : null,
  ]);

  const items: AttentionItem[] = open
    ? [
        ...open.tasks.map((task): AttentionItem => ({ kind: "task", key: `t-${task.id}`, dueAt: task.due_at, task, links: taskLinks(task) })),
        ...open.leads.filter((l) => l.follow_up_at).map((lead): AttentionItem => ({ kind: "lead", key: `l-${lead.id}`, dueAt: lead.follow_up_at!, lead })),
      ].sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime())
    : [];

  return (
    <>
      <PageHeader
        title="Follow-ups"
        description="Everything that needs your attention: follow-up tasks plus leads with a follow-up date, grouped by when they are due (Manila time)."
        actions={
          <FollowUpDialog
            action={createFollowUp}
            title="New follow-up"
            triggerLabel="New follow-up"
            triggerVariant="primary"
            submitLabel="Add follow-up"
            defaults={{ due: `${bounds.tomorrowDate}T09:00`, priority: "normal" }}
            leadOptions={leadOptions.map((l) => ({ id: l.id, label: l.company ? `${l.full_name} · ${l.company}` : l.full_name }))}
          />
        }
      >
        <LinkTabs
          tabs={[
            { label: "Open", href: BASE, count: openCount },
            { label: "Completed", href: `${BASE}?view=completed` },
          ]}
        />
      </PageHeader>

      {open && (
        <>
          {open.truncated && (
            <Notice tone="info" className="mb-4">
              Showing the first {ATTENTION_LIMIT.toLocaleString()} follow-up tasks and lead follow-ups by due date.
            </Notice>
          )}
          {items.length === 0 ? (
            <Card>
              <EmptyState
                icon="AlarmClock"
                title="Nothing needs attention"
                description="Follow-ups you add here or from a lead, client, opportunity or project appear in this list, together with leads that have a follow-up date."
              />
            </Card>
          ) : (
            <div className="space-y-6">
              {GROUPS.map((group) => {
                const groupItems = items.filter((item) => dueBucket(item.dueAt, bounds) === group.key);
                if (groupItems.length === 0) return null;
                return (
                  <Card key={group.key}>
                    <CardHeader
                      title={
                        <span className={cn("inline-flex items-center gap-2", group.tone)}>
                          <StudioIcon name={group.icon} className="h-4 w-4" />
                          {group.title}
                          <span className="rounded-full bg-zinc-100 px-1.5 text-[11px] font-medium tabular-nums text-zinc-600">{groupItems.length}</span>
                        </span>
                      }
                      description={group.description}
                    />
                    <ul className="divide-y divide-zinc-100">
                      {groupItems.map((item) =>
                        item.kind === "task" ? (
                          <TaskRow key={item.key} task={item.task} links={item.links} bounds={bounds} />
                        ) : (
                          <LeadRow key={item.key} lead={item.lead} bounds={bounds} />
                        )
                      )}
                    </ul>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      {completed && (
        <Card>
          <CardHeader title="Recently completed" description="The 50 most recently completed follow-up tasks." />
          {completed.length === 0 ? (
            <EmptyState icon="CheckCircle2" title="No completed follow-ups yet" description="Tasks you mark as done appear here, so you can reopen them if needed." />
          ) : (
            <ul className="divide-y divide-zinc-100">
              {completed.map((task) => (
                <li key={task.id} className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-start">
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm text-zinc-500 line-through decoration-zinc-300">{task.title}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500">
                      <span className="inline-flex items-center gap-1 text-emerald-700">
                        <StudioIcon name="CheckCircle2" className="h-3.5 w-3.5" /> Done{" "}
                        <time dateTime={task.completed_at ?? undefined} title={formatDateTime(task.completed_at)}>
                          {timeAgo(task.completed_at, bounds.now)}
                        </time>
                      </span>
                      <span>Was due {formatDateTime(task.due_at)}</span>
                      <EntityLinks links={taskLinks(task)} />
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <ActionButton action={completeFollowUp.bind(null, task.id, false)} size="sm">
                      <StudioIcon name="RefreshCw" className="h-3.5 w-3.5" /> Reopen<span className="sr-only">: {task.title}</span>
                    </ActionButton>
                    <ActionButton
                      action={removeFollowUp.bind(null, task.id)}
                      confirm={`Delete “${task.title}”?`}
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-zinc-400 hover:text-red-700"
                      title={`Delete ${task.title}`}
                    >
                      <StudioIcon name="Trash2" className="h-4 w-4" />
                    </ActionButton>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </>
  );
}

function PriorityBadge({ priority }: { priority: FollowUp["priority"] }) {
  const meta = FOLLOW_UP_PRIORITY_META[priority] ?? FOLLOW_UP_PRIORITY_META.normal;
  return (
    <Badge tone={meta.tone}>
      <StudioIcon name={meta.icon} className="h-3 w-3" />
      {meta.label}
    </Badge>
  );
}

function DueText({ dueAt, bounds }: { dueAt: string; bounds: DayBoundaries }) {
  const due = dueLabel(dueAt, bounds);
  return (
    <time
      dateTime={dueAt}
      title={formatDateTime(dueAt)}
      className={cn(
        "inline-flex items-center gap-1",
        due.bucket === "overdue" ? "font-medium text-red-700" : due.bucket === "today" ? "font-medium text-amber-700" : "text-zinc-600"
      )}
    >
      <StudioIcon name="AlarmClock" className="h-3.5 w-3.5" />
      {due.label}
    </time>
  );
}

function EntityLinks({ links }: { links: EntityLink[] }) {
  if (links.length === 0) return null;
  return (
    <>
      {links.map((link) => (
        <Link key={link.type + link.href} href={link.href} className="inline-flex min-w-0 items-center gap-1 text-zinc-600 hover:text-[#e40a2d]">
          <StudioIcon name={link.icon} className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
          <span className="sr-only">{link.type}:</span>
          <span className="truncate">{link.label}</span>
        </Link>
      ))}
    </>
  );
}

function TaskRow({ task, links, bounds }: { task: FollowUpWithLinks; links: EntityLink[]; bounds: DayBoundaries }) {
  const linkedLabel = links.length ? `Linked to ${links.map((l) => `${l.type.toLowerCase()} ${l.label}`).join(", ")}` : "Not linked to a record";
  return (
    <li className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-start">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="break-words text-sm font-medium text-zinc-900">{task.title}</p>
          <PriorityBadge priority={task.priority} />
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <DueText dueAt={task.due_at} bounds={bounds} />
          <EntityLinks links={links} />
        </div>
        {task.notes && <p className="mt-1.5 line-clamp-3 whitespace-pre-wrap break-words text-[13px] text-zinc-600">{task.notes}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <ActionButton action={completeFollowUp.bind(null, task.id, true)} size="sm">
          <StudioIcon name="Check" className="h-3.5 w-3.5" /> Done<span className="sr-only">: {task.title}</span>
        </ActionButton>
        <FollowUpDialog
          action={updateFollowUp.bind(null, task.id)}
          title="Edit follow-up"
          triggerLabel={`Edit ${task.title}`}
          triggerIcon="Pencil"
          triggerVariant="ghost"
          iconOnly
          submitLabel="Save changes"
          linkedLabel={linkedLabel}
          defaults={{ title: task.title, notes: task.notes, due: toDateTimeLocal(task.due_at), priority: task.priority }}
        />
        <ActionButton
          action={removeFollowUp.bind(null, task.id)}
          confirm={`Delete “${task.title}”?`}
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-zinc-400 hover:text-red-700"
          title={`Delete ${task.title}`}
        >
          <StudioIcon name="Trash2" className="h-4 w-4" />
        </ActionButton>
      </div>
    </li>
  );
}

function LeadRow({ lead, bounds }: { lead: LeadFollowUpRow; bounds: DayBoundaries }) {
  return (
    <li className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-start">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/studio/business/leads/${lead.id}`} className="break-words text-sm font-medium text-zinc-900 hover:text-[#e40a2d]">
            Follow up with {lead.full_name}
          </Link>
          <PriorityBadge priority={lead.is_priority ? "high" : "normal"} />
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500">
          <DueText dueAt={lead.follow_up_at!} bounds={bounds} />
          <span className="inline-flex items-center gap-1">
            <StudioIcon name="Inbox" className="h-3.5 w-3.5 text-zinc-400" />
            Lead follow-up date · {leadStatusLabel(lead.status)}
          </span>
          {(lead.company || lead.project_type) && <span>{[lead.company, lead.project_type].filter(Boolean).join(" · ")}</span>}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <ActionButton action={clearLeadFollowUp.bind(null, lead.id)} size="sm" successMessage="Follow-up cleared">
          <StudioIcon name="Check" className="h-3.5 w-3.5" /> Done<span className="sr-only">: follow up with {lead.full_name}</span>
        </ActionButton>
        <ButtonLink href={`/studio/business/leads/${lead.id}`} size="sm" variant="ghost">
          Open lead
        </ButtonLink>
      </div>
    </li>
  );
}
