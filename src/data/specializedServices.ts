/**
 * The four landing pages for specific services, linked from /services
 * ("Specialized services"), the header menu, the footer, the homepage, /about,
 * /contact, articles, case studies (src/data/projectServices.ts) and each other.
 * Labels match src/data/seoKeywords.ts (checked by tests/service-pages.test.ts).
 * Plain TypeScript with no imports: safe in client components.
 */
export interface SpecializedService {
  route: string;
  label: string;
  /** One line: what the page offers. */
  blurb: string;
}

export const specializedServices: SpecializedService[] = [
  {
    route: "/services/nextjs-development",
    label: "Next.js Development",
    blurb: "Hire a Next.js developer for a new build, a speed fix or an App Router upgrade.",
  },
  {
    route: "/services/saas-mvp-development",
    label: "SaaS MVP Development",
    blurb: "Turn a SaaS idea into a working first version with sign-in, billing and an admin panel.",
  },
  {
    route: "/web-developer-cebu",
    label: "Web Developer in Cebu",
    blurb: "Web design and development for Cebu businesses, from a website developer based in Cebu.",
  },
  {
    route: "/hire-filipino-web-developer",
    label: "Hire a Filipino Web Developer",
    blurb: "Work directly with a full-stack developer in the Philippines, without an agency in between.",
  },
];
