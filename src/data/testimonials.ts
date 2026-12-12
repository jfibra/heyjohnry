/**
 * Recommendations from Johnry's LinkedIn profile, shown as "What people I've
 * worked with say" on the homepage (after Featured Portfolio), /projects,
 * /about (featured block) and the four service landing pages.
 *
 * Quotes are the recommenders' exact words. They may be shortened with "…",
 * but never reworded or added to. They are colleagues' recommendations, not
 * client reviews, and are labelled that way wherever they appear; they never
 * become Review or AggregateRating structured data (self-serving reviews).
 *
 * Client testimonials are separate: they come from HeyJohnry Studio →
 * Testimonials (src/lib/content/testimonials.ts), and case-study client
 * quotes stay in src/data/caseStudies.ts until real ones exist.
 */

/** Where every recommendation below can be read in full. */
export const LINKEDIN_RECOMMENDATIONS_URL = "https://www.linkedin.com/in/johnry-fibra/details/recommendations/";

/** Recommendations on the LinkedIn profile (three are quoted here). */
export const LINKEDIN_RECOMMENDATION_COUNT = 5;

export interface Recommendation {
  id: string;
  name: string;
  role: string;
  relationship: string;
  /** When it was written, as LinkedIn shows it, and the same as YYYY-MM. */
  date: string;
  dateIso: string;
  /** Quote for the cards. */
  quote: string;
  /** Longer passage for a featured block (the About page). */
  longQuote?: string;
}

/** In display order: Hernan's comes first everywhere. */
export const recommendations: Recommendation[] = [
  {
    id: "hernan-malubay",
    name: "Hernan Malubay",
    role: "Senior Web Developer",
    relationship: "Worked with Johnry on the same team",
    date: "Aug 2024",
    dateIso: "2024-08",
    quote:
      "I can confidently say he is an outstanding Full Stack Web Developer. Johnry's expertise spans both front-end and back-end development, making him a versatile and invaluable asset to any team.",
    longQuote:
      "His problem-solving skills are top-notch, and he consistently delivers high-quality code on time, even under tight deadlines. Beyond his technical skills, Johnry is a great communicator and collaborator.",
  },
  {
    id: "lister-yatan",
    name: "Lister Yatan",
    role: "Data Enrichment Specialist",
    relationship: "Worked with Johnry on the same team",
    date: "Apr 2019",
    dateIso: "2019-04",
    quote:
      "Johnry Fibra was a fantastic person to work with, and is not only a multi-skilled and insightful colleague, but also an inspiring strategist. … Great employee with a very strong problem solving skills.",
  },
  {
    id: "kristian-john-cap-atan",
    name: "Kristian John Cap-atan",
    role: "Account Manager at Orbital Online Solutions",
    relationship: "Worked with Johnry on the same team",
    date: "Apr 2019",
    dateIso: "2019-04",
    quote:
      "His skills in leadership make him see solutions rather than problems. … Detail oriented team player. Johnry Fibra worked far beyond the call of duty.",
  },
];

/** "HM" for Hernan Malubay: first and last name initials, for the avatar. */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const first = words[0]!.charAt(0);
  const last = words.length > 1 ? words[words.length - 1]!.charAt(0) : "";
  return (first + last).toUpperCase();
}
