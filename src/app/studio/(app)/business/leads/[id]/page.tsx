import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/studio/auth";
import type { StudioPageProps } from "@/lib/studio/page";
import { fetchLeadDetail } from "@/lib/studio/queries/leads";
import { formatCurrency, formatDateTime, timeAgo } from "@/lib/studio/format";
import { cn } from "@/lib/studio/cn";
import { readSetting } from "@/lib/settings/server";
import { isMailConfigured } from "@/lib/mail";
import { siteConfig } from "@/data/siteConfig";
import type { Lead } from "@/lib/studio/types";
import { StudioIcon } from "@/components/studio/icons";
import {
  ButtonLink,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  KeyValue,
  Notice,
  PageHeader,
  StatusBadge,
  buttonClass,
} from "@/components/studio/ui/primitives";
import { Field, Input, Textarea, toDateTimeLocal } from "@/components/studio/ui/fields";
import { ActionButton, ActionForm, FieldError, SubmitButton } from "@/components/studio/ui/forms";
import { COMMON_CURRENCIES, FOLLOW_UP_PRIORITY_META, LEAD_STATUS_LABELS, isOpenStatus, leadSourceLabel, safeHttpUrl, telHref } from "@/components/studio/leads/labels";
import { dayBoundaries, dueLabel } from "@/components/studio/leads/due";
import { ConvertLeadButton, EditLeadButton, LeadStatusSelect } from "@/components/studio/leads/LeadForms";
import { FollowUpDialog } from "@/components/studio/leads/FollowUpDialog";
import { LeadTimeline } from "@/components/studio/leads/LeadTimeline";
import { completeFollowUp, createFollowUp } from "../../follow-ups/actions";
import {
  addLeadNote,
  archiveLead,
  clearLeadFollowUp,
  convertLeadToClient,
  deleteLead,
  deleteLeadNote,
  linkLeadToClient,
  logLeadContact,
  resendLeadNotification,
  setLeadFollowUp,
  setLeadStatus,
  toggleLeadPriority,
  updateLead,
  updateLeadBudget,
} from "../actions";

export const metadata: Metadata = { title: "Lead details" };

const NOTIFICATION = {
  pending: { label: "Pending", text: "The inquiry email is queued or was interrupted before it finished." },
  sent: { label: "Sent", text: "The inquiry email was delivered to the mail server." },
  failed: { label: "Failed", text: "The inquiry email could not be sent. Check the SMTP settings, then resend." },
  skipped: { label: "Not sent", text: "No email was sent (added manually, email alerts turned off, or SMTP not configured)." },
} as const;

