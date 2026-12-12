import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireAdmin } from "@/lib/studio/auth";
import type { StudioPageProps } from "@/lib/studio/page";
import { eventLabel, formatDate, formatDateTime, formatDuration, formatNumber, formatTime, humanize } from "@/lib/studio/format";
import type { JourneyItem, JourneyReport, Lead } from "@/lib/studio/types";
import { fetchJourney, getAnalyticsContext, must, settle } from "@/lib/studio/queries/analytics";
import { cn } from "@/lib/studio/cn";
import { StudioIcon } from "@/components/studio/icons";
import { Badge, ButtonLink, Card, CardBody, CardHeader, EmptyState, KeyValue, PageHeader, StatusBadge } from "@/components/studio/ui";
import { eventIcon } from "@/components/studio/analytics/events";
import { Channel, Country, Device, PathText, isSitePath } from "@/components/studio/analytics/labels";
import { PrivacyNote, WidgetError } from "@/components/studio/analytics/parts";

export const metadata: Metadata = { title: "Visitor journey" };

const uuid = z.uuid();

type InquiryLead = Pick<Lead, "id" | "full_name" | "project_type" | "status" | "created_at" | "session_id">;

/** Leads the visitor submitted themselves through the website form (the only way a name is shown). */
async function findInquiries(supabase: SupabaseClient, journey: JourneyReport): Promise<InquiryLead[]> {
  const sessionId = uuid.parse(journey.session.id);
  const visitor = uuid.safeParse(journey.session.visitor_id);
  const filter = visitor.success ? `session_id.eq.${sessionId},visitor_id.eq.${visitor.data}` : `session_id.eq.${sessionId}`;
  const { data } = await must(
    supabase
      .from("leads")
      .select("id, full_name, project_type, status, created_at, session_id")
      .eq("source", "website_form")
      .or(filter)
      .order("created_at", { ascending: false })
      .limit(5)
      .returns<InquiryLead[]>(),
    "linked inquiries"
  );
  return data ?? [];
}

const seconds = (a: string, b: string | null | undefined) => (b ? Math.max(0, (new Date(b).getTime() - new Date(a).getTime()) / 1000) : 0);

