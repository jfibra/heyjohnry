import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/studio/auth";
import { readSetting } from "@/lib/settings/server";
import { envStatus } from "@/lib/studio/queries/system";
import { Card, CardHeader, Notice, PageHeader, Section } from "@/components/studio/ui/primitives";
import { ActionForm, FieldError, SubmitButton } from "@/components/studio/ui/forms";
import { Checkbox, Field, FormGrid, Input } from "@/components/studio/ui/fields";
import { SettingsTabs } from "@/components/studio/system/SettingsTabs";
import { saveMonitoringSettings } from "../actions";

export const metadata: Metadata = { title: "Monitoring settings" };

export default async function MonitoringSettingsPage() {
  const { supabase, profile } = await requireAdmin();
  const settings = await readSetting("monitoring", supabase);
  const { cronSecretConfigured } = envStatus();

  return (
    <>
      <PageHeader title="Settings" description="Site-wide configuration for the website and the Studio.">
        <SettingsTabs isOwner={profile.role === "owner"} />
      </PageHeader>

      <Card>
        <CardHeader
          title="Website monitoring"
          description={
            <>
              Uptime checks, response-time thresholds and down alerts. Results appear in{" "}
              <Link href="/studio/developer/health" className="underline hover:text-zinc-900">
                Website Health
              </Link>
              .
            </>
          }
        />
        <ActionForm action={saveMonitoringSettings} className="px-5">
          <Section title="Uptime" description="The scheduled health job requests this URL with a 10-second timeout.">
            <Checkbox name="uptime_enabled" defaultChecked={settings.uptime_enabled} label="Run scheduled uptime checks" />
            <FormGrid>
              <Field label="Target URL" htmlFor="target_url" required hint="Also used as the starting point for the nightly broken-link scan.">
                <Input id="target_url" name="target_url" type="url" defaultValue={settings.target_url} maxLength={300} required placeholder="https://heyjohnry.com" />
                <FieldError name="target_url" />
              </Field>
              <Field label="Slow response threshold (ms)" htmlFor="slow_response_ms" hint="200–30,000. Slower responses are marked Degraded.">
                <Input id="slow_response_ms" name="slow_response_ms" type="number" min={200} max={30000} step={100} defaultValue={settings.slow_response_ms} required />
                <FieldError name="slow_response_ms" />
              </Field>
            </FormGrid>
          </Section>
          <Section title="Alerts">
            <Checkbox
              name="alert_on_down"
              defaultChecked={settings.alert_on_down}
              label="Alert all administrators when the website goes down"
              description="Sent once when a check fails after a healthy one (at most hourly), plus a notice when it recovers."
            />
          </Section>
          {!cronSecretConfigured && (
            <Notice tone="warning" className="mb-4" title="Scheduler not configured">
              Set CRON_SECRET so scheduled checks can run. Manual checks from Website Health still work.
            </Notice>
          )}
          <div className="border-t border-zinc-100 py-4">
            <SubmitButton size="sm" pendingLabel="Saving…">
              Save monitoring settings
            </SubmitButton>
          </div>
        </ActionForm>
      </Card>
    </>
  );
}
