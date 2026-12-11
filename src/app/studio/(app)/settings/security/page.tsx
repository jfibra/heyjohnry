import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/studio/auth";
import { appOrigin } from "@/lib/studio/origin";
import { formatDateTime, timeAgo } from "@/lib/studio/format";
import { envStatus } from "@/lib/studio/queries/system";
import { signOutEverywhereAction } from "@/app/studio/actions";
import type { ActivityLog } from "@/lib/studio/types";
import { StudioIcon } from "@/components/studio/icons";
import { Badge, Card, CardBody, CardHeader, EmptyState, KeyValue, PageHeader } from "@/components/studio/ui/primitives";
import { SettingsTabs } from "@/components/studio/system/SettingsTabs";
import { StatusPill } from "@/components/studio/system/StatusPill";
import { ConfirmSubmit } from "@/components/studio/system/ConfirmSubmit";

export const metadata: Metadata = { title: "Security settings" };

const flag = (ok: boolean, missing = "Missing") => <StatusPill tone={ok ? "ok" : "warn"} label={ok ? "Configured" : missing} />;

export default async function SecuritySettingsPage() {
  const { supabase, profile } = await requireAdmin();
  const env = envStatus();
  const origin = await appOrigin();
  const { data: events } = await supabase
    .from("admin_activity_logs")
    .select("*")
    .or("action.like.auth.*,action.like.admin.*")
    .order("created_at", { ascending: false })
    .limit(12)
    .returns<ActivityLog[]>();
  const redirectUrls = [...new Set([`${origin}/studio/auth/confirm`, "https://heyjohnry.com/studio/auth/confirm", "http://localhost:3000/studio/auth/confirm"])];

  return (
    <>
      <PageHeader title="Settings" description="Site-wide configuration for the website and the Studio.">
        <SettingsTabs isOwner={profile.role === "owner"} />
      </PageHeader>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Access control" />
          <CardBody className="space-y-3 text-[13px] text-zinc-600">
            <p>
              Studio access is enforced by the <strong>administrator allowlist</strong> (<code>admin_profiles</code>), not by being able to sign in: this
              Supabase project&apos;s accounts are shared with another app, and only accounts with an active administrator entry can open the Studio.
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>Every page and every action re-checks the administrator on the server; database row-level security enforces it again.</li>
              <li>Only owners can manage administrators, integration settings and data purges.</li>
              <li>Sign-in is rate-limited (5 attempts per email and 10 per network every 15 minutes); password changes too.</li>
            </ul>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Passwords" />
          <CardBody className="space-y-3 text-[13px] text-zinc-600">
            <p>
              Studio passwords must be <strong>at least 12 characters</strong> and contain <strong>letters and at least one number</strong>. The same policy
              applies to password resets and to changes on the{" "}
              <Link href="/studio/profile" className="underline hover:text-zinc-900">
                Profile
              </Link>{" "}
              page, where the current password is re-checked first.
            </p>
            <p className="text-xs text-zinc-500">
              Project-wide Auth options such as leaked-password protection and multi-factor authentication also affect the other app on this Supabase project.
              Coordinate before changing them.
            </p>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Sessions" />
          <CardBody className="space-y-4 text-[13px] text-zinc-600">
            <p>
              Sessions are issued by Supabase Auth: access tokens are short-lived (about an hour) and refreshed automatically while the Studio is open;
              session lifetime and inactivity limits follow the project&apos;s Auth settings. Deactivating an administrator removes access on their next request.
            </p>
            <form action={signOutEverywhereAction}>
              <ConfirmSubmit confirm="Sign out of every device, including this one?" size="sm" variant="outline">
                <StudioIcon name="LogOut" className="h-4 w-4" /> Sign out of all devices
              </ConfirmSubmit>
            </form>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Sign-in links" description="Password-reset and invitation links land on /studio/auth/confirm." />
          <CardBody className="space-y-3 text-[13px] text-zinc-600">
            <p>Make sure these URLs are in the Supabase Auth redirect-URL allowlist (adding them is safe for the other app):</p>
            <ul className="space-y-1">
              {redirectUrls.map((url) => (
                <li key={url}>
                  <code className="break-all rounded bg-zinc-100 px-1.5 py-0.5 text-xs text-zinc-800">{url}</code>
                </li>
              ))}
            </ul>
            <p className="text-xs text-zinc-500">
              Reset links use the PKCE code flow: open them in the same browser that requested them. Invitation emails sent from the Studio use a single-use token and work in any
              browser.
            </p>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Server secrets" description="Values are never shown; only whether they are set." />
          <CardBody>
            <KeyValue
              items={[
                { label: "Supabase service-role key", value: flag(env.serviceRoleConfigured) },
                { label: "Cron secret", value: flag(env.cronSecretConfigured) },
                { label: "SMTP password", value: flag(env.smtpConfigured) },
                { label: "Public site URL", value: env.siteUrl ? <StatusPill tone="ok" label={env.siteUrl} /> : <StatusPill tone="warn" label="Not set (using default)" /> },
              ]}
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Recent security activity"
            description={
              <>
                Sign-ins, password changes and administrator changes.{" "}
                <Link href="/studio/developer/activity?action=auth" className="underline hover:text-zinc-900">
                  All activity
                </Link>
              </>
            }
          />
          {(events ?? []).length === 0 ? (
            <EmptyState icon="Shield" title="No security events yet" description="Sign-ins, sign-outs and administrator changes are recorded here." />
          ) : (
            <ul className="divide-y divide-zinc-100">
              {(events ?? []).map((e) => (
                <li key={e.id} className="flex items-start justify-between gap-3 px-5 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] text-zinc-800">{e.summary ?? e.action}</p>
                    <p className="flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-500">
                      <Badge>
                        <code>{e.action}</code>
                      </Badge>
                      <span className="truncate">{e.actor_email ?? "—"}</span>
                    </p>
                  </div>
                  <time dateTime={e.created_at} title={formatDateTime(e.created_at)} className="shrink-0 text-xs text-zinc-500">
                    {timeAgo(e.created_at)}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
