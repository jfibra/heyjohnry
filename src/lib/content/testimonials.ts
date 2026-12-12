import { testimonials as repoTestimonials } from "@/data/testimonials";
import type { ShownTestimonial } from "@/components/conversion/Testimonials";
import { filled, isTodo } from "@/lib/todo";
import { getPublishedTestimonials, safePublicImage } from "./public";

/** Site paths and https links only. */
function safeLink(value: string | undefined): string | null {
  const link = filled(value);
  if (!link) return null;
  if (link.startsWith("/") && !link.startsWith("//")) return link;
  try {
    return new URL(link).protocol === "https:" ? link : null;
  } catch {
    return null;
  }
}

/**
 * Testimonials to show: those published in Studio, then the ones in
 * src/data/testimonials.ts. Anything still holding a TODO-JOHNRY placeholder
 * is dropped, so the section hides itself until there are real quotes.
 */
export async function getShownTestimonials(): Promise<ShownTestimonial[]> {
  const published = await getPublishedTestimonials();

  const fromStudio: ShownTestimonial[] = published
    .filter((t) => !isTodo(t.content) && !isTodo(t.clientName))
    .map((t) => ({
      id: t.id,
      name: t.clientName.trim(),
      role: filled(t.clientTitle) ?? null,
      company: filled(t.company) ?? null,
      quote: t.content.trim(),
      photo: safePublicImage(t.avatarUrl, null),
      link: null,
      rating: t.rating,
    }));

  const fromRepo: ShownTestimonial[] = repoTestimonials
    .filter((t) => !isTodo(t.quote) && !isTodo(t.name))
    .map((t, index) => ({
      id: `repo-testimonial-${index}`,
      name: t.name.trim(),
      role: filled(t.role) ?? null,
      company: filled(t.company) ?? null,
      quote: t.quote.trim(),
      photo: safePublicImage(t.photo, null),
      link: safeLink(t.link),
      rating: null,
    }));

  const seen = new Set<string>();
  return [...fromStudio, ...fromRepo].filter((t) => {
    const key = `${t.name.toLowerCase()}|${t.quote.slice(0, 60).toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
