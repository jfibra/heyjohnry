/**
 * Which service pages each case study links to (src/data/specializedServices.ts),
 * so visitors and search engines can go from a finished project to the service
 * behind it. Two per project; a project added later in Studio gets the default.
 * Checked by tests/internal-links.test.ts. Plain TypeScript with no "@/" imports.
 */
const NEXTJS = "/services/nextjs-development";
const SAAS = "/services/saas-mvp-development";
const CEBU = "/web-developer-cebu";
const HIRE = "/hire-filipino-web-developer";

export const projectServices: Record<string, [string, string]> = {
  fieldnote: [NEXTJS, SAAS],
  "oc-hospital-beds": [NEXTJS, HIRE],
  "peptide-punch": [NEXTJS, HIRE],
  // A local service business that depends on search, like most Cebu clients.
  "chiloquin-lawn-care": [CEBU, NEXTJS],
  "chiloquin-equipment-rentals": [SAAS, NEXTJS],
  "barako-brews": [HIRE, CEBU],
  "peptide-health-digest": [NEXTJS, SAAS],
  "inspira-peptides": [SAAS, NEXTJS],
  "sugar-splash": [HIRE, CEBU],
  "discount-peptides": [SAAS, NEXTJS],
  // Based in Cebu I.T. Park.
  "signature-outsourcing": [CEBU, NEXTJS],
};

export const DEFAULT_PROJECT_SERVICES: [string, string] = [NEXTJS, HIRE];

export function servicesForProject(slug: string): [string, string] {
  return projectServices[slug] ?? DEFAULT_PROJECT_SERVICES;
}

/**
 * Other case studies to show under one: same category first, then the ones
 * that follow it in the list (wrapping around), so every project gets linked.
 */
export function similarProjects<T extends { slug: string; category: string }>(all: T[], current: T, count = 3): T[] {
  const at = all.findIndex((p) => p.slug === current.slug);
  const others = [...all.slice(at + 1), ...all.slice(0, Math.max(at, 0))];
  return [
    ...others.filter((p) => p.category === current.category),
    ...others.filter((p) => p.category !== current.category),
  ].slice(0, count);
}
