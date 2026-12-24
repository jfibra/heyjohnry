import type { Metadata } from "next";
import type { ReactNode } from "react";
import { requireAdmin } from "@/lib/studio/auth";
import { appOrigin } from "@/lib/studio/origin";
import { readSetting } from "@/lib/settings/server";
import { formatDateTime, timeAgo } from "@/lib/studio/format";
import { envStatus, lastAnalyticsActivity, lastScheduledCheck, pingDatabase, storageBucketStatus } from "@/lib/studio/queries/system";
import { StudioIcon, type StudioIconName } from "@/components/studio/icons";
import { Card, CardBody, CardHeader, KeyValue, Notice, PageHeader } from "@/components/studio/ui/primitives";
import { ActionForm, SubmitButton } from "@/components/studio/ui/forms";
import { Field, Input, Select } from "@/components/studio/ui/fields";
import { StatusPill, type PillTone } from "@/components/studio/system/StatusPill";
import { saveIntegrationSettings } from "./actions";
import { STUDIO_MEDIA_BUCKET } from "@/lib/studio/storage";
import { GA_ID } from "@/lib/analytics/ga";
import { getDailyEmailSendStats } from "@/lib/gate/queue";
import { getMailProvider } from "@/lib/email/provider";

export const metadata: Metadata = { title: "API & Integrations" };

function IntegrationCard({
  icon,
  title,
  status,
  children,
}: {
  icon: StudioIconName;
  title: string;
  status: { tone: PillTone; label: string };
  children: ReactNode;
}) {
  return (
    <Card className="flex flex-col">
      <div className="flex items-start justify-between gap-3 border-b border-zinc-100 px-5 py-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-600">
            <StudioIcon name={icon} className="h-4 w-4" />
          </span>
          <h2 className="truncate text-sm font-semibold text-zinc-900">{title}</h2>
        </div>
        <StatusPill tone={status.tone} label={status.label} />
      </div>
      <CardBody className="flex-1 space-y-3 text-[13px] text-zinc-600">{children}</CardBody>
    </Card>
  );
}

const configured = (ok: boolean) => <StatusPill tone={ok ? "ok" : "off"} label={ok ? "Configured" : "Missing"} />;

