import { CATEGORIES, CATEGORY_LABELS, CATEGORY_WEIGHTS, type AuditScores, type Category, type CategoryScore, type Check, type Grade } from "./types.ts";

const VALUE = { pass: 1, warning: 0.5, critical: 0 } as const;

export function gradeFor(score: number): Grade {
  if (score >= 90) return "A";
  if (score >= 80) return "B";
  if (score >= 70) return "C";
  if (score >= 60) return "D";
  return "F";
}

export function categoryScore(checks: Check[], category: Category): CategoryScore {
  const mine = checks.filter((c) => c.category === category);
  let total = 0;
  let earned = 0;
  for (const c of mine) {
    if (c.status === "info" || c.weight <= 0) continue;
    total += c.weight;
    earned += c.weight * VALUE[c.status];
  }
  return {
    category,
    label: CATEGORY_LABELS[category],
    score: total ? Math.round((earned / total) * 100) : null,
    passed: mine.filter((c) => c.status === "pass").length,
    warnings: mine.filter((c) => c.status === "warning").length,
    critical: mine.filter((c) => c.status === "critical").length,
  };
}

const LEAD: Record<Grade, string> = {
  A: "Excellent: this site is in great shape",
  B: "Good: a handful of fixes will make this site stronger",
  C: "Fair: the basics are there, but there's real room to improve",
  D: "Needs work: several problems are likely costing you visitors",
  F: "Poor: serious problems are holding this site back",
};

export function summarize(grade: Grade, categories: CategoryScore[]): string {
  const scored = categories.filter((c) => c.score !== null);
  const weakest = scored.reduce<CategoryScore | null>((low, c) => (!low || (c.score ?? 0) < (low.score ?? 0) ? c : low), null);
  if (!weakest || (weakest.score ?? 100) >= 90) return `${LEAD[grade]}.`;
  const verb = grade === "A" || grade === "B" ? "start with" : "focus first on";
  return `${LEAD[grade]}; ${verb} ${weakest.label} (${weakest.score}/100).`;
}

export function computeScores(checks: Check[], only: Category[] = [...CATEGORIES]): AuditScores {
  const categories = only.map((c) => categoryScore(checks, c));
  let weight = 0;
  let sum = 0;
  for (const c of categories) {
    if (c.score === null) continue;
    weight += CATEGORY_WEIGHTS[c.category];
    sum += CATEGORY_WEIGHTS[c.category] * c.score;
  }
  const overall = weight ? Math.round(sum / weight) : 0;
  const grade = gradeFor(overall);
  return { overall, grade, summary: summarize(grade, categories), categories };
}

const RANK = { critical: 0, warning: 1, pass: 2, info: 3 } as const;

/** Critical first, then warnings, then passed, then info; heavier checks first inside each. */
export function sortChecks(checks: Check[]): Check[] {
  return [...checks].sort((a, b) => RANK[a.status] - RANK[b.status] || b.weight - a.weight);
}

/** The fixes worth doing first: critical before warnings, by weight times the category's weight. */
export function topFixes(checks: Check[], n = 3): Check[] {
  return checks
    .filter((c) => c.status === "critical" || c.status === "warning")
    .sort((a, b) => RANK[a.status] - RANK[b.status] || b.weight * CATEGORY_WEIGHTS[b.category] - a.weight * CATEGORY_WEIGHTS[a.category])
    .slice(0, n);
}
