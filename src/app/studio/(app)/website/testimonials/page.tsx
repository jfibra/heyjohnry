import type { Metadata } from "next";
import { requireAdmin } from "@/lib/studio/auth";
import type { Testimonial } from "@/lib/studio/types";
import { loadProjectOptions, type ProjectOption } from "@/lib/studio/queries/cms-site";
import { StudioIcon } from "@/components/studio/icons";
import { Avatar, Badge, Card, EmptyState, Notice, PageHeader, StatusBadge } from "@/components/studio/ui/primitives";
import { Checkbox, Field, FormGrid, Input, Select, Textarea } from "@/components/studio/ui/fields";
import { ActionButton, FieldError } from "@/components/studio/ui/forms";
import { ImageUpload } from "@/components/studio/ui/media";
import { FormModal } from "@/components/studio/cms/site/inputs";
import { deleteTestimonial, moveTestimonial, saveTestimonial, setTestimonialFeatured, setTestimonialStatus } from "./actions";

export const metadata: Metadata = { title: "Testimonials" };

function TestimonialFields({ item, projects }: { item?: Testimonial; projects: ProjectOption[] }) {
  const p = item ? `t-${item.id}` : "t-new";
  return (
    <>
      <input type="hidden" name="id" value={item?.id ?? ""} />
      <FormGrid>
        <Field label="Client name" htmlFor={`${p}-name`} required>
          <Input id={`${p}-name`} name="client_name" defaultValue={item?.client_name} maxLength={160} required />
          <FieldError name="client_name" />
        </Field>
        <Field label="Role / title" htmlFor={`${p}-title`}>
          <Input id={`${p}-title`} name="client_title" defaultValue={item?.client_title ?? ""} maxLength={160} placeholder="Founder" />
          <FieldError name="client_title" />
        </Field>
        <Field label="Company" htmlFor={`${p}-company`}>
          <Input id={`${p}-company`} name="company" defaultValue={item?.company ?? ""} maxLength={160} />
          <FieldError name="company" />
        </Field>
        <Field label="Rating" htmlFor={`${p}-rating`} hint="Only if the client gave one.">
          <Select id={`${p}-rating`} name="rating" defaultValue={item?.rating ? String(item.rating) : ""}>
            <option value="">No rating</option>
            {[5, 4, 3, 2, 1].map((r) => (
              <option key={r} value={r}>
                {r} star{r === 1 ? "" : "s"}
              </option>
            ))}
          </Select>
          <FieldError name="rating" />
        </Field>
      </FormGrid>
      <Field label="Quote" htmlFor={`${p}-content`} required hint="The client's own words, shared with their permission. Shown as plain text.">
        <Textarea id={`${p}-content`} name="content" defaultValue={item?.content} rows={5} maxLength={4000} required />
        <FieldError name="content" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
        <div className="space-y-1.5">
          <span className="block text-[13px] font-medium text-zinc-800">Photo</span>
          <ImageUpload name="avatar_url" defaultValue={item?.avatar_url} folder="testimonials" label="Client photo" aspect="square" />
          <FieldError name="avatar_url" />
        </div>
        <div className="space-y-4">
          <Field label="Related project" htmlFor={`${p}-project`}>
            <Select id={`${p}-project`} name="project_id" defaultValue={item?.project_id ?? ""}>
              <option value="">None</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.title}
                  {project.status === "draft" ? " (draft)" : ""}
                </option>
              ))}
            </Select>
            <FieldError name="project_id" />
          </Field>
          <FormGrid>
            <Field label="Status" htmlFor={`${p}-status`}>
              <Select id={`${p}-status`} name="status" defaultValue={item?.status ?? "draft"}>
                <option value="published">Published</option>
                <option value="draft">Draft (hidden)</option>
              </Select>
            </Field>
            <Field label="Display order" htmlFor={`${p}-order`} hint="Empty = end of list.">
              <Input id={`${p}-order`} name="display_order" type="number" min={0} defaultValue={item?.display_order ?? ""} />
              <FieldError name="display_order" />
            </Field>
          </FormGrid>
          <Checkbox name="is_featured" label="Featured" description="Featured testimonials are shown first." defaultChecked={item?.is_featured ?? false} />
        </div>
      </div>
    </>
  );
}

function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-0.5 text-amber-500" aria-label={`${rating} out of 5 stars`} role="img">
      {Array.from({ length: 5 }, (_, i) => (
        <StudioIcon key={i} name="Star" className="h-3.5 w-3.5" fill={i < rating ? "currentColor" : "none"} />
      ))}
    </span>
  );
}

