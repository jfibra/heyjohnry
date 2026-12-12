import type { ShownTestimonial } from "@/components/conversion/Testimonials";
import { filled, isTodo } from "@/lib/todo";
import { getPublishedTestimonials, safePublicImage } from "./public";

/**
 * Client testimonials published in HeyJohnry Studio → Testimonials, for the
 * "What clients say" sections. Anything still holding a TODO-JOHNRY
 * placeholder is dropped, so the section hides itself until there are real
 * client quotes. (LinkedIn recommendations from colleagues are separate:
 * src/data/testimonials.ts and components/conversion/Recommendations.tsx.)
 */
export async function getShownTestimonials(): Promise<ShownTestimonial[]> {
  const published = await getPublishedTestimonials();

  const seen = new Set<string>();
  return published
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
    }))
    .filter((t) => {
      const key = `${t.name.toLowerCase()}|${t.quote.slice(0, 60).toLowerCase()}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}
