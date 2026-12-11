import type { Metadata } from "next";
import { requireAdmin } from "@/lib/studio/auth";
import { readSetting } from "@/lib/settings/server";
import { DEFAULT_TZ } from "@/lib/studio/date-range";
import { StudioIcon } from "@/components/studio/icons";
import { Card, CardBody, CardHeader, PageHeader, Section } from "@/components/studio/ui/primitives";
import { ActionButton, ActionForm, FieldError, SubmitButton } from "@/components/studio/ui/forms";
import { Checkbox, Field, FormGrid, Input, Select } from "@/components/studio/ui/fields";
import { SettingsTabs } from "@/components/studio/system/SettingsTabs";
import { purgeAnalyticsNow, saveAnalyticsSettings } from "../actions";

export const metadata: Metadata = { title: "Analytics settings" };

const CONSENT_MODES = [
  { value: "off", label: "Off", description: "No notice. Anonymous measurement runs for every visitor (except those who opted out earlier)." },
  { value: "notice", label: "Notice", description: "A short notice explains analytics with a decline option; measurement runs until the visitor declines." },
  { value: "opt_in", label: "Opt-in", description: "Nothing is recorded until the visitor accepts. Strictest; expect much lower numbers." },
] as const;

function timeZones(current: string): string[] {
  let zones: string[] = [];
  try {
    zones = Intl.supportedValuesOf("timeZone");
  } catch {
    zones = [DEFAULT_TZ, "UTC"];
  }
  return zones.includes(current) ? zones : [current, ...zones];
}

export default async function AnalyticsSettingsPage() {
  const { supabase, profile } = await requireAdmin();
  const settings = await readSetting("analytics", supabase);
  const isOwner = profile.role === "owner";

  return (
    <>
      <PageHeader title="Settings" description="Site-wide configuration for the website and the Studio.">
        <SettingsTabs isOwner={isOwner} />
      </PageHeader>

      <div className="space-y-6">
        <Card>
          <CardHeader title="First-party analytics" description="Self-hosted measurement without third-party cookies. No IP addresses, form contents or tool inputs are stored." />
          <ActionForm action={saveAnalyticsSettings} className="px-5">
            <Section title="Collection">
              <Checkbox name="enabled" defaultChecked={settings.enabled} label="Collect analytics on the public website" description="When off, the tracker does not run at all." />
              <Checkbox
                name="exclude_studio_browsers"
                defaultChecked={settings.exclude_studio_browsers}
                label="Exclude browsers that have opened the Studio"
                description="Keeps your own visits out of the reports."
              />
            </Section>
            <Section title="Consent" description="How visitors are asked before measurement.">
              <fieldset className="space-y-3">
                <legend className="sr-only">Consent mode</legend>
                {CONSENT_MODES.map((mode) => (
                  <label key={mode.value} className="flex cursor-pointer items-start gap-3 rounded-lg border border-zinc-200 px-3 py-2.5 has-[:checked]:border-zinc-900 has-[:checked]:bg-zinc-50">
                    <input type="radio" name="consent_mode" value={mode.value} defaultChecked={settings.consent_mode === mode.value} className="mt-0.5 h-4 w-4 accent-[#e40a2d]" />
                    <span>
                      <span className="block text-sm font-medium text-zinc-900">{mode.label}</span>
                      <span className="block text-xs text-zinc-500">{mode.description}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
              <FieldError name="consent_mode" />
              <Checkbox
                name="respect_gpc"
                defaultChecked={settings.respect_gpc}
                label="Respect Global Privacy Control and Do Not Track"
                description="Browsers sending these signals are not measured (in Off and Notice modes)."
              />
            </Section>
            <Section title="Data" description="Raw visits are deleted after the retention window; daily totals are kept.">
              <FormGrid>
                <Field label="Raw data retention (days)" htmlFor="raw_retention_days" hint="30–1095 days. Applied nightly.">
                  <Input id="raw_retention_days" name="raw_retention_days" type="number" min={30} max={1095} step={1} defaultValue={settings.raw_retention_days} required />
                  <FieldError name="raw_retention_days" />
                </Field>
                <Field label="Live visitors window (minutes)" htmlFor="live_window_minutes" hint="How recent activity must be to count as live.">
                  <Input id="live_window_minutes" name="live_window_minutes" type="number" min={1} max={60} step={1} defaultValue={settings.live_window_minutes} required />
                  <FieldError name="live_window_minutes" />
                </Field>
                <Field label="Reporting time zone" htmlFor="timezone" hint="Day boundaries for daily totals and the nightly roll-up.">
                  <Select id="timezone" name="timezone" defaultValue={settings.timezone || DEFAULT_TZ}>
                    {timeZones(settings.timezone || DEFAULT_TZ).map((tz) => (
                      <option key={tz} value={tz}>
                        {tz.replace(/_/g, " ")}
                      </option>
                    ))}
                  </Select>
                  <FieldError name="timezone" />
                </Field>
              </FormGrid>
            </Section>
            <div className="border-t border-zinc-100 py-4">
              <SubmitButton size="sm" pendingLabel="Saving…">
                Save analytics settings
              </SubmitButton>
            </div>
          </ActionForm>
        </Card>

        <Card>
          <CardHeader title="Apply retention now" description="Normally runs every night. Days about to be deleted are rolled up into daily totals first." />
          <CardBody className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[13px] text-zinc-600">
              Permanently deletes raw sessions, page views and events older than <strong className="tabular-nums">{settings.raw_retention_days} days</strong>.
            </p>
            {isOwner ? (
              <ActionButton
                action={purgeAnalyticsNow}
                confirm={`Permanently delete raw analytics older than ${settings.raw_retention_days} days? Daily totals are kept.`}
                variant="danger"
                size="sm"
              >
                <StudioIcon name="Trash2" className="h-4 w-4" /> Purge now
              </ActionButton>
            ) : (
              <p className="text-xs text-zinc-500">Only the owner can purge data.</p>
            )}
          </CardBody>
        </Card>
      </div>
    </>
  );
}
