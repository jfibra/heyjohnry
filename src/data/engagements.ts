/**
 * "Typical engagements" packages on /services and the homepage. Each CTA opens
 * /contact with the matching project type preselected (?type=…).
 * Prices and timelines show neutral copy until they are filled in.
 */
export interface Engagement {
  id: string;
  title: string;
  /** Project type preselected on /contact. */
  projectType: string;
  summary: string;
  /** e.g. "$2,500". */
  fromPrice: string;
  /** e.g. "3–5 weeks". */
  timeline: string;
  includes: string[];
  cta: string;
}

export const engagements: Engagement[] = [
  {
    id: "business-website",
    title: "Business Website",
    projectType: "Website",
    summary: "A fast, search-ready site that explains what you do and turns visitors into inquiries.",
    fromPrice: "TODO-JOHNRY: starting price",
    timeline: "TODO-JOHNRY: typical timeline",
    includes: [
      "Custom design built around your brand",
      "Service, about and contact pages",
      "On-page SEO and structured data",
      "Contact form with email alerts",
      "Analytics and Search Console setup",
    ],
    cta: "Plan my website",
  },
  {
    id: "web-app-mvp",
    title: "Web App / MVP",
    projectType: "Web App",
    summary: "Your product's first real version: the core workflow, built properly so it can grow.",
    fromPrice: "TODO-JOHNRY: starting price",
    timeline: "TODO-JOHNRY: typical timeline",
    includes: [
      "Scoping and user flows before any code",
      "Sign-in, database and admin dashboard",
      "Core features built end to end",
      "Deployment, monitoring and handover",
    ],
    cta: "Scope my app",
  },
  {
    id: "custom-tool",
    title: "Custom Tool / Integration",
    projectType: "Custom Tool",
    summary: "Connect the tools you already use, or replace a spreadsheet with something built for the job.",
    fromPrice: "TODO-JOHNRY: starting price",
    timeline: "TODO-JOHNRY: typical timeline",
    includes: [
      "A short audit of the current workflow",
      "API and webhook integrations",
      "Automations, dashboards or internal tools",
      "Documentation your team can follow",
    ],
    cta: "Discuss my tool",
  },
];
