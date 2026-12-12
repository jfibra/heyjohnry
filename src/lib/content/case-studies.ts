import { caseStudies, type CaseStudyExtras, type CaseStudyResult } from "@/data/caseStudies";
import { filled, isTodo } from "@/lib/todo";

export interface VisibleCaseStudy {
  status: string;
  results: CaseStudyResult[];
  beforeAfter?: { before: string; after: string; caption?: string };
  quote?: { text: string; name: string; role?: string };
  timeline?: { duration?: string; role?: string; responsibilities: string[] };
}

/** "Live since 2024", "Live", "Ongoing" or "Completed". */
function statusLabel(extras: CaseStudyExtras | undefined, liveUrl: string | undefined): string {
  const status = extras?.status;
  if (status?.kind === "ongoing") return "Ongoing";
  if (status?.kind === "completed") {
    const year = isTodo(String(status.year ?? "")) ? undefined : status.year;
    return year ? `Completed ${year}` : "Completed";
  }
  if (status?.kind === "live" || liveUrl) {
    const since = status?.kind === "live" && !isTodo(String(status.since ?? "")) ? status.since : undefined;
    return since ? `Live since ${since}` : "Live";
  }
  return "Completed";
}

/** The parts of a project's case-study extras that are real (no TODO-JOHNRY). */
export function visibleCaseStudy(slug: string, liveUrl?: string): VisibleCaseStudy {
  const extras = caseStudies[slug];
  const results = (extras?.results ?? []).filter((r) => !isTodo(r.label) && !isTodo(r.value));
  const ba = extras?.beforeAfter;
  const quote = extras?.quote;
  const timeline = extras?.timeline;
  const duration = filled(timeline?.duration);
  const role = filled(timeline?.role);
  const responsibilities = (timeline?.responsibilities ?? []).filter((r) => !isTodo(r));
  return {
    status: statusLabel(extras, liveUrl),
    results,
    beforeAfter: ba && !isTodo(ba.before) && !isTodo(ba.after) ? { ...ba, caption: filled(ba.caption) } : undefined,
    quote: quote && !isTodo(quote.text) && !isTodo(quote.name) ? { ...quote, role: filled(quote.role) } : undefined,
    timeline: duration || role || responsibilities.length ? { duration, role, responsibilities } : undefined,
  };
}

/** Sort key for featured projects: case-study priority, then original order. */
export function byPriority<T extends { slug: string }>(items: T[]): T[] {
  return items
    .map((item, index) => ({ item, index, priority: caseStudies[item.slug]?.priority ?? Number.POSITIVE_INFINITY }))
    .sort((a, b) => a.priority - b.priority || a.index - b.index)
    .map(({ item }) => item);
}