export default async function TestimonialsPage() {
  const { supabase } = await requireAdmin();
  const [{ data, error }, projects] = await Promise.all([
    supabase.from("testimonials").select("*").order("display_order").order("created_at"),
    loadProjectOptions(supabase),
  ]);
  if (error) throw new Error(`Testimonials could not be loaded: ${error.message}`);
  const items = (data ?? []) as Testimonial[];
  const projectTitle = new Map(projects.map((p) => [p.id, p.title]));
  const published = items.filter((t) => t.status === "published").length;

  return (
    <>
      <PageHeader
        title="Testimonials"
        description="Client quotes for the homepage. Only add real feedback you have permission to publish."
        breadcrumbs={[{ label: "Website" }, { label: "Testimonials" }]}
        actions={
          <FormModal title="Add testimonial" action={saveTestimonial} triggerLabel="Add testimonial" triggerIcon="Plus" triggerVariant="primary" submitLabel="Add testimonial">
            <TestimonialFields projects={projects} />
          </FormModal>
        }
      />

      <Notice tone={published ? "success" : "info"} className="mb-4">
        {published
          ? `${published} published testimonial${published === 1 ? " is" : "s are"} shown in the homepage testimonials section.`
          : "The homepage testimonials section stays hidden until at least one testimonial is published."}
      </Notice>

      <Card>
        {items.length === 0 ? (
          <EmptyState icon="Quote" title="No testimonials yet" description="Add quotes from real clients (with their permission). Nothing is shown on the website until one is published." />
        ) : (
          <ul className="divide-y divide-zinc-100">
            {items.map((item, index) => (
              <li key={item.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start">
                <div className="flex gap-0.5">
                  <ActionButton action={moveTestimonial.bind(null, item.id, "up")} disabled={index === 0} variant="ghost" size="icon" className="h-7 w-7" title={`Move ${item.client_name} up`}>
                    <StudioIcon name="ArrowUp" className="h-3.5 w-3.5" />
                  </ActionButton>
                  <ActionButton
                    action={moveTestimonial.bind(null, item.id, "down")}
                    disabled={index === items.length - 1}
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    title={`Move ${item.client_name} down`}
                  >
                    <StudioIcon name="ArrowDown" className="h-3.5 w-3.5" />
                  </ActionButton>
                </div>
                <Avatar name={item.client_name} src={item.avatar_url} size={40} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-zinc-900">{item.client_name}</p>
                    <StatusBadge status={item.status} />
                    {item.is_featured && <Badge tone="crimson">Featured</Badge>}
                    {item.rating && <Stars rating={item.rating} />}
                  </div>
                  <p className="text-xs text-zinc-500">{[item.client_title, item.company].filter(Boolean).join(" · ") || "—"}</p>
                  <blockquote className="mt-2 line-clamp-3 border-l-2 border-zinc-200 pl-3 text-[13px] italic text-zinc-700">“{item.content}”</blockquote>
                  {item.project_id && <p className="mt-1 text-[11px] text-zinc-400">Project: {projectTitle.get(item.project_id) ?? "unknown"}</p>}
                </div>
                <div className="flex shrink-0 flex-wrap gap-1">
                  <ActionButton action={setTestimonialStatus.bind(null, item.id, item.status === "published" ? "draft" : "published")} size="sm">
                    {item.status === "published" ? "Unpublish" : "Publish"}
                  </ActionButton>
                  <ActionButton action={setTestimonialFeatured.bind(null, item.id, !item.is_featured)} size="sm" variant="ghost">
                    {item.is_featured ? "Unfeature" : "Feature"}
                  </ActionButton>
                  <FormModal title={`Edit testimonial from ${item.client_name}`} action={saveTestimonial} triggerIcon="Pencil" triggerTitle={`Edit ${item.client_name}`} triggerVariant="ghost" triggerSize="icon" triggerClassName="h-8 w-8">
                    <TestimonialFields item={item} projects={projects} />
                  </FormModal>
                  <ActionButton
                    action={deleteTestimonial.bind(null, item.id)}
                    confirm={`Delete the testimonial from ${item.client_name}?`}
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-zinc-400 hover:text-red-600"
                    title={`Delete testimonial from ${item.client_name}`}
                  >
                    <StudioIcon name="Trash2" className="h-4 w-4" />
                  </ActionButton>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
