/**
 * Case-study extras for /projects/[slug], keyed by project slug: real status,
 * results, before/after screenshots, a client quote and the timeline/role.
 * Anything still marked TODO-JOHNRY is hidden on the site, so a project shows
 * only what has been filled in. `priority` orders featured projects (lower
 * first); projects without one follow in their Studio order.
 */
export type ProjectStatus =
  | { kind: "live"; /** Launch year, e.g. 2024. */ since?: number | string }
  | { kind: "ongoing" }
  | { kind: "completed"; year?: number | string };

export interface CaseStudyResult {
  label: string;
  /** e.g. "1.8 s" or "+42%". */
  value: string;
  detail?: string;
}

export interface CaseStudyExtras {
  priority?: number;
  status?: ProjectStatus;
  results?: CaseStudyResult[];
  /** Site paths or Supabase Storage URLs, ideally 16:10 screenshots. */
  beforeAfter?: { before: string; after: string; caption?: string };
  quote?: { text: string; name: string; role?: string };
  timeline?: { duration: string; role: string; responsibilities: string[] };
}

const TODO_RESULTS: CaseStudyResult[] = [
  { label: "TODO-JOHNRY: metric, e.g. Inquiries per month", value: "TODO-JOHNRY: value" },
  { label: "TODO-JOHNRY: metric, e.g. Mobile LCP", value: "TODO-JOHNRY: value" },
  { label: "TODO-JOHNRY: metric, e.g. Lighthouse performance", value: "TODO-JOHNRY: value" },
];

/** Placeholder extras for a live project; fill in the TODO-JOHNRY values. */
const liveProject = (priority: number): CaseStudyExtras => ({
  priority,
  status: { kind: "live", since: "TODO-JOHNRY: launch year" },
  results: TODO_RESULTS,
  quote: { text: "TODO-JOHNRY: client quote (with permission)", name: "TODO-JOHNRY: client name" },
  timeline: {
    duration: "TODO-JOHNRY: e.g. 6 weeks",
    role: "TODO-JOHNRY: e.g. Design, development and launch",
    responsibilities: [],
  },
});

/**
 * Placeholder extras for the four draft case studies added by
 * supabase/migrations/20261212091000_conversion_content.sql.
 */
const draftProject = (priority: number): CaseStudyExtras => ({
  ...liveProject(priority),
  status: { kind: "completed", year: "TODO-JOHNRY: year, or change to { kind: \"live\" } / { kind: \"ongoing\" }" },
});

// TODO-JOHNRY: set the priority order you want for featured projects.
export const caseStudies: Record<string, CaseStudyExtras> = {
  fieldnote: {
    priority: 0,
    status: { kind: "live", since: "TODO-JOHNRY: launch year" },
    results: TODO_RESULTS,
    timeline: {
      duration: "TODO-JOHNRY: e.g. Initial build + ongoing",
      role: "Creator, Designer & Full-Stack Engineer",
      responsibilities: [
        "Editorial information architecture & typography",
        "Next.js App Router frontend, dark mode & SEO",
        "Public REST API, OpenAPI 3.1 spec, RSS & webhooks",
      ],
    },
  },
  "oc-hospital-beds": liveProject(1),
  "peptide-punch": liveProject(2),
  "chiloquin-lawn-care": liveProject(3),
  "signature-outsourcing": liveProject(4),
  "chiloquin-equipment-rentals": liveProject(5),
  "inspira-peptides": liveProject(6),
  "discount-peptides": liveProject(7),
  "peptide-health-digest": liveProject(8),
  "barako-brews": liveProject(9),
  "sugar-splash": liveProject(10),
  // Drafts in Studio → Portfolio (not public until filled in and published).
  "multi-carrier-shipping-platform": draftProject(11),
  "nationwide-real-estate-portals": draftProject(12),
  "bangkok-international-summit": draftProject(13),
  "financial-saas-apps": draftProject(14),
};
