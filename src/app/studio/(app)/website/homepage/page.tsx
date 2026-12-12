import type { Metadata } from "next";
import { requireAdmin } from "@/lib/studio/auth";
import { withDefaults } from "@/lib/content/defaults";
import { formatDateTime } from "@/lib/studio/format";
import type { HomepageSettings } from "@/lib/studio/types";
import { loadProjectOptions } from "@/lib/studio/queries/cms-site";
import { StudioIcon } from "@/components/studio/icons";
import { ButtonLink, Card, Notice, PageHeader, Section } from "@/components/studio/ui/primitives";
import { Checkbox, Field, FormGrid, Input, Textarea } from "@/components/studio/ui/fields";
import { ActionForm, FieldError, ListInput, SubmitButton } from "@/components/studio/ui/forms";
import { ImageUpload } from "@/components/studio/ui/media";
import { OrderedPicker, RepeaterInput } from "@/components/studio/cms/site/inputs";
import { HOME_SECTIONS, ICON_OPTIONS } from "@/components/studio/cms/site/options";
import { saveHomepage } from "./actions";

export const metadata: Metadata = { title: "Homepage" };

type HomepageDoc = HomepageSettings & { hidden_sections?: string[] };

export default async function HomepageEditorPage() {
  const { supabase } = await requireAdmin();
  const [{ data: row, error }, projects] = await Promise.all([
    supabase.from("site_settings").select("value, updated_at").eq("key", "homepage").maybeSingle(),
    loadProjectOptions(supabase),
  ]);
  if (error) throw new Error(`Homepage settings could not be loaded: ${error.message}`);
  const s = withDefaults("homepage", row?.value) as HomepageDoc;
  const hidden = new Set(s.hidden_sections ?? []);

  return (
    <>
      <PageHeader
        title="Homepage"
        description="Hero, marquee, about block, stats, service highlights, featured projects and section visibility for heyjohnry.com."
        breadcrumbs={[{ label: "Website" }, { label: "Homepage" }]}
        actions={
          <ButtonLink href="/" target="_blank" rel="noopener noreferrer" size="sm">
            <StudioIcon name="ExternalLink" className="h-4 w-4" /> Preview on site
          </ButtonLink>
        }
      />

      {!row && (
        <Notice tone="info" className="mb-4" title="Showing the built-in homepage content">
          Nothing has been saved from Studio yet. Saving this form stores it in the database and the website switches to it immediately.
        </Notice>
      )}

      <ActionForm action={saveHomepage}>
        <Card className="px-5">
          <Section title="Hero" description="The first screen visitors see. The portrait is the largest element on the page — use a compressed JPEG/WebP.">
            <FormGrid>
              <Field label="Badge" htmlFor="hero_badge" required>
                <Input id="hero_badge" name="hero_badge" defaultValue={s.hero_badge} maxLength={60} required />
                <FieldError name="hero_badge" />
              </Field>
              <Field label="Location label" htmlFor="hero_location_label" required hint="Shown on the portrait overlay.">
                <Input id="hero_location_label" name="hero_location_label" defaultValue={s.hero_location_label} maxLength={80} required />
                <FieldError name="hero_location_label" />
              </Field>
              <Field label="Name / title" htmlFor="hero_title" required hint="Not shown: the homepage H1 is set in code (src/data/seoKeywords.ts) for SEO.">
                <Input id="hero_title" name="hero_title" defaultValue={s.hero_title} maxLength={80} required />
                <FieldError name="hero_title" />
              </Field>
              <Field label="Role" htmlFor="hero_role" required hint="Not shown: the homepage H1 is set in code (src/data/seoKeywords.ts) for SEO.">
                <Input id="hero_role" name="hero_role" defaultValue={s.hero_role} maxLength={80} required />
                <FieldError name="hero_role" />
              </Field>
            </FormGrid>
            <Field label="Introduction" htmlFor="hero_description" required>
              <Textarea id="hero_description" name="hero_description" defaultValue={s.hero_description} rows={3} maxLength={600} required />
              <FieldError name="hero_description" />
            </Field>
            <div className="grid gap-4 sm:grid-cols-[220px_1fr]">
              <div className="space-y-1.5">
                <span className="block text-[13px] font-medium text-zinc-800">Portrait</span>
                <ImageUpload name="hero_image" defaultValue={s.hero_image} folder="homepage" label="Hero portrait" aspect="square" />
                <FieldError name="hero_image" />
              </div>
              <Field label="Portrait alt text" htmlFor="hero_image_alt" required hint="Describe the photo for screen readers and search engines.">
                <Input id="hero_image_alt" name="hero_image_alt" defaultValue={s.hero_image_alt} maxLength={160} required />
                <FieldError name="hero_image_alt" />
              </Field>
            </div>
          </Section>

          <Section title="Calls to action" description="The two pill buttons under the introduction.">
            <FormGrid>
              <Field label="Primary label" htmlFor="cta_primary_label" required>
                <Input id="cta_primary_label" name="cta_primary_label" defaultValue={s.cta_primary.label} maxLength={40} required />
                <FieldError name="cta_primary_label" />
              </Field>
              <Field label="Primary link" htmlFor="cta_primary_href" required hint="A site path like /contact or a full URL.">
                <Input id="cta_primary_href" name="cta_primary_href" defaultValue={s.cta_primary.href} required />
                <FieldError name="cta_primary_href" />
              </Field>
              <Field label="Secondary label" htmlFor="cta_secondary_label" required>
                <Input id="cta_secondary_label" name="cta_secondary_label" defaultValue={s.cta_secondary.label} maxLength={40} required />
                <FieldError name="cta_secondary_label" />
              </Field>
              <Field label="Secondary link" htmlFor="cta_secondary_href" required>
                <Input id="cta_secondary_href" name="cta_secondary_href" defaultValue={s.cta_secondary.href} required />
                <FieldError name="cta_secondary_href" />
              </Field>
            </FormGrid>
          </Section>

          <Section title="Marquee" description="Words scrolling across the crimson ticker, in order.">
            <ListInput name="marquee_items" defaultValue={s.marquee_items} placeholder="e.g. NEXT.JS 16" addLabel="Add marquee item" />
            <FieldError name="marquee_items" />
          </Section>

          <Section title="About block" description="The “Who am I?” section with its personal details grid.">
            <FormGrid>
              <Field label="Eyebrow" htmlFor="about_eyebrow" required>
                <Input id="about_eyebrow" name="about_eyebrow" defaultValue={s.about_eyebrow} maxLength={60} required />
                <FieldError name="about_eyebrow" />
              </Field>
              <Field label="Heading" htmlFor="about_title" required>
                <Input id="about_title" name="about_title" defaultValue={s.about_title} maxLength={120} required />
                <FieldError name="about_title" />
              </Field>
            </FormGrid>
            <Field label="Lead paragraph" htmlFor="about_description" required>
              <Textarea id="about_description" name="about_description" defaultValue={s.about_description} rows={3} maxLength={600} required />
              <FieldError name="about_description" />
            </Field>
            <Field label="Body" htmlFor="about_body" required>
              <Textarea id="about_body" name="about_body" defaultValue={s.about_body} rows={3} maxLength={2000} required />
              <FieldError name="about_body" />
            </Field>
            <div className="space-y-1.5">
              <span className="block text-[13px] font-medium text-zinc-800">Personal details</span>
              <RepeaterInput
                name="personal_info"
                itemLabel="Detail"
                addLabel="Add detail"
                max={16}
                min={1}
                defaultValue={s.personal_info}
                fields={[
                  { key: "label", label: "Label", placeholder: "Location" },
                  { key: "value", label: "Value", placeholder: "Cebu, Philippines" },
                ]}
              />
              <FieldError name="personal_info" />
            </div>
          </Section>

          <Section title="Stats" description="Three animated counters next to the about block (the layout has three slots).">
            <RepeaterInput
              name="stats"
              itemLabel="Stat"
              addLabel="Add stat"
              max={3}
              min={1}
              defaultValue={s.stats}
              fields={[
                { key: "value", label: "Number", type: "number", placeholder: "30" },
                { key: "suffix", label: "Suffix", placeholder: "+" },
                { key: "label", label: "Label", placeholder: "Projects Completed", wide: true },
              ]}
            />
            <FieldError name="stats" />
          </Section>

          <Section title="Service highlights" description="Cards in the services section. Full service pages are edited under Website → Services.">
            <RepeaterInput
              name="service_highlights"
              itemLabel="Highlight"
              addLabel="Add highlight"
              max={6}
              min={1}
              defaultValue={s.service_highlights}
              fields={[
                { key: "title", label: "Title" },
                { key: "icon", label: "Icon", type: "select", options: ICON_OPTIONS },
                { key: "href", label: "Link", placeholder: "/services", wide: true },
                { key: "description", label: "Description", type: "textarea" },
              ]}
            />
            <FieldError name="service_highlights" />
          </Section>

          <Section title="Engineering highlights" description="Right-hand column of the resume section. Work experience comes from Skills & Experience.">
            <RepeaterInput
              name="capability_milestones"
              itemLabel="Highlight"
              addLabel="Add highlight"
              max={8}
              min={1}
              defaultValue={s.capability_milestones}
              fields={[
                { key: "title", label: "Title" },
                { key: "subtitle", label: "Subtitle" },
                { key: "description", label: "Description", type: "textarea" },
              ]}
            />
            <FieldError name="capability_milestones" />
          </Section>

          <Section title="Clients & platforms" description="Names in the crimson band (shown six per row on desktop).">
            <ListInput name="client_platforms" defaultValue={s.client_platforms} placeholder="e.g. PEPTIDE PUNCH" addLabel="Add client" />
            <FieldError name="client_platforms" />
          </Section>

          <Section
            title="Featured projects"
            description="Projects in the homepage carousel, in this order. Leave empty to show every published project in portfolio order."
          >
            <OrderedPicker
              name="featured_project_slugs"
              defaultValue={s.featured_project_slugs}
              addLabel="Add a project…"
              emptyLabel="Showing all published projects in portfolio order."
              options={projects.map((p) => ({ value: p.slug, label: p.title, hint: p.status === "draft" ? "draft — hidden until published" : undefined }))}
            />
            <FieldError name="featured_project_slugs" />
          </Section>

          <Section title="Sections" description="Untick a section to hide it from the homepage. The hero is always shown.">
            <div className="grid gap-3 sm:grid-cols-2">
              {HOME_SECTIONS.map((section) => (
                <Checkbox key={section.key} name="visible_sections" value={section.key} label={section.label} defaultChecked={!hidden.has(section.key)} />
              ))}
            </div>
          </Section>
        </Card>

        <div className="sticky bottom-0 z-10 -mx-4 mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 bg-white/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
          <p className="text-xs text-zinc-500">{row?.updated_at ? `Last saved ${formatDateTime(row.updated_at)}` : "Not saved from Studio yet"}</p>
          <SubmitButton pendingLabel="Saving…">Save homepage</SubmitButton>
        </div>
      </ActionForm>
    </>
  );
}
