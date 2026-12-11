"use client";

import Link from "next/link";
import type { FormState } from "@/lib/studio/form-state";
import type { BlogCategory, BlogPost } from "@/lib/studio/types";
import { formatDateTime } from "@/lib/studio/format";
import { StudioIcon } from "@/components/studio/icons";
import { Card, CardBody, CardHeader, StatusBadge } from "@/components/studio/ui/primitives";
import { Checkbox, Field, Input, Select, Textarea, toDateTimeLocal } from "@/components/studio/ui/fields";
import { ActionForm, FieldError, SubmitButton, TagInput } from "@/components/studio/ui/forms";
import { ImageUpload, MarkdownEditor } from "@/components/studio/ui/media";
import { TitleSlugFields } from "@/components/studio/cms/portfolio/TitleSlugFields";
import { POST_STATE_LABELS, type PostState } from "./state";

/** Blog post editor with Save draft / Publish now / Schedule controls. */
export function PostForm({
  post,
  tags,
  state,
  autoReadingMinutes,
  categories,
  defaultAuthor,
  action,
}: {
  post: BlogPost | null;
  tags: string[];
  state: PostState;
  /** Reading time computed from the stored content, to tell auto from override. */
  autoReadingMinutes: number | null;
  categories: Pick<BlogCategory, "id" | "name">[];
  defaultAuthor: string;
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
}) {
  const p = post;
  const readingOverride = p?.reading_time_minutes && p.reading_time_minutes !== autoReadingMinutes ? String(p.reading_time_minutes) : "";

  return (
    <ActionForm action={action} className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      {p && <input type="hidden" name="id" value={p.id} />}

      <div className="min-w-0 space-y-6">
        <Card>
          <CardHeader title="Content" />
          <CardBody className="space-y-4">
            <TitleSlugFields defaultTitle={p?.title} defaultSlug={p?.slug} urlPrefix="/news/" titleMax={220} />
            <Field label="Excerpt" htmlFor="post-excerpt" hint="Shown on the blog list and used as the search description when no SEO description is set.">
              <Textarea id="post-excerpt" name="excerpt" rows={3} defaultValue={p?.excerpt ?? ""} maxLength={600} />
              <FieldError name="excerpt" />
            </Field>
            <div className="space-y-1.5">
              <label htmlFor="post-content" className="block text-[13px] font-medium text-zinc-800">
                Article
              </label>
              <MarkdownEditor id="post-content" name="content" defaultValue={p?.content ?? ""} rows={24} />
              <p className="text-xs text-zinc-500">A leading “# Title” heading is hidden on the site because the title is shown above the article.</p>
              <FieldError name="content" />
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="SEO" description="Overrides for search engines and social previews. Leave blank to use the title and excerpt." />
          <CardBody className="space-y-4">
            <Field label="SEO title" htmlFor="post-seo-title" hint="About 50–60 characters.">
              <Input id="post-seo-title" name="seo_title" defaultValue={p?.seo_title ?? ""} maxLength={120} />
              <FieldError name="seo_title" />
            </Field>
            <Field label="SEO description" htmlFor="post-seo-description" hint="About 140–160 characters.">
              <Textarea id="post-seo-description" name="seo_description" rows={3} defaultValue={p?.seo_description ?? ""} maxLength={320} />
              <FieldError name="seo_description" />
            </Field>
          </CardBody>
        </Card>
      </div>

      <div className="min-w-0 space-y-6">
        <Card>
          <CardHeader title="Publish" />
          <CardBody className="space-y-4">
            <div className="space-y-1 text-[13px] text-zinc-600">
              <div className="flex items-center gap-2">
                <StatusBadge status={state} label={POST_STATE_LABELS[state]} />
                {!p && <span className="text-xs text-zinc-500">New post</span>}
              </div>
              {state === "published" && p?.published_at && <p>Live since {formatDateTime(p.published_at)}</p>}
              {state === "scheduled" && p?.published_at && <p>Goes live {formatDateTime(p.published_at)}</p>}
            </div>

            <Field
              label={state === "scheduled" ? "Scheduled for" : "Schedule for"}
              htmlFor="post-schedule"
              hint="Philippine time (Asia/Manila). The blog refreshes within about 5 minutes of this time."
            >
              <Input
                id="post-schedule"
                name="scheduled_at"
                type="datetime-local"
                defaultValue={state === "scheduled" ? toDateTimeLocal(p?.published_at) : ""}
              />
              <FieldError name="scheduled_at" />
            </Field>

            <div className="flex flex-col gap-2">
              {state === "published" ? (
                <>
                  <SubmitButton name="intent" value="publish" pendingLabel="Saving…">
                    Update post
                  </SubmitButton>
                  <SubmitButton name="intent" value="schedule" variant="secondary">
                    <StudioIcon name="CalendarClock" className="h-4 w-4" /> Reschedule
                  </SubmitButton>
                  <SubmitButton name="intent" value="draft" variant="ghost">
                    Unpublish (move to drafts)
                  </SubmitButton>
                </>
              ) : state === "scheduled" ? (
                <>
                  <SubmitButton name="intent" value="schedule" variant="secondary" pendingLabel="Saving…">
                    <StudioIcon name="CalendarClock" className="h-4 w-4" /> Update schedule
                  </SubmitButton>
                  <SubmitButton name="intent" value="publish">
                    Publish now
                  </SubmitButton>
                  <SubmitButton name="intent" value="draft" variant="ghost">
                    Cancel schedule (move to drafts)
                  </SubmitButton>
                </>
              ) : (
                <>
                  <SubmitButton name="intent" value="draft" variant="secondary" pendingLabel="Saving…">
                    Save draft
                  </SubmitButton>
                  <SubmitButton name="intent" value="schedule" variant="secondary">
                    <StudioIcon name="CalendarClock" className="h-4 w-4" /> Schedule
                  </SubmitButton>
                  <SubmitButton name="intent" value="publish">
                    Publish now
                  </SubmitButton>
                </>
              )}
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Organize"
            actions={
              <Link href="/studio/website/blog/taxonomy" className="text-xs font-medium text-zinc-500 hover:text-zinc-900">
                Manage
              </Link>
            }
          />
          <CardBody className="space-y-4">
            <Field label="Category" htmlFor="post-category">
              <Select id="post-category" name="category_id" defaultValue={p?.category_id ?? ""}>
                <option value="">No category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
              <FieldError name="category_id" />
            </Field>
            <Field label="Tags" htmlFor="post-tags" hint="New tags are created when you save.">
              <TagInput id="post-tags" name="tags" defaultValue={tags} max={20} placeholder="e.g. Next.js, then Enter" />
              <FieldError name="tags" />
            </Field>
            <Field label="Author" htmlFor="post-author" required>
              <Input id="post-author" name="author_name" defaultValue={p?.author_name ?? defaultAuthor} maxLength={120} required />
              <FieldError name="author_name" />
            </Field>
            <Field
              label="Reading time (minutes)"
              htmlFor="post-reading"
              hint={autoReadingMinutes ? `Blank = automatic (currently ${autoReadingMinutes} min).` : "Blank = calculated from the article when you save."}
            >
              <Input id="post-reading" name="reading_time_minutes" type="number" min={1} max={240} step={1} defaultValue={readingOverride} placeholder="Auto" className="tabular-nums" />
              <FieldError name="reading_time_minutes" />
            </Field>
            <Checkbox name="is_featured" defaultChecked={p?.is_featured ?? false} label="Featured post" />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Cover image" description="Shown on the blog list, the article and social previews." />
          <CardBody>
            <ImageUpload name="cover_image_url" defaultValue={p?.cover_image_url} folder="blog" label="Cover image" />
            <FieldError name="cover_image_url" />
          </CardBody>
        </Card>
      </div>
    </ActionForm>
  );
}
