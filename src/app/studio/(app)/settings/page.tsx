import type { Metadata } from "next";
import { requireAdmin } from "@/lib/studio/auth";
import { readSetting } from "@/lib/settings/server";
import { Card, CardHeader, Notice, PageHeader, Section } from "@/components/studio/ui/primitives";
import { ActionForm, FieldError, ListInput, SubmitButton, TagInput } from "@/components/studio/ui/forms";
import { Checkbox, Field, FormGrid, Input, Textarea } from "@/components/studio/ui/fields";
import { ImageUpload } from "@/components/studio/ui/media";
import { SettingsTabs } from "@/components/studio/system/SettingsTabs";
import { saveBusinessSettings, saveProfileSettings } from "./actions";
import { PHONE } from "@/lib/contact";

export const metadata: Metadata = { title: "Settings" };

const SOCIALS = [
  { key: "linkedin", label: "LinkedIn" },
  { key: "twitter", label: "X / Twitter" },
  { key: "facebook", label: "Facebook" },
  { key: "instagram", label: "Instagram" },
  { key: "youtube", label: "YouTube" },
] as const;

export default async function GeneralSettingsPage() {
  const { supabase, profile: admin } = await requireAdmin();
  const [profile, business] = await Promise.all([readSetting("profile", supabase), readSetting("business", supabase)]);

  return (
    <>
      <PageHeader title="Settings" description="Site-wide configuration for the website and the Studio.">
        <SettingsTabs isOwner={admin.role === "owner"} />
      </PageHeader>

      <Notice tone="info" className="mb-6">
        These details appear on the public website, in its structured data (JSON-LD) for search engines, and in lead notification emails. Changes go live
        immediately.
      </Notice>

      <div className="space-y-6">
        <Card>
          <CardHeader title="Public profile" description="Who you are on the website." />
          <ActionForm action={saveProfileSettings} className="px-5">
            <Section title="Identity" description="Name and title used in the header, footer and author markup.">
              <FormGrid>
                <Field label="Full name" htmlFor="full_name" required>
                  <Input id="full_name" name="full_name" defaultValue={profile.full_name} maxLength={120} required />
                  <FieldError name="full_name" />
                </Field>
                <Field label="Brand / business name" htmlFor="brand_name" required>
                  <Input id="brand_name" name="brand_name" defaultValue={profile.brand_name} maxLength={80} required />
                  <FieldError name="brand_name" />
                </Field>
                <Field label="Professional title" htmlFor="professional_title">
                  <Input id="professional_title" name="professional_title" defaultValue={profile.professional_title} maxLength={120} />
                </Field>
                <Field label="Tagline" htmlFor="tagline">
                  <Input id="tagline" name="tagline" defaultValue={profile.tagline} maxLength={200} />
                </Field>
              </FormGrid>
              <Field label="Short bio" htmlFor="bio" hint="Used as the default site description.">
                <Textarea id="bio" name="bio" defaultValue={profile.bio} maxLength={1000} rows={3} />
                <FieldError name="bio" />
              </Field>
            </Section>
            <Section title="Contact" description="Shown on the contact page and used in Person / Organization markup.">
              <FormGrid>
                <Field label="Email" htmlFor="email" required>
                  <Input id="email" name="email" type="email" defaultValue={profile.email} maxLength={200} required />
                  <FieldError name="email" />
                </Field>
                <Field label="Location" htmlFor="location">
                  <Input id="location" name="location" defaultValue={profile.location} maxLength={120} />
                </Field>
                <Field label="Phone (display)" htmlFor="phone" hint={`e.g. ${PHONE.display}`}>
                  <Input id="phone" name="phone" type="tel" defaultValue={profile.phone} maxLength={40} />
                  <FieldError name="phone" />
                </Field>
                <Field label="Phone (dialable)" htmlFor="phone_raw" hint="Digits only, used for tel: links.">
                  <Input id="phone_raw" name="phone_raw" inputMode="tel" defaultValue={profile.phone_raw} maxLength={24} />
                  <FieldError name="phone_raw" />
                </Field>
              </FormGrid>
            </Section>
            <Section title="Photo" description="Default profile image for author markup and sharing.">
              <div className="max-w-[220px]">
                <ImageUpload name="avatar_url" defaultValue={profile.avatar_url} folder="avatars" label="Profile image" aspect="square" />
                <FieldError name="avatar_url" />
              </div>
            </Section>
            <Section title="Social profiles" description="Full https:// links. Leave empty to hide.">
              <FormGrid>
                {SOCIALS.map((s) => (
                  <Field key={s.key} label={s.label} htmlFor={`socials_${s.key}`}>
                    <Input id={`socials_${s.key}`} name={`socials_${s.key}`} type="url" defaultValue={profile.socials?.[s.key] ?? ""} maxLength={300} placeholder="https://" />
                  </Field>
                ))}
              </FormGrid>
              <FieldError name="socials" />
            </Section>
            <div className="border-t border-zinc-100 py-4">
              <SubmitButton size="sm" pendingLabel="Saving…">
                Save public profile
              </SubmitButton>
            </div>
          </ActionForm>
        </Card>

        <Card>
          <CardHeader title="Business" description="Availability, contact-form options and currency." />
          <ActionForm action={saveBusinessSettings} className="px-5">
            <Section title="Availability" description="Controls the “available for hire” badge.">
              <Checkbox name="available_for_hire" defaultChecked={business.available_for_hire} label="Available for new projects" />
              <Field label="Availability text" htmlFor="availability_text">
                <Input id="availability_text" name="availability_text" defaultValue={business.availability_text} maxLength={200} />
              </Field>
            </Section>
            <Section title="Contact form options" description="Choices visitors pick from on the contact form.">
              <Field label="Project types" htmlFor="preferred_project_types">
                <TagInput id="preferred_project_types" name="preferred_project_types" defaultValue={business.preferred_project_types} max={20} />
                <FieldError name="preferred_project_types" />
              </Field>
              <Field label="Budget options">
                <ListInput name="budget_options" defaultValue={business.budget_options} addLabel="Add budget option" />
                <FieldError name="budget_options" />
              </Field>
              <Field label="Timeline options">
                <ListInput name="timeline_options" defaultValue={business.timeline_options} addLabel="Add timeline option" />
                <FieldError name="timeline_options" />
              </Field>
            </Section>
            <Section title="Business details" description="Public contact details and the default currency for leads, proposals and projects.">
              <FormGrid>
                <Field label="Default currency" htmlFor="default_currency" hint="ISO code, e.g. USD or PHP.">
                  <Input id="default_currency" name="default_currency" defaultValue={business.default_currency} maxLength={3} className="uppercase" required />
                  <FieldError name="default_currency" />
                </Field>
                <Field label="Business location" htmlFor="business_location">
                  <Input id="business_location" name="location" defaultValue={business.location} maxLength={120} />
                </Field>
                <Field label="Public email" htmlFor="public_email">
                  <Input id="public_email" name="public_email" type="email" defaultValue={business.public_email} maxLength={200} />
                  <FieldError name="public_email" />
                </Field>
                <Field label="Public phone" htmlFor="public_phone">
                  <Input id="public_phone" name="public_phone" type="tel" defaultValue={business.public_phone} maxLength={40} />
                  <FieldError name="public_phone" />
                </Field>
              </FormGrid>
            </Section>
            <div className="border-t border-zinc-100 py-4">
              <SubmitButton size="sm" pendingLabel="Saving…">
                Save business settings
              </SubmitButton>
            </div>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
