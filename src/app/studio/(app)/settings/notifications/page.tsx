import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/studio/auth";
import { readSetting } from "@/lib/settings/server";
import { isMailConfigured } from "@/lib/mail";
import { Card, CardHeader, Notice, PageHeader, Section } from "@/components/studio/ui/primitives";
import { ActionForm, FieldError, SubmitButton } from "@/components/studio/ui/forms";
import { Checkbox, Field, FormGrid, Input } from "@/components/studio/ui/fields";
import { SettingsTabs } from "@/components/studio/system/SettingsTabs";
import { saveNotificationSettings } from "../actions";

export const metadata: Metadata = { title: "Notification settings" };

export default async function NotificationSettingsPage() {
  const { supabase, profile } = await requireAdmin();
  const settings = await readSetting("notifications", supabase);
  const mail = isMailConfigured();

  return (
    <>
      <PageHeader title="Settings" description="Site-wide configuration for the website and the Studio.">
        <SettingsTabs isOwner={profile.role === "owner"} />
      </PageHeader>

      <Card>
        <CardHeader
          title="Notifications"
          description={
            <>
              Site-wide rules for alerts and emails. Each administrator can still mute individual alert types on the{" "}
              <Link href="/studio/notifications" className="underline hover:text-zinc-900">
                Notifications
              </Link>{" "}
              page.
            </>
          }
        />
        <ActionForm action={saveNotificationSettings} className="px-5">
          <Section title="New leads" description="When someone submits the contact form.">
            <Checkbox name="email_on_new_lead" defaultChecked={settings.email_on_new_lead} label="Email me about every new lead" />
            <Field label="Lead email recipient" htmlFor="lead_email_recipient" required>
              <Input id="lead_email_recipient" name="lead_email_recipient" type="email" defaultValue={settings.lead_email_recipient} maxLength={200} required />
              <FieldError name="lead_email_recipient" />
            </Field>
            {!mail && (
              <Notice tone="warning" title="Email is not configured">
                SMTP_PASSWORD is missing, so lead emails cannot be sent. In-Studio notifications still work.
              </Notice>
            )}
          </Section>
          <Section title="Reminders" description="Created by the nightly job (02:00 Manila time).">
            <FormGrid>
              <Field label="Project deadline warning (days ahead)" htmlFor="deadline_days_ahead" hint="0–30. Overdue deadlines are always flagged.">
                <Input id="deadline_days_ahead" name="deadline_days_ahead" type="number" min={0} max={30} step={1} defaultValue={settings.deadline_days_ahead} required />
                <FieldError name="deadline_days_ahead" />
              </Field>
            </FormGrid>
            <Checkbox name="follow_up_reminders" defaultChecked={settings.follow_up_reminders} label="Follow-up reminders" description="Follow-ups and lead follow-up dates due within a day. Deadline and overdue-payment alerts are always sent." />
            <Checkbox
              name="analytics_milestones"
              defaultChecked={settings.analytics_milestones}
              label="Analytics milestones"
              description="Tell administrators when a day sets a new page-view record (checked nightly)."
            />
          </Section>
          <div className="border-t border-zinc-100 py-4">
            <SubmitButton size="sm" pendingLabel="Saving…">
              Save notification settings
            </SubmitButton>
          </div>
        </ActionForm>
      </Card>
    </>
  );
}
