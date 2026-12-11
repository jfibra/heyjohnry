"use client";

import type { FormState } from "@/lib/studio/form-state";
import type { PortfolioProject } from "@/lib/studio/types";
import { Card, CardBody, CardHeader } from "@/components/studio/ui/primitives";
import { Checkbox, Field, FormGrid, Input, Select, Textarea } from "@/components/studio/ui/fields";
import { ActionForm, FieldError, ListInput, SubmitButton, TagInput } from "@/components/studio/ui/forms";
import { ImageUpload, MarkdownEditor } from "@/components/studio/ui/media";
import { TitleSlugFields } from "./TitleSlugFields";

/** Full editor for a portfolio project (create + edit). */
export function ProjectForm({
  project,
  categories,
  nextOrder,
  action,
}: {
  project: PortfolioProject | null;
  categories: string[];
  nextOrder: number;
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
}) {
  const p = project;
  return (
    <ActionForm action={action} className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      {p && <input type="hidden" name="id" value={p.id} />}

      <div className="min-w-0 space-y-6">
        <Card>
          <CardHeader title="Basics" description="Shown on the projects grid and at the top of the project page." />
          <CardBody className="space-y-4">
            <TitleSlugFields defaultTitle={p?.title} defaultSlug={p?.slug} urlPrefix="/projects/" />
            <FormGrid>
              <Field label="Tagline" htmlFor="project-tagline" hint="One line under the page banner.">
                <Input id="project-tagline" name="tagline" defaultValue={p?.tagline ?? ""} maxLength={300} />
                <FieldError name="tagline" />
              </Field>
              <Field label="Category" htmlFor="project-category" required hint="Used for the filter chips on /projects.">
                <Input id="project-category" name="category" list="project-categories" defaultValue={p?.category ?? ""} maxLength={80} required />
                <datalist id="project-categories">
                  {categories.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
                <FieldError name="category" />
              </Field>
            </FormGrid>
            <Field label="Short description" htmlFor="project-description" hint="Card summary (about 1–2 sentences).">
              <Textarea id="project-description" name="description" rows={3} defaultValue={p?.description ?? ""} maxLength={2000} />
              <FieldError name="description" />
            </Field>
            <Field label="Long description" htmlFor="project-long" hint="Intro paragraph on the project page. Falls back to the short description.">
              <Textarea id="project-long" name="long_description" rows={5} defaultValue={p?.long_description ?? ""} maxLength={10000} />
              <FieldError name="long_description" />
            </Field>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Challenge, solution & highlights" />
          <CardBody className="space-y-4">
            <FormGrid>
              <Field label="The engineering challenge" htmlFor="project-challenges">
                <Textarea id="project-challenges" name="challenges" rows={5} defaultValue={p?.challenges ?? ""} maxLength={5000} />
                <FieldError name="challenges" />
              </Field>
              <Field label="The technical solution" htmlFor="project-solutions">
                <Textarea id="project-solutions" name="solutions" rows={5} defaultValue={p?.solutions ?? ""} maxLength={5000} />
                <FieldError name="solutions" />
              </Field>
            </FormGrid>
            <div className="space-y-1.5">
              <p className="text-[13px] font-medium text-zinc-800">Key highlights / metrics</p>
              <ListInput name="metrics" defaultValue={p?.metrics ?? []} placeholder="e.g. 5 counties served" addLabel="Add highlight" />
              <FieldError name="metrics" />
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Case study" description="Optional long-form write-up in Markdown, shown on the project page." />
          <CardBody>
            <MarkdownEditor id="project-case-study" name="case_study" defaultValue={p?.case_study ?? ""} rows={16} />
            <FieldError name="case_study" />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Client & links" />
          <CardBody>
            <FormGrid>
              <Field label="Client name" htmlFor="project-client">
                <Input id="project-client" name="client_name" defaultValue={p?.client_name ?? ""} maxLength={160} />
                <FieldError name="client_name" />
              </Field>
              <Field label="Client location" htmlFor="project-location">
                <Input id="project-location" name="client_location" defaultValue={p?.client_location ?? ""} maxLength={160} />
                <FieldError name="client_location" />
              </Field>
              <Field label="Live URL" htmlFor="project-live">
                <Input id="project-live" name="live_url" type="url" inputMode="url" placeholder="https://" defaultValue={p?.live_url ?? ""} />
                <FieldError name="live_url" />
              </Field>
              <Field label="GitHub URL" htmlFor="project-github">
                <Input id="project-github" name="github_url" type="url" inputMode="url" placeholder="https://github.com/…" defaultValue={p?.github_url ?? ""} />
                <FieldError name="github_url" />
              </Field>
            </FormGrid>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="SEO" description="Overrides for search engines and social previews. Leave blank to use the defaults." />
          <CardBody className="space-y-4">
            <Field label="SEO title" htmlFor="project-seo-title" hint="About 50–60 characters.">
              <Input id="project-seo-title" name="seo_title" defaultValue={p?.seo_title ?? ""} maxLength={120} />
              <FieldError name="seo_title" />
            </Field>
            <Field label="SEO description" htmlFor="project-seo-description" hint="About 140–160 characters.">
              <Textarea id="project-seo-description" name="seo_description" rows={3} defaultValue={p?.seo_description ?? ""} maxLength={320} />
              <FieldError name="seo_description" />
            </Field>
            <div className="space-y-1.5">
              <p className="text-[13px] font-medium text-zinc-800">Social image (1200×630)</p>
              <ImageUpload name="og_image_url" defaultValue={p?.og_image_url} folder="portfolio/og" label="Social image" aspect="wide" />
              <FieldError name="og_image_url" />
            </div>
          </CardBody>
        </Card>
      </div>

      <div className="min-w-0 space-y-6">
        <Card>
          <CardHeader title="Publishing" />
          <CardBody className="space-y-4">
            <Field label="Status" htmlFor="project-status">
              <Select id="project-status" name="status" defaultValue={p?.status ?? "draft"}>
                <option value="draft">Draft (hidden)</option>
                <option value="published">Published</option>
              </Select>
              <FieldError name="status" />
            </Field>
            <Checkbox name="is_featured" defaultChecked={p?.is_featured ?? false} label="Featured project" description="Highlight it where featured work is shown." />
            <Field label="Badge" htmlFor="project-badge" hint="Shown as the project status, e.g. “Live Platform”.">
              <Input id="project-badge" name="badge" defaultValue={p?.badge ?? ""} maxLength={80} />
              <FieldError name="badge" />
            </Field>
            <Field label="Display order" htmlFor="project-order" hint="Lower numbers appear first.">
              <Input id="project-order" name="display_order" type="number" min={0} step={1} defaultValue={p?.display_order ?? nextOrder} className="tabular-nums" />
              <FieldError name="display_order" />
            </Field>
            <SubmitButton className="w-full" pendingLabel="Saving…">
              {p ? "Save changes" : "Create project"}
            </SubmitButton>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Thumbnail" description="Card and showcase image (16:10, about 2400×1500)." />
          <CardBody>
            <ImageUpload name="thumbnail_url" defaultValue={p?.thumbnail_url} folder="portfolio" label="Thumbnail" />
            <FieldError name="thumbnail_url" />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Technologies" description="Tags shown on the card and project page." />
          <CardBody>
            <TagInput name="tags" defaultValue={p?.tags ?? []} placeholder="e.g. Next.js, then Enter" />
            <FieldError name="tags" />
          </CardBody>
        </Card>
      </div>
    </ActionForm>
  );
}
