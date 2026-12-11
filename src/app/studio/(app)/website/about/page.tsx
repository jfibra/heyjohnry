import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/studio/auth";
import { withDefaults } from "@/lib/content/defaults";
import { formatDateTime } from "@/lib/studio/format";
import { StudioIcon } from "@/components/studio/icons";
import { ButtonLink, Card, Notice, PageHeader, Section } from "@/components/studio/ui/primitives";
import { Field, FormGrid, Input, Textarea } from "@/components/studio/ui/fields";
import { ActionForm, FieldError, ListInput, SubmitButton } from "@/components/studio/ui/forms";
import { ImageUpload } from "@/components/studio/ui/media";
import { RepeaterInput } from "@/components/studio/cms/site/inputs";
import { ICON_OPTIONS } from "@/components/studio/cms/site/options";
import { saveAbout } from "./actions";

export const metadata: Metadata = { title: "About page" };

export default async function AboutEditorPage() {
  const { supabase } = await requireAdmin();
  const { data: row, error } = await supabase.from("site_settings").select("value, updated_at").eq("key", "about").maybeSingle();
  if (error) throw new Error(`About settings could not be loaded: ${error.message}`);
  const s = withDefaults("about", row?.value);

  return (
    <>
      <PageHeader
        title="About page"
        description="Banner, biography, profile photo and engineering principles shown on /about."
        breadcrumbs={[{ label: "Website" }, { label: "About" }]}
        actions={
          <>
            <ButtonLink href="/studio/website/skills" size="sm">
              <StudioIcon name="Award" className="h-4 w-4" /> Skills & experience
            </ButtonLink>
            <ButtonLink href="/about" target="_blank" rel="noopener noreferrer" size="sm">
              <StudioIcon name="ExternalLink" className="h-4 w-4" /> Preview on site
            </ButtonLink>
          </>
        }
      />

      {!row && (
        <Notice tone="info" className="mb-4" title="Showing the built-in About content">
          Nothing has been saved from Studio yet. Saving stores it in the database and the website switches to it immediately.
        </Notice>
      )}

      <ActionForm action={saveAbout}>
        <Card className="px-5">
          <Section title="Banner" description="Subtitle under the “ABOUT ME” page banner.">
            <Field label="Banner subtitle" htmlFor="banner_subtitle" required>
              <Textarea id="banner_subtitle" name="banner_subtitle" defaultValue={s.banner_subtitle} rows={2} maxLength={300} required />
              <FieldError name="banner_subtitle" />
            </Field>
          </Section>

          <Section
            title="Introduction"
            description={
              <>
                Wrap words in <code className="rounded bg-zinc-100 px-1">**double asterisks**</code> to highlight them in white. Without any, the location
                in the first paragraph is highlighted automatically.
              </>
            }
          >
            <FormGrid>
              <Field label="Eyebrow" htmlFor="eyebrow" required>
                <Input id="eyebrow" name="eyebrow" defaultValue={s.eyebrow} maxLength={60} required />
                <FieldError name="eyebrow" />
              </Field>
              <Field label="Availability label" htmlFor="availability_label" required hint="The pulsing crimson pill.">
                <Input id="availability_label" name="availability_label" defaultValue={s.availability_label} maxLength={80} required />
                <FieldError name="availability_label" />
              </Field>
            </FormGrid>
            <Field label="Headline" htmlFor="headline" required>
              <Input id="headline" name="headline" defaultValue={s.headline} maxLength={160} required />
              <FieldError name="headline" />
            </Field>
            <div className="space-y-1.5">
              <span className="block text-[13px] font-medium text-zinc-800">Biography paragraphs</span>
              <ListInput name="biography" defaultValue={s.biography} multiline addLabel="Add paragraph" placeholder="Write a paragraph…" />
              <FieldError name="biography" />
            </div>
          </Section>

          <Section title="Profile photo" description="Portrait card beside the introduction.">
            <div className="grid gap-4 sm:grid-cols-[220px_1fr]">
              <div className="space-y-1.5">
                <ImageUpload name="profile_image" defaultValue={s.profile_image} folder="about" label="Profile photo" aspect="square" />
                <FieldError name="profile_image" />
              </div>
              <Field label="Caption" htmlFor="profile_image_caption" required hint="Shown under your name on the photo.">
                <Input id="profile_image_caption" name="profile_image_caption" defaultValue={s.profile_image_caption} maxLength={120} required />
                <FieldError name="profile_image_caption" />
              </Field>
            </div>
          </Section>

          <Section title="Engineering principles" description="Cards in the “Core principles” section.">
            <RepeaterInput
              name="principles"
              itemLabel="Principle"
              addLabel="Add principle"
              max={6}
              min={1}
              defaultValue={s.principles}
              fields={[
                { key: "title", label: "Title" },
                { key: "icon", label: "Icon", type: "select", options: ICON_OPTIONS },
                { key: "description", label: "Description", type: "textarea" },
              ]}
            />
            <FieldError name="principles" />
          </Section>

          <Section title="Skills & experience" description="Skill groups and the experience timeline are managed separately.">
            <p className="text-sm text-zinc-600">
              Edit skill groups (placement “About page” or “Both”) and the career timeline in{" "}
              <Link href="/studio/website/skills" className="font-medium text-[#e40a2d] hover:underline">
                Skills & Experience
              </Link>
              .
            </p>
          </Section>
        </Card>

        <div className="sticky bottom-0 z-10 -mx-4 mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 bg-white/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
          <p className="text-xs text-zinc-500">{row?.updated_at ? `Last saved ${formatDateTime(row.updated_at)}` : "Not saved from Studio yet"}</p>
          <SubmitButton pendingLabel="Saving…">Save About page</SubmitButton>
        </div>
      </ActionForm>
    </>
  );
}