export default async function LeadDetailPage({ params }: StudioPageProps<{ id: string }>) {
  const session = await requireAdmin();
  const { supabase, userId, profile } = session;
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const [detail, business, notifications] = await Promise.all([
    fetchLeadDetail(supabase, id),
    readSetting("business", supabase),
    readSetting("notifications", supabase),
  ]);
  if (!detail) notFound();

  const { lead, notes, activities, followUps, client, matchingClients, opportunities, admins } = detail;
  const bounds = dayBoundaries();
  const archived = lead.status === "archived";
  const isOwner = profile.role === "owner";
  const mailReady = isMailConfigured();
  const recipient = notifications.lead_email_recipient || siteConfig.email;
  const followUp = lead.follow_up_at ? dueLabel(lead.follow_up_at, bounds) : null;
  const notification = NOTIFICATION[lead.notification_status] ?? NOTIFICATION.pending;
  const reference = safeHttpUrl(lead.reference_url);
  const phoneHref = telHref(lead.phone);
  const subtitle = [lead.company, lead.project_type].filter(Boolean).join(" · ");

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: "Leads & Inquiries", href: "/studio/business/leads" }, { label: lead.full_name }]}
        title={
          <span className="inline-flex items-center gap-2">
            {lead.full_name}
            {lead.is_priority && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-200">
                <StudioIcon name="Star" className="h-3.5 w-3.5 fill-amber-400 text-amber-500" /> Priority
              </span>
            )}
          </span>
        }
        description={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <StatusBadge status={lead.status} label={LEAD_STATUS_LABELS[lead.status]} />
            {subtitle && <span>{subtitle}</span>}
            <span className="text-zinc-400">
              Received{" "}
              <time dateTime={lead.created_at} title={formatDateTime(lead.created_at)}>
                {timeAgo(lead.created_at, bounds.now)}
              </time>{" "}
              via {leadSourceLabel(lead.source)}
            </span>
          </span>
        }
        actions={
          <>
            <ActionButton action={toggleLeadPriority.bind(null, lead.id, !lead.is_priority)} size="sm">
              <StudioIcon name="Star" className={cn("h-4 w-4", lead.is_priority && "fill-amber-400 text-amber-500")} />
              {lead.is_priority ? "Remove priority" : "Mark priority"}
            </ActionButton>
            <ActionButton action={logLeadContact.bind(null, lead.id)} size="sm">
              <StudioIcon name="Phone" className="h-4 w-4" /> Log contact
            </ActionButton>
            <EditLeadButton
              action={updateLead.bind(null, lead.id)}
              defaults={{
                full_name: lead.full_name,
                email: lead.email,
                phone: lead.phone,
                company: lead.company,
                project_type: lead.project_type,
                description: lead.description,
                budget_range: lead.budget_range,
                budget_amount: lead.budget_amount,
                currency: lead.currency,
                timeline: lead.timeline,
                reference_url: lead.reference_url,
                source: lead.source,
              }}
              options={{
                projectTypes: business.preferred_project_types,
                budgetOptions: business.budget_options,
                timelineOptions: business.timeline_options,
                defaultCurrency: business.default_currency || "USD",
              }}
            />
            <ActionButton
              action={archiveLead.bind(null, lead.id, !archived)}
              size="sm"
              variant="ghost"
              confirm={archived ? undefined : "Archive this lead? It will be hidden from the list and the board (you can restore it later)."}
            >
              <StudioIcon name="Archive" className="h-4 w-4" /> {archived ? "Restore" : "Archive"}
            </ActionButton>
            {isOwner && (
              <ActionButton
                action={deleteLead.bind(null, lead.id)}
                size="sm"
                variant="ghost"
                className="text-red-700 hover:bg-red-50 hover:text-red-800"
                confirm={`Permanently delete the lead from ${lead.full_name}, with its notes, timeline and follow-ups? This cannot be undone.`}
              >
                <StudioIcon name="Trash2" className="h-4 w-4" /> Delete
              </ActionButton>
            )}
          </>
        }
      />

      {archived && (
        <Notice tone="warning" className="mb-6" title="This lead is archived">
          It is hidden from the leads list and the board. Use Restore to bring it back with its previous status.
        </Notice>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        {/* ------------------------------------------------------------ main */}
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader title="Inquiry" description={`Submitted ${formatDateTime(lead.created_at)}`} />
            <CardBody className="space-y-5">
              {lead.description ? (
                <div className="whitespace-pre-wrap break-words rounded-lg border border-zinc-100 bg-zinc-50/70 px-4 py-3 text-sm leading-relaxed text-zinc-800">
                  {lead.description}
                </div>
              ) : (
                <p className="text-sm text-zinc-400">No message was included.</p>
              )}
              <KeyValue
                items={[
                  { label: "Project type", value: lead.project_type },
                  { label: "Budget range", value: lead.budget_range },
                  { label: "Timeline", value: lead.timeline },
                  ...(lead.source === "audit_tool"
                    ? [{ label: "May follow up", value: lead.follow_up_consent ? "Yes, ticked the consent box" : "No, report only" }]
                    : []),
                  {
                    label: lead.source === "audit_tool" ? "Audited page" : "Reference",
                    value: reference ? (
                      <a href={reference} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 break-all text-studio hover:underline">
                        {reference}
                        <StudioIcon name="ExternalLink" className="h-3.5 w-3.5 shrink-0" />
                      </a>
                    ) : (
                      (lead.reference_url ?? null)
                    ),
                  },
                ]}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Notes" description="Private notes, visible to Studio administrators only." />
            <ActionForm action={addLeadNote.bind(null, lead.id)} resetOnSuccess className="space-y-3 border-b border-zinc-100 px-5 py-4">
              <label htmlFor="lead-note" className="sr-only">
                New note
              </label>
              <Textarea id="lead-note" name="body" rows={3} maxLength={10000} placeholder="Call summary, requirements, next steps…" required />
              <FieldError name="body" />
              <div className="flex justify-end">
                <SubmitButton size="sm" pendingLabel="Adding…">
                  Add note
                </SubmitButton>
              </div>
            </ActionForm>
            {notes.length === 0 ? (
              <p className="px-5 py-6 text-center text-xs text-zinc-400">No notes yet.</p>
            ) : (
              <ul className="divide-y divide-zinc-100">
                {notes.map((note) => (
                  <li key={note.id} className="px-5 py-4">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-xs text-zinc-500">
                        <span className="font-medium text-zinc-700">{note.author_id ? (admins[note.author_id]?.email ?? "Administrator") : "Former administrator"}</span> ·{" "}
                        <time dateTime={note.created_at} title={formatDateTime(note.created_at)}>
                          {timeAgo(note.created_at, bounds.now)}
                        </time>
                      </p>
                      {note.author_id === userId && (
                        <ActionButton
                          action={deleteLeadNote.bind(null, note.id)}
                          confirm="Delete this note?"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-zinc-400 hover:text-red-700"
                          title="Delete note"
                        >
                          <StudioIcon name="Trash2" className="h-3.5 w-3.5" />
                        </ActionButton>
                      )}
                    </div>
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm text-zinc-800">{note.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader title="Activity" description="Recorded automatically: status, priority, follow-up, budget, notes, emails and conversion." />
            {activities.length === 0 ? (
              <EmptyState icon="History" title="No activity yet" description="Changes to this lead will be listed here." />
            ) : (
              <LeadTimeline activities={activities} admins={admins} websiteLead={lead.source === "website_form"} now={bounds.now} />
            )}
          </Card>
        </div>

        {/* --------------------------------------------------------- sidebar */}
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader title="Pipeline" />
            <CardBody className="space-y-5">
              <Field label="Status" htmlFor="lead-status">
                <LeadStatusSelect key={lead.status} id="lead-status" value={lead.status} action={setLeadStatus.bind(null, lead.id)} />
              </Field>
              <p className="-mt-3 text-xs text-zinc-500">
                Last contacted:{" "}
                {lead.last_contacted_at ? (
                  <time dateTime={lead.last_contacted_at} title={formatDateTime(lead.last_contacted_at)}>
                    {timeAgo(lead.last_contacted_at, bounds.now)}
                  </time>
                ) : (
                  "never"
                )}
              </p>

              <ActionForm action={setLeadFollowUp.bind(null, lead.id)} className="space-y-2">
                <Field label="Follow up on" htmlFor="lead-follow-up" hint="Manila time (PHT). Shows on the Follow-ups screen.">
                  <Input id="lead-follow-up" name="follow_up_at" type="datetime-local" defaultValue={toDateTimeLocal(lead.follow_up_at)} />
                  <FieldError name="follow_up_at" />
                </Field>
                {followUp && isOpenStatus(lead.status) && (
                  <p
                    className={cn(
                      "inline-flex items-center gap-1 text-xs",
                      followUp.bucket === "overdue" ? "font-medium text-red-700" : followUp.bucket === "today" ? "font-medium text-amber-700" : "text-zinc-600"
                    )}
                  >
                    <StudioIcon name="AlarmClock" className="h-3.5 w-3.5" /> {followUp.label}
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <SubmitButton size="sm" variant="secondary" pendingLabel="Saving…">
                    Save date
                  </SubmitButton>
                  {lead.follow_up_at && (
                    <ActionButton action={clearLeadFollowUp.bind(null, lead.id)} size="sm" variant="ghost">
                      Clear
                    </ActionButton>
                  )}
                </div>
              </ActionForm>

              <ActionForm action={updateLeadBudget.bind(null, lead.id)} className="space-y-2">
                <div className="grid grid-cols-[1fr_88px] gap-2">
                  <Field label="Budget amount" htmlFor="lead-budget">
                    <Input id="lead-budget" name="budget_amount" inputMode="decimal" className="tabular-nums" defaultValue={lead.budget_amount ?? ""} placeholder="0" />
                    <FieldError name="budget_amount" />
                  </Field>
                  <Field label="Currency" htmlFor="lead-currency">
                    <Input id="lead-currency" name="currency" maxLength={3} list="lead-currency-list" className="uppercase" defaultValue={lead.currency} />
                    <datalist id="lead-currency-list">
                      {COMMON_CURRENCIES.map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                    <FieldError name="currency" />
                  </Field>
                </div>
                {lead.budget_range && <p className="text-xs text-zinc-500">Client said: {lead.budget_range}</p>}
                <SubmitButton size="sm" variant="secondary" pendingLabel="Saving…">
                  Save budget
                </SubmitButton>
              </ActionForm>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Contact" />
            <CardBody className="space-y-3 text-sm">
              <ContactRow icon="Mail" label="Email">
                <a href={`mailto:${lead.email}`} className="break-all text-zinc-900 hover:text-studio">
                  {lead.email}
                </a>
              </ContactRow>
              <ContactRow icon="Phone" label="Phone">
                {lead.phone ? (
                  phoneHref ? (
                    <a href={phoneHref} className="text-zinc-900 hover:text-studio">
                      {lead.phone}
                    </a>
                  ) : (
                    lead.phone
                  )
                ) : null}
              </ContactRow>
              <ContactRow icon="Building2" label="Company">
                {lead.company}
              </ContactRow>
              <a
                href={`mailto:${lead.email}?subject=${encodeURIComponent(`Re: your ${lead.project_type ? `${lead.project_type} ` : ""}inquiry`)}`}
                className={buttonClass("secondary", "sm", "w-full")}
              >
                <StudioIcon name="Send" className="h-4 w-4" /> Reply by email
              </a>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Source & attribution" />
            <CardBody className="space-y-4">
              <AttributionList lead={lead} />
              {lead.session_id && (
                <ButtonLink href={`/studio/analytics/sessions/${lead.session_id}`} size="sm" className="w-full">
                  <StudioIcon name="Route" className="h-4 w-4" /> View visitor journey
                </ButtonLink>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Client" />
            <CardBody className="space-y-4">
              {client ? (
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/studio/business/clients/${client.id}`} className="font-medium text-zinc-900 hover:text-studio">
                      {client.name}
                    </Link>
                    {client.company && <p className="text-xs text-zinc-500">{client.company}</p>}
                  </div>
                  <StatusBadge status={client.status} />
                </div>
              ) : lead.client_id ? (
                <p className="text-sm text-zinc-500">The linked client record is no longer available.</p>
              ) : (
                <>
                  <p className="text-[13px] text-zinc-600">Not a client yet. Converting copies the contact details into a new client record linked to this lead.</p>
                  {matchingClients.length > 0 && (
                    <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50/60 p-3">
                      <p className="flex items-center gap-1.5 text-xs font-medium text-amber-900">
                        <StudioIcon name="Info" className="h-3.5 w-3.5" /> A client with this email already exists
                      </p>
                      {matchingClients.map((c) => (
                        <div key={c.id} className="flex items-center justify-between gap-2">
                          <Link href={`/studio/business/clients/${c.id}`} className="min-w-0 truncate text-sm text-zinc-900 hover:text-studio">
                            {c.name}
                            {c.company ? ` · ${c.company}` : ""}
                          </Link>
                          <ActionButton action={linkLeadToClient.bind(null, lead.id, c.id)} size="sm">
                            Link
                          </ActionButton>
                        </div>
                      ))}
                    </div>
                  )}
                  <ConvertLeadButton
                    action={convertLeadToClient.bind(null, lead.id)}
                    defaultTitle={`${lead.project_type || "Project"} for ${lead.company || lead.full_name}`.slice(0, 200)}
                    defaultValue={lead.budget_amount}
                    currency={lead.currency}
                    isWon={lead.status === "won"}
                  />
                </>
              )}
              {opportunities.length > 0 && (
                <div className="border-t border-zinc-100 pt-3">
                  <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-zinc-500">Opportunities</p>
                  <ul className="space-y-2">
                    {opportunities.map((o) => (
                      <li key={o.id} className="flex items-center justify-between gap-2 text-sm">
                        <Link href="/studio/business/opportunities" className="min-w-0 truncate text-zinc-800 hover:text-studio">
                          {o.title}
                        </Link>
                        <span className="flex shrink-0 items-center gap-2">
                          {o.estimated_value !== null && <span className="text-xs tabular-nums text-zinc-500">{formatCurrency(o.estimated_value, o.currency)}</span>}
                          <StatusBadge status={o.stage} />
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Follow-up tasks"
              actions={
                <FollowUpDialog
                  action={createFollowUp}
                  title={`Follow-up for ${lead.full_name}`}
                  triggerLabel="Add"
                  leadId={lead.id}
                  submitLabel="Add follow-up"
                  defaults={{ title: `Follow up with ${lead.full_name}`.slice(0, 200), due: `${bounds.tomorrowDate}T09:00`, priority: lead.is_priority ? "high" : "normal" }}
                />
              }
            />
            {followUps.length === 0 ? (
              <p className="px-5 py-5 text-xs text-zinc-500">
                No open tasks. All follow-ups are listed on the{" "}
                <Link href="/studio/business/follow-ups" className="text-studio hover:underline">
                  Follow-ups
                </Link>{" "}
                screen.
              </p>
            ) : (
              <ul className="divide-y divide-zinc-100">
                {followUps.map((task) => {
                  const due = dueLabel(task.due_at, bounds);
                  const prio = FOLLOW_UP_PRIORITY_META[task.priority] ?? FOLLOW_UP_PRIORITY_META.normal;
                  return (
                    <li key={task.id} className="flex items-start gap-3 px-5 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-sm text-zinc-900">{task.title}</p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs">
                          <span className={cn("inline-flex items-center gap-1", due.bucket === "overdue" ? "font-medium text-red-700" : due.bucket === "today" ? "font-medium text-amber-700" : "text-zinc-500")}>
                            <StudioIcon name="AlarmClock" className="h-3 w-3" /> {due.label}
                          </span>
                          <span className="inline-flex items-center gap-1 text-zinc-500">
                            <StudioIcon name={prio.icon} className="h-3 w-3" /> {prio.label}
                          </span>
                        </p>
                      </div>
                      <ActionButton action={completeFollowUp.bind(null, task.id, true)} size="sm" variant="ghost" title={`Mark “${task.title}” as done`}>
                        <StudioIcon name="Check" className="h-4 w-4" />
                      </ActionButton>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader title="Email notification" />
            <CardBody className="space-y-3">
              <div className="flex items-center gap-2">
                <StatusBadge status={lead.notification_status} label={notification.label} />
              </div>
              <p className="text-xs text-zinc-500">{notification.text}</p>
              {mailReady ? (
                <>
                  <p className="text-xs text-zinc-500">
                    Recipient: <span className="break-all text-zinc-700">{recipient}</span>
                  </p>
                  <ActionButton
                    action={resendLeadNotification.bind(null, lead.id)}
                    size="sm"
                    className="w-full"
                    confirm={`Send the inquiry email for ${lead.full_name} to ${recipient}?`}
                  >
                    <StudioIcon name="RefreshCw" className="h-4 w-4" /> {lead.notification_status === "sent" ? "Send again" : "Resend notification"}
                  </ActionButton>
                </>
              ) : (
                <Notice tone="warning">Email is not configured on the server (SMTP), so notifications cannot be sent from here.</Notice>
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}

function ContactRow({ icon, label, children }: { icon: "Mail" | "Phone" | "Building2"; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <StudioIcon name={icon} className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" />
      <div className="min-w-0">
        <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">{label}</p>
        <div className="text-sm text-zinc-900">{children || <span className="text-zinc-400">—</span>}</div>
      </div>
    </div>
  );
}

function AttributionList({ lead }: { lead: Lead }) {
  const rows: { label: string; value: string | null }[] = [
    { label: "Source", value: leadSourceLabel(lead.source) },
    { label: "Landing page", value: lead.landing_page },
    { label: "Referrer", value: lead.referrer },
    { label: "UTM source", value: lead.utm_source },
    { label: "UTM medium", value: lead.utm_medium },
    { label: "UTM campaign", value: lead.utm_campaign },
  ];
  const hasAttribution = rows.slice(1).some((r) => r.value);
  return (
    <>
      <dl className="space-y-2 text-sm">
        {rows
          .filter((r, i) => i === 0 || r.value)
          .map((r) => (
            <div key={r.label} className="flex items-start justify-between gap-3">
              <dt className="shrink-0 text-xs text-zinc-500">{r.label}</dt>
              <dd className="min-w-0 break-all text-right text-[13px] text-zinc-800">{r.value}</dd>
            </div>
          ))}
      </dl>
      {!hasAttribution && (
        <p className="text-xs text-zinc-500">
          {lead.source === "website_form"
            ? "No visit data was attached to this inquiry (analytics may have been blocked or declined)."
            : "Attribution is only recorded for inquiries sent through the website contact form."}
        </p>
      )}
    </>
  );
}
