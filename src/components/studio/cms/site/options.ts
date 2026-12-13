/**
 * Client-safe option lists shared by the Website → Homepage / About / Tools /
 * Skills / Testimonials / FAQs / SEO screens (and, for HOME_SECTIONS, the
 * public homepage).
 */
import { CONTENT_ICON_NAMES } from "@/app/(site)/content-icons";

/** Homepage sections that can be hidden from Studio (the hero always shows). */
export const HOME_SECTIONS = [
  { key: "marquee", label: "Crimson marquee ticker" },
  { key: "video", label: "Intro video (under the ticker)" },
  { key: "about", label: "About (“Who am I?”)" },
  { key: "services", label: "Service highlights" },
  { key: "portfolio", label: "Featured portfolio" },
  { key: "tools", label: "Developer tools spotlight" },
  { key: "resume", label: "Resume (experience & highlights)" },
  { key: "skills", label: "Shipped in production (tool grid)" },
  { key: "clients", label: "Client / platform band" },
  { key: "testimonials", label: "Testimonials (only when there is a real one)" },
  { key: "faq", label: "FAQ" },
  { key: "blog", label: "Latest from the blog (hides after 120 days without a new post)" },
  { key: "contact", label: "Contact form" },
] as const;

export type HomeSectionKey = (typeof HOME_SECTIONS)[number]["key"];

export const HOME_SECTION_KEYS = HOME_SECTIONS.map((s) => s.key) as HomeSectionKey[];

export const ICON_OPTIONS = CONTENT_ICON_NAMES.map((name) => ({ value: name, label: name }));

/** Known FAQ placements; the column is free text so other values are kept. */
export const FAQ_PLACEMENTS = [
  { value: "homepage", label: "Homepage" },
  { value: "services", label: "Services page" },
  { value: "about", label: "About page" },
  { value: "contact", label: "Contact page" },
  { value: "tools", label: "Tools directory" },
] as const;

export const SKILL_PLACEMENTS = [
  { value: "about", label: "About page (skill groups)" },
  { value: "homepage", label: "Homepage (skill bars)" },
  { value: "both", label: "Both" },
] as const;

/** Values the public experience timeline understands. */
export const EMPLOYMENT_TYPES = ["Full-time", "Contract / Freelance", "Open Source"] as const;

export const CHANGE_FREQUENCIES = ["always", "hourly", "daily", "weekly", "monthly", "yearly", "never"] as const;

export const SITEMAP_PRIORITIES = ["1.0", "0.9", "0.8", "0.7", "0.6", "0.5", "0.4", "0.3", "0.2", "0.1", "0.0"] as const;

export const REDIRECT_CODES = [
  { value: "308", label: "308 — Permanent (keeps method)" },
  { value: "301", label: "301 — Permanent" },
  { value: "307", label: "307 — Temporary (keeps method)" },
  { value: "302", label: "302 — Temporary" },
] as const;

/** Search snippet guidance used by the SEO editor and checklist. */
export const SEO_LIMITS = { titleMax: 60, descriptionMin: 50, descriptionMax: 160 } as const;