export default async function JourneyPage({ params }: StudioPageProps<{ id: string }>) {
  const { supabase } = await requireAdmin();
  const { id } = await params;
  const parsed = uuid.safeParse(id);
  if (!parsed.success) notFound();

  const ctx = await getAnalyticsContext(supabase);
  const journey = await settle("Visitor journey", fetchJourney(supabase, parsed.data));
  if (journey.ok && !journey.data) notFound();

  const breadcrumbs = [
    { label: "Analytics", href: "/studio/analytics" },
    { label: "Visitor journeys", href: "/studio/analytics/sessions" },
    { label: "Session" },
  ];

  if (!journey.ok || !journey.data) {
    return (
      <>
        <PageHeader title="Visitor journey" breadcrumbs={breadcrumbs} />
        <Card>
          <WidgetError message={journey.ok ? "Visitor journey could not be loaded." : journey.error} />
        </Card>
      </>
    );
  }

  const report = journey.data;
  const s = report.session;
  const inquiries = await settle("Linked inquiry", findInquiries(supabase, report));
  const timeline = report.timeline.filter((item) => !(item.kind === "event" && item.name === "web_vital"));
  const vitalsHidden = report.timeline.length - timeline.length;
  const end = s.ended_at ?? s.last_activity_at;

  return (
    <>
      <PageHeader
        title="Visitor journey"
        description={`Anonymous session · started ${formatDateTime(s.started_at, ctx.tz)}`}
        breadcrumbs={breadcrumbs}
        actions={
          <ButtonLink href="/studio/analytics/sessions" size="sm">
            <StudioIcon name="ArrowLeft" className="h-3.5 w-3.5" /> All sessions
          </ButtonLink>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-4">
          {inquiries.ok && inquiries.data.length > 0 && <InquiryCard leads={inquiries.data} sessionId={s.id} tz={ctx.tz} />}
          {!inquiries.ok && (
            <Card>
              <WidgetError message={inquiries.error} />
            </Card>
          )}

          <Card className="min-w-0">
            <CardHeader
              title="Timeline"
              description={`${formatNumber(s.pageview_count)} page${s.pageview_count === 1 ? "" : "s"} and ${formatNumber(s.event_count)} event${s.event_count === 1 ? "" : "s"}, in order`}
            />
            {timeline.length === 0 ? (
              <EmptyState
                icon="Route"
                title="No pageviews recorded"
                description="The session started but no page or interaction was recorded — usually the tab was closed before the first page finished loading."
              />
            ) : (
              <ol className="px-5 py-4">
                {timeline.map((item, i) => (
                  <TimelineRow key={`${item.kind}-${item.at}-${i}`} item={item} start={s.started_at} tz={ctx.tz} last={i === timeline.length - 1} />
                ))}
              </ol>
            )}
            {vitalsHidden > 0 && (
              <p className="border-t border-zinc-100 px-5 py-2.5 text-[11px] text-zinc-500">
                {formatNumber(vitalsHidden)} Core Web Vitals measurement{vitalsHidden === 1 ? "" : "s"} hidden — see Pages & engagement for performance.
              </p>
            )}
          </Card>
        </div>

        <div className="min-w-0 space-y-4">
          <Card>
            <CardHeader
              title="Session"
              actions={
                <span className="flex flex-wrap gap-1">
                  {s.is_returning ? <Badge tone="violet">Returning</Badge> : <Badge tone="blue">New visitor</Badge>}
                  {s.has_conversion && (
                    <Badge tone="green">
                      <StudioIcon name="Target" className="h-3 w-3" /> Converted
                    </Badge>
                  )}
                  {!s.ended_at && <Badge tone="neutral">Open</Badge>}
                </span>
              }
            />
            <CardBody>
              <KeyValue
                items={[
                  { label: "Started", value: formatDateTime(s.started_at, ctx.tz) },
                  { label: s.ended_at ? "Ended" : "Last activity", value: formatDateTime(end, ctx.tz) },
                  { label: "Duration", value: formatDuration(seconds(s.started_at, end)) },
                  { label: "Engaged time", value: formatDuration(Number(s.engaged_ms) / 1000) },
                  { label: "Landing page", value: <PathText path={s.landing_path} /> },
                  { label: "Exit page", value: <PathText path={s.exit_path} /> },
                  { label: "Channel", value: <Channel channel={s.channel} /> },
                  { label: "Referrer", value: s.referrer_domain ?? <span className="text-zinc-400">None (direct)</span> },
                  ...(s.utm_source || s.utm_medium || s.utm_campaign
                    ? [
                        { label: "UTM source", value: s.utm_source },
                        { label: "UTM medium", value: s.utm_medium },
                        { label: "UTM campaign", value: s.utm_campaign },
                      ]
                    : []),
                  { label: "Location", value: <Country code={s.country} region={s.region} /> },
                  { label: "Device", value: <Device type={s.device_type} /> },
                  { label: "Browser", value: [s.browser, s.os].filter(Boolean).join(" · ") || null },
                  { label: "Screen", value: s.screen_width && s.screen_height ? `${s.screen_width} × ${s.screen_height}` : null },
                  { label: "Language", value: s.language },
                ]}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="This visitor" description="Same anonymous browser ID" />
            <CardBody className="space-y-4">
              {report.visitor ? (
                <KeyValue
                  items={[
                    { label: "First seen", value: formatDate(report.visitor.first_seen_at, ctx.tz) },
                    { label: "Sessions", value: formatNumber(report.visitor.session_count) },
                    { label: "Pageviews", value: formatNumber(report.visitor.pageview_count) },
                  ]}
                />
              ) : (
                <p className="text-xs text-zinc-500">Visitor record not available.</p>
              )}
            </CardBody>
            {report.other_sessions.length > 0 ? (
              <ul className="divide-y divide-zinc-100 border-t border-zinc-100">
                {report.other_sessions.map((o) => (
                  <li key={o.id}>
                    <Link href={`/studio/analytics/sessions/${o.id}`} className="flex items-center gap-3 px-5 py-2.5 hover:bg-zinc-50">
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] text-zinc-900">{formatDateTime(o.started_at, ctx.tz)}</p>
                        <PathText path={o.landing_path} className="text-[11px] text-zinc-500" />
                      </div>
                      <span className="shrink-0 text-xs tabular-nums text-zinc-500">
                        {formatNumber(o.pageview_count)} page{o.pageview_count === 1 ? "" : "s"}
                      </span>
                      <StudioIcon name="ChevronRight" className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="border-t border-zinc-100 px-5 py-3 text-xs text-zinc-500">No other sessions from this visitor.</p>
            )}
          </Card>

          <PrivacyNote>
            This journey is anonymous — a random browser ID, coarse location and device details. No IP address is stored.
          </PrivacyNote>
        </div>
      </div>
    </>
  );
}

function InquiryCard({ leads, sessionId, tz }: { leads: InquiryLead[]; sessionId: string; tz: string }) {
  return (
    <Card className="border-emerald-200">
      <CardHeader
        title={
          <span className="inline-flex items-center gap-2">
            <StudioIcon name="Send" className="h-4 w-4 text-emerald-700" /> Submitted inquiry
          </span>
        }
        description="This visitor sent the contact form themselves, so their inquiry is linked to the journey."
      />
      <ul className="divide-y divide-zinc-100">
        {leads.map((lead) => (
          <li key={lead.id}>
            <Link href={`/studio/business/leads/${lead.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-zinc-50">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-zinc-900">{lead.full_name}</p>
                <p className="truncate text-xs text-zinc-500">
                  {lead.project_type || "Project inquiry"} · {formatDateTime(lead.created_at, tz)}
                  {lead.session_id === sessionId ? " · in this session" : " · in another session"}
                </p>
              </div>
              <StatusBadge status={lead.status} />
              <StudioIcon name="ChevronRight" className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function TimelineRow({ item, start, tz, last }: { item: JourneyItem; start: string; tz: string; last: boolean }) {
  const offset = seconds(start, item.at);
  const isPage = item.kind === "pageview";
  return (
    <li className="relative flex gap-3 pb-4 last:pb-0">
      {!last && <span aria-hidden className="absolute bottom-0 left-[15px] top-8 w-px bg-zinc-200" />}
      <span
        className={cn(
          "relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-4 ring-white",
          isPage ? "bg-studio-wash text-studio-ink" : "bg-zinc-100 text-zinc-600"
        )}
      >
        <StudioIcon name={isPage ? "FileText" : eventIcon(item.name)} className="h-3.5 w-3.5" />
        <span className="sr-only">{isPage ? "Pageview" : "Event"}</span>
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          {isPage ? (
            <p className="min-w-0 truncate text-[13px] font-medium text-zinc-900">{item.title || item.path}</p>
          ) : (
            <p className="min-w-0 truncate text-[13px] text-zinc-800">
              <span className="font-medium">{eventLabel(item.name)}</span>
              {item.label && <span className="text-zinc-500"> · {item.label}</span>}
            </p>
          )}
          <time dateTime={item.at} className="shrink-0 text-[11px] tabular-nums text-zinc-500" title={formatDateTime(item.at, tz)}>
            {formatTime(item.at, tz)} · +{formatDuration(offset)}
          </time>
        </div>
        {isPage ? (
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-500">
            {isSitePath(item.path) ? (
              <a href={item.path} target="_blank" rel="noopener noreferrer" className="max-w-full truncate font-mono hover:text-zinc-800" title="Open on the website">
                {item.path}
              </a>
            ) : (
              <span className="truncate font-mono">{item.path}</span>
            )}
            {item.content_type && <Badge>{humanize(item.content_type)}</Badge>}
            {item.duration_ms !== null && (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <StudioIcon name="Clock" className="h-3 w-3" /> {formatDuration(item.duration_ms / 1000)} on page
              </span>
            )}
            {item.scroll !== null && (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <StudioIcon name="ArrowDown" className="h-3 w-3" /> {item.scroll}% scrolled
              </span>
            )}
          </div>
        ) : (
          item.path && <PathText path={item.path} className="mt-0.5 text-[11px] text-zinc-500" />
        )}
      </div>
    </li>
  );
}