export default async function IntegrationsPage() {
  const { supabase, profile } = await requireAdmin();
  const isOwner = profile.role === "owner";
  const env = envStatus();
  const mailProvider = getMailProvider();
  const [origin, integrations, analytics, db, bucket, lastEvent, lastCron, mailStats] = await Promise.all([
    appOrigin(),
    readSetting("integrations", supabase),
    readSetting("analytics", supabase),
    pingDatabase(supabase),
    storageBucketStatus(),
    lastAnalyticsActivity(supabase),
    lastScheduledCheck(supabase),
    getDailyEmailSendStats(),
  ]);
  const property = integrations.search_console?.property ?? "";

  return (
    <>
      <PageHeader
        title="API & Integrations"
        description="Connection status of the services the website and Studio depend on. Secret values are never shown — only whether they are configured."
        breadcrumbs={[{ label: "Developer" }, { label: "API & Integrations" }]}
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <IntegrationCard
          icon="Database"
          title="Supabase"
          status={!env.supabaseConfigured ? { tone: "error", label: "Not configured" } : db.ok ? { tone: "ok", label: "Connected" } : { tone: "error", label: "Unreachable" }}
        >
          <KeyValue
            className="sm:grid-cols-1"
            items={[
              { label: "Project host", value: env.supabaseHost ?? "—" },
              { label: "Database round trip", value: db.ok ? <span className="tabular-nums">{db.ms} ms</span> : (db.error ?? "failed") },
              { label: "Service-role key (server only)", value: configured(env.serviceRoleConfigured) },
            ]}
          />
          {!env.serviceRoleConfigured && (
            <p className="text-xs text-amber-700">Without SUPABASE_SECRET_KEY, analytics collection, lead intake, invitations and scheduled jobs cannot run.</p>
          )}
        </IntegrationCard>

        <IntegrationCard icon="ShieldCheck" title="Authentication" status={{ tone: "info", label: "Shared project" }}>
          <p>
            This Supabase project&apos;s Auth is shared with another app. Studio access is enforced by the <code>admin_profiles</code> allowlist: an
            account without an active Studio administrator profile cannot open the Studio, even if it can sign in elsewhere.
          </p>
          <p>Add these to the Auth redirect-URL allowlist (additive and safe for the other app):</p>
          <ul className="space-y-1">
            {[...new Set([`${origin}/studio/auth/confirm`, "https://heyjohnry.com/studio/auth/confirm", "http://localhost:3000/studio/auth/confirm"])].map((url) => (
              <li key={url}>
                <code className="break-all rounded bg-zinc-100 px-1.5 py-0.5 text-xs text-zinc-800">{url}</code>
              </li>
            ))}
          </ul>
          <p className="text-xs text-zinc-500">Password-reset links use the PKCE code flow, so open them in the same browser that requested them.</p>
        </IntegrationCard>

        <IntegrationCard
          icon="Mail"
          title={`Email (${mailProvider.name.toUpperCase()})`}
          status={
            !mailProvider.isConfigured()
              ? { tone: "warn", label: "Not configured" }
              : mailStats.percent >= 80
                ? { tone: "warn", label: `${mailStats.percent}% of daily limit` }
                : { tone: "ok", label: "Configured" }
          }
        >
          <KeyValue
            className="sm:grid-cols-1"
            items={[
              { label: "Active provider (MAIL_PROVIDER)", value: mailProvider.name.toUpperCase() },
              {
                label: mailProvider.name === "smtp" ? "SMTP host" : "Provider credentials",
                value: mailProvider.name === "smtp" ? `${env.smtpHost}:${env.smtpPort}` : configured(mailProvider.isConfigured()),
              },
              ...(mailProvider.name === "smtp" ? [{ label: "SMTP password", value: configured(env.smtpConfigured) }] : []),
              {
                label: "Tool emails sent today (UTC)",
                value: (
                  <span className="tabular-nums">
                    {mailStats.sentToday} / {mailStats.limit} ({mailStats.percent}%)
                  </span>
                ),
              },
            ]}
          />
          <p className="text-xs text-zinc-500">
            Switch between Hostinger SMTP, Resend, and Postmark via <code>MAIL_PROVIDER</code>. Alerts trigger at 80% of <code>MAIL_DAILY_LIMIT</code>.
          </p>
        </IntegrationCard>

        <IntegrationCard icon="AlarmClock" title="Scheduled jobs" status={env.cronSecretConfigured ? { tone: "ok", label: "Configured" } : { tone: "warn", label: "Missing secret" }}>
          <KeyValue
            className="sm:grid-cols-1"
            items={[
              { label: "CRON_SECRET", value: configured(env.cronSecretConfigured) },
              { label: "Last scheduled run", value: lastCron ? `${timeAgo(lastCron)} · ${formatDateTime(lastCron)}` : "None recorded yet" },
            ]}
          />
          <p className="text-xs text-zinc-500">
            <code>/api/cron/daily</code> (analytics roll-up and retention, reminders, link scan) and <code>/api/cron/health</code> (uptime). Both require{" "}
            <code>Authorization: Bearer &lt;CRON_SECRET&gt;</code>.
          </p>
        </IntegrationCard>

        <IntegrationCard
          icon="LineChart"
          title="First-party analytics"
          status={analytics.enabled ? (lastEvent ? { tone: "ok", label: "Receiving data" } : { tone: "warn", label: "No data yet" }) : { tone: "off", label: "Disabled" }}
        >
          <KeyValue
            className="sm:grid-cols-1"
            items={[
              { label: "Collection", value: analytics.enabled ? "Enabled" : "Disabled" },
              { label: "Consent mode", value: { off: "No banner", notice: "Notice banner", opt_in: "Opt-in required" }[analytics.consent_mode] ?? analytics.consent_mode },
              { label: "Last visitor activity", value: lastEvent ? `${timeAgo(lastEvent)} · ${formatDateTime(lastEvent)}` : "Nothing received yet" },
            ]}
          />
          <p className="text-xs text-zinc-500">Self-hosted in Supabase: no third-party cookies, no IP addresses stored.</p>
        </IntegrationCard>

        <IntegrationCard
          icon="Code2"
          title="Google Analytics 4"
          status={GA_ID ? { tone: "ok", label: "Configured" } : { tone: "warn", label: "Off" }}
        >
          <p>Web stream loaded on public pages with gtag.js (never inside the Studio):</p>
          {GA_ID ? (
            <code className="inline-block rounded bg-zinc-100 px-1.5 py-0.5 text-xs text-zinc-800">{GA_ID}</code>
          ) : (
            <p className="text-zinc-500">None. NEXT_PUBLIC_GA_ID is empty or malformed.</p>
          )}
          <p className="text-xs text-zinc-500">
            NEXT_PUBLIC_GA_ID (build time) overrides the default stream. Sends page views and enhanced measurement, plus contact_click on email and phone links.
          </p>
        </IntegrationCard>

        <IntegrationCard
          icon="Search"
          title="MyDailyKit SEO"
          status={env.myDailyKit.siteId && env.myDailyKit.apiKey ? { tone: "ok", label: "Configured" } : { tone: "warn", label: "Incomplete" }}
        >
          <KeyValue
            className="sm:grid-cols-1"
            items={[
              { label: "API host", value: `${env.myDailyKit.host}${env.myDailyKit.customUrl ? "" : " (default)"}` },
              { label: "MYDAILYKIT_SITE_ID", value: configured(env.myDailyKit.siteId) },
              { label: "MYDAILYKIT_API_KEY", value: configured(env.myDailyKit.apiKey) },
              { label: "Webhook secret", value: configured(env.myDailyKit.webhookSecret) },
            ]}
          />
        </IntegrationCard>

        <IntegrationCard icon="Globe2" title="Google Search Console" status={{ tone: "off", label: "Not connected" }}>
          <p>Search Console data is not imported. To verify ownership and view search performance:</p>
          <ol className="list-decimal space-y-1 pl-4 text-xs">
            <li>Open search.google.com/search-console and add a Domain property for the site.</li>
            <li>Verify with the DNS TXT record at your domain registrar.</li>
            <li>Submit {origin}/sitemap.xml under Sitemaps.</li>
          </ol>
          <KeyValue className="sm:grid-cols-1" items={[{ label: "Saved property", value: property || null }]} />
        </IntegrationCard>

        <IntegrationCard
          icon="Image"
          title="Storage bucket"
          status={bucket.state === "ok" ? { tone: "ok", label: "Available" } : bucket.state === "missing" ? { tone: "error", label: "Missing" } : { tone: "off", label: "Unknown" }}
        >
          <KeyValue
            className="sm:grid-cols-1"
            items={[
              { label: "Bucket", value: <code className="text-xs">{STUDIO_MEDIA_BUCKET}</code> },
              { label: "Public read", value: bucket.isPublic === null ? "—" : bucket.isPublic ? "Yes" : "No" },
              { label: "Max file size", value: bucket.limitMb ? `${bucket.limitMb} MB` : bucket.state === "ok" ? "No bucket limit (the Studio uploader allows images up to 5 MB)" : "—" },
            ]}
          />
          <p className="text-xs text-zinc-500">Images uploaded in the Studio. Only administrators can upload, replace or delete files.</p>
        </IntegrationCard>
      </div>

      <Card className="mt-6">
        <CardHeader title="Integration settings" description={isOwner ? "Non-secret values only. API keys and passwords belong in environment variables." : "Only the owner can change these settings."} />
        <ActionForm action={saveIntegrationSettings} className="space-y-4 px-5 py-4">
          <fieldset disabled={!isOwner} className="grid gap-4 sm:grid-cols-2">
            <Field label="Search Console property" htmlFor="search_console_property" hint="sc-domain:example.com or https://example.com/">
              <Input id="search_console_property" name="search_console_property" defaultValue={property} maxLength={200} placeholder="sc-domain:heyjohnry.com" />
            </Field>
            <Field label="Email provider" htmlFor="email_provider" hint="Which provider lead notifications are expected to use.">
              <Select id="email_provider" name="email_provider" defaultValue={integrations.email_provider ?? "smtp"}>
                <option value="smtp">SMTP</option>
                <option value="resend">Resend</option>
                <option value="none">None (no emails)</option>
              </Select>
            </Field>
          </fieldset>
          {isOwner ? (
            <SubmitButton size="sm" pendingLabel="Saving…">
              Save settings
            </SubmitButton>
          ) : (
            <Notice tone="info">Ask the owner to update integration settings.</Notice>
          )}
        </ActionForm>
      </Card>
    </>
  );
}
