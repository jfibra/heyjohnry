"use client";

import { useState } from "react";
import type { ActionResult, FormState } from "@/lib/studio/form-state";
import type { ProjectImage } from "@/lib/studio/types";
import { StudioIcon } from "@/components/studio/icons";
import { Card, CardBody, CardHeader, EmptyState } from "@/components/studio/ui/primitives";
import { Field, Input } from "@/components/studio/ui/fields";
import { ActionButton, ActionForm, FieldError, SubmitButton } from "@/components/studio/ui/forms";
import { ImageUpload } from "@/components/studio/ui/media";

type FormAction = (prev: FormState, formData: FormData) => Promise<FormState>;

/** Gallery manager for project_images: add, caption/alt, reorder, remove. */
export function ProjectGallery({
  projectId,
  images,
  addImage,
  updateImage,
  moveImage,
  deleteImage,
}: {
  projectId: string;
  images: ProjectImage[];
  addImage: FormAction;
  updateImage: FormAction;
  moveImage: (id: string, direction: "up" | "down") => Promise<ActionResult>;
  deleteImage: (id: string) => Promise<ActionResult>;
}) {
  // Re-mount the add form after each upload so the image picker clears.
  const [addKey, setAddKey] = useState(0);

  return (
    <Card>
      <CardHeader
        title="Gallery"
        description="Extra screenshots shown on the project page, in this order. Alt text describes the image for screen readers and search engines."
      />
      <CardBody className="space-y-6">
        {images.length === 0 ? (
          <EmptyState icon="Image" title="No gallery images yet" description="Add screenshots below; the gallery section only appears on the site when it has images." className="py-6" />
        ) : (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {images.map((image, index) => (
              <li key={image.id} className="overflow-hidden rounded-lg border border-zinc-200 bg-white">
                <div className="relative aspect-video bg-zinc-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={image.url} alt={image.alt ?? ""} className="h-full w-full object-cover" loading="lazy" />
                  <span className="absolute left-2 top-2 rounded bg-zinc-900/70 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-white">
                    {index + 1}
                  </span>
                </div>
                <ActionForm action={updateImage} className="space-y-2 p-3">
                  <input type="hidden" name="id" value={image.id} />
                  <Field label="Alt text" htmlFor={`img-alt-${image.id}`}>
                    <Input id={`img-alt-${image.id}`} name="alt" defaultValue={image.alt ?? ""} maxLength={300} className="h-8 text-[13px]" />
                    <FieldError name="alt" />
                  </Field>
                  <Field label="Caption" htmlFor={`img-caption-${image.id}`}>
                    <Input id={`img-caption-${image.id}`} name="caption" defaultValue={image.caption ?? ""} maxLength={500} className="h-8 text-[13px]" />
                    <FieldError name="caption" />
                  </Field>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-1">
                      <ActionButton action={() => moveImage(image.id, "up")} disabled={index === 0} variant="ghost" size="icon" className="h-8 w-8" title="Move image earlier">
                        <StudioIcon name="ArrowUp" className="h-4 w-4" />
                      </ActionButton>
                      <ActionButton
                        action={() => moveImage(image.id, "down")}
                        disabled={index === images.length - 1}
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        title="Move image later"
                      >
                        <StudioIcon name="ArrowDown" className="h-4 w-4" />
                      </ActionButton>
                      <ActionButton
                        action={() => deleteImage(image.id)}
                        confirm="Remove this image from the gallery?"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-zinc-400 hover:text-red-600"
                        title="Remove image"
                      >
                        <StudioIcon name="Trash2" className="h-4 w-4" />
                      </ActionButton>
                    </div>
                    <SubmitButton size="sm" variant="secondary" pendingLabel="Saving…">
                      Save
                    </SubmitButton>
                  </div>
                </ActionForm>
              </li>
            ))}
          </ul>
        )}

        <div className="rounded-lg border border-dashed border-zinc-300 bg-zinc-50/60 p-4">
          <h3 className="mb-3 text-sm font-semibold text-zinc-900">Add an image</h3>
          <ActionForm key={addKey} action={addImage} onSuccess={() => setAddKey((k) => k + 1)} className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,280px)_1fr]">
            <input type="hidden" name="project_id" value={projectId} />
            <div>
              <ImageUpload name="url" folder="portfolio/gallery" label="Gallery image" />
              <FieldError name="url" />
            </div>
            <div className="space-y-3">
              <Field label="Alt text" htmlFor="new-img-alt" hint="Describe what the screenshot shows.">
                <Input id="new-img-alt" name="alt" maxLength={300} />
                <FieldError name="alt" />
              </Field>
              <Field label="Caption" htmlFor="new-img-caption" hint="Optional, shown under the image.">
                <Input id="new-img-caption" name="caption" maxLength={500} />
                <FieldError name="caption" />
              </Field>
              <SubmitButton size="sm" pendingLabel="Adding…">
                <StudioIcon name="Plus" className="h-4 w-4" /> Add to gallery
              </SubmitButton>
            </div>
          </ActionForm>
        </div>
      </CardBody>
    </Card>
  );
}
