import type { Metadata } from "next";
import { fitDescription, fitTitle } from "@/lib/mydailykit";

/**
 * Layers per-item SEO fields from HeyJohnry Studio (seo_title,
 * seo_description, social image) over the Metadata built by
 * buildNextMetadata(). Blank fields keep the MyDailyKit / fallback values.
 */
export function withContentSeo(
  base: Metadata,
  overrides: {
    title?: string | null;
    description?: string | null;
    image?: string | null;
    imageAlt?: string | null;
    imageWidth?: number;
    imageHeight?: number;
  }
): Metadata {
  const title = overrides.title?.trim() ? fitTitle(overrides.title) : undefined;
  const description = overrides.description?.trim() ? fitDescription(overrides.description) : undefined;
  const image = overrides.image?.trim() || undefined;
  if (!title && !description && !image) return base;

  const openGraph = base.openGraph ?? {};
  const twitter = base.twitter ?? {};
  const alt = overrides.imageAlt?.trim() || title || (typeof openGraph.title === "string" ? openGraph.title : undefined);

  return {
    ...base,
    ...(title ? { title: { absolute: title } } : {}),
    ...(description ? { description } : {}),
    openGraph: {
      ...openGraph,
      ...(title ? { title } : {}),
      ...(description ? { description } : {}),
      ...(image
        ? {
            images: [
              {
                url: image,
                ...(alt ? { alt } : {}),
                ...(overrides.imageWidth && overrides.imageHeight
                  ? { width: overrides.imageWidth, height: overrides.imageHeight }
                  : {}),
              },
            ],
          }
        : {}),
    },
    twitter: {
      ...twitter,
      ...(title ? { title } : {}),
      ...(description ? { description } : {}),
      ...(image ? { images: [image] } : {}),
    },
  };
}
