/**
 * Client testimonials shown on the homepage (after Featured Portfolio) and on
 * /projects, alongside any published in HeyJohnry Studio → Testimonials.
 *
 * Only real quotes, used with the client's permission. Entries whose quote or
 * name still contains TODO-JOHNRY are never shown, and the section hides
 * itself while there is nothing real to show.
 */
export interface TestimonialEntry {
  quote: string;
  name: string;
  role: string;
  company: string;
  /** Site path (e.g. /images/testimonials/jane.jpg) or Supabase Storage URL. */
  photo?: string;
  /** Optional link: the client's site or the related case study. */
  link?: string;
}

export const testimonials: TestimonialEntry[] = [
  {
    quote: "TODO-JOHNRY: paste a real client quote (with their permission)",
    name: "TODO-JOHNRY: client name",
    role: "TODO-JOHNRY: role, e.g. Owner",
    company: "TODO-JOHNRY: company",
  },
  {
    quote: "TODO-JOHNRY: paste a real client quote (with their permission)",
    name: "TODO-JOHNRY: client name",
    role: "TODO-JOHNRY: role",
    company: "TODO-JOHNRY: company",
  },
  {
    quote: "TODO-JOHNRY: paste a real client quote (with their permission)",
    name: "TODO-JOHNRY: client name",
    role: "TODO-JOHNRY: role",
    company: "TODO-JOHNRY: company",
  },
];
