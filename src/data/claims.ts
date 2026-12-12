/**
 * Specific figures quoted in site copy that still need proof. While a claim is
 * unverified, public pages show the qualitative wording instead of the number
 * (the text in Studio and the database is left as written). Once Johnry
 * confirms a figure with real data, set `verified: true` and it renders as is.
 */
export interface Claim {
  id: string;
  /** Where the figure appears. */
  appearsIn: string;
  /** The figure as written in the content (matched case-insensitively). */
  numeric: string;
  /** Rendered in its place while unverified: same meaning, no number. */
  qualitative: string;
  verified: boolean;
}

export const claims: Claim[] = [
  {
    id: "server-cost-reduction",
    appearsIn: "Experience: Senior Full-Stack Engineer & Consultant (achievements)",
    numeric: "reducing server costs by ~40%",
    qualitative: "to reduce server costs",
    // TODO-JOHNRY: confirm the ~40% server cost reduction (before/after bills), then set verified: true.
    verified: false,
  },
  {
    id: "component-library-adoption",
    appearsIn: "Experience: Full-Stack Web Developer (achievements)",
    numeric: "adopted across 4 major flagship client apps",
    qualitative: "adopted across client apps",
    // TODO-JOHNRY: confirm the component library was used in 4 flagship client apps, then set verified: true.
    verified: false,
  },
  {
    id: "bundle-size-reduction",
    appearsIn: "Experience: Frontend Engineer (achievements)",
    numeric: "Reduced bundle size by 35% via",
    qualitative: "Reduced bundle size via",
    // TODO-JOHNRY: confirm the 35% bundle size reduction (build reports), then set verified: true.
    verified: false,
  },
  {
    id: "shipment-volume",
    appearsIn: "About: biography paragraph 2 (/about)",
    numeric: "handling 50K+ shipments",
    qualitative: "handling high shipment volumes",
    // TODO-JOHNRY: confirm the shipping calculators handled 50K+ shipments, then set verified: true.
    verified: false,
  },
  {
    id: "mvp-timeline",
    appearsIn: "Homepage FAQ: How does your project workflow and timeline work? (Studio → FAQs)",
    numeric: "Most MVPs launch within 4 to 8 weeks.",
    // Same wording as the engagement cards while their timelines are unset.
    qualitative: "The timeline is set in your quote.",
    // TODO-JOHNRY: confirm the 4 to 8 week MVP timeline (or fill in the timelines in src/data/engagements.ts), then set verified: true.
    verified: false,
  },
];
