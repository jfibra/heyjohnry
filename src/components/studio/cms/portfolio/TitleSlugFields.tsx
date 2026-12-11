"use client";

import { useId, useState } from "react";
import { Field, Input } from "@/components/studio/ui/fields";
import { FieldError } from "@/components/studio/ui/forms";
import { buttonClass } from "@/components/studio/ui/primitives";
import { slugify } from "./slug";

/**
 * Title + slug pair. For new records the slug follows the title until it is
 * edited by hand; for existing records it stays put (changing it changes the
 * public URL) unless "Generate from title" is clicked.
 */
export function TitleSlugFields({
  defaultTitle = "",
  defaultSlug = "",
  titleLabel = "Title",
  urlPrefix,
  titleMax = 200,
  slugHint,
}: {
  defaultTitle?: string;
  defaultSlug?: string;
  titleLabel?: string;
  /** Public path prefix shown in the hint, e.g. "/projects/". */
  urlPrefix?: string;
  titleMax?: number;
  slugHint?: string;
}) {
  const isNew = !defaultSlug;
  const [title, setTitle] = useState(defaultTitle);
  const [slug, setSlug] = useState(defaultSlug);
  const [linked, setLinked] = useState(isNew);
  const titleId = useId();
  const slugId = useId();

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Field label={titleLabel} htmlFor={titleId} required>
        <Input
          id={titleId}
          name="title"
          value={title}
          maxLength={titleMax}
          required
          onChange={(e) => {
            setTitle(e.target.value);
            if (linked) setSlug(slugify(e.target.value));
          }}
        />
        <FieldError name="title" />
      </Field>
      <Field
        label="Slug"
        htmlFor={slugId}
        required
        hint={
          slugHint ??
          (urlPrefix ? (
            <span className="break-all">
              {urlPrefix}
              <span className="font-medium text-zinc-700">{slug || "your-slug"}</span>
              {!isNew && " · changing it changes the public URL"}
            </span>
          ) : undefined)
        }
      >
        <div className="flex gap-2">
          <Input
            id={slugId}
            name="slug"
            value={slug}
            required
            maxLength={120}
            pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
            title="Lowercase letters, numbers and single hyphens"
            className="font-mono text-[13px]"
            onChange={(e) => {
              setLinked(false);
              setSlug(e.target.value.toLowerCase().replace(/\s+/g, "-"));
            }}
          />
          {!isNew && (
            <button
              type="button"
              className={buttonClass("ghost", "sm", "h-9 shrink-0")}
              onClick={() => setSlug(slugify(title))}
              title="Generate the slug from the title"
            >
              Generate
            </button>
          )}
        </div>
        <FieldError name="slug" />
      </Field>
    </div>
  );
}
