/**
 * Default values for settings documents. Used when the database is
 * unreachable and to fill keys missing from older stored documents.
 */
import { siteConfig } from "@/data/siteConfig";
import { socialLink } from "@/config/social";
import { homepageContent } from "@/data/homepage";
import { aboutContent } from "@/data/about";
import type { SettingsMap } from "@/lib/studio/types";

export const SETTINGS_DEFAULTS: SettingsMap = {
  profile: {
    full_name: siteConfig.author,
    brand_name: siteConfig.name,
    professional_title: "Full-Stack Web Developer",
    tagline: siteConfig.tagline,
    bio: siteConfig.description,
    email: siteConfig.email,
    phone: siteConfig.phone,
    phone_raw: siteConfig.phoneRaw,
    location: siteConfig.location,
    avatar_url: "/johnry-fibra-profile.jpg",
    socials: {
      github: socialLink("github").url,
      linkedin: socialLink("linkedin").url,
      twitter: socialLink("x").url,
      facebook: socialLink("facebook").url,
      instagram: socialLink("instagram").url,
      youtube: socialLink("youtube").url,
    },
  },
  business: {
    available_for_hire: siteConfig.status.availableForHire,
    availability_text: siteConfig.status.text,
    preferred_project_types: ["Web App", "SaaS Platform", "Website", "Custom Tool", "AI Integration"],
    budget_options: ["Under $2,000", "$2,000 - $5,000", "$5,000 - $10,000", "$10,000+", "Flexible / Undecided"],
    timeline_options: ["Urgent (< 2 weeks)", "1 - 2 Months", "2 - 3 Months", "Flexible"],
    default_currency: "USD",
    public_email: siteConfig.email,
    public_phone: siteConfig.phone,
    location: siteConfig.location,
  },
  homepage: homepageContent,
  about: aboutContent,
  analytics: {
    enabled: true,
    consent_mode: "notice",
    respect_gpc: true,
    raw_retention_days: 395,
    live_window_minutes: 5,
    exclude_studio_browsers: true,
    timezone: "Asia/Manila",
  },
  notifications: {
    email_on_new_lead: true,
    lead_email_recipient: siteConfig.email,
    deadline_days_ahead: 3,
    follow_up_reminders: true,
    analytics_milestones: true,
  },
  monitoring: {
    uptime_enabled: true,
    target_url: siteConfig.url,
    slow_response_ms: 2500,
    alert_on_down: true,
  },
  integrations: {
    search_console: { property: "sc-domain:heyjohnry.com" },
    email_provider: "smtp",
  },
};

/** Shallow-merge a stored document over its defaults. */
export function withDefaults<K extends keyof SettingsMap>(key: K, value: unknown): SettingsMap[K] {
  const base = SETTINGS_DEFAULTS[key];
  if (!value || typeof value !== "object" || Array.isArray(value)) return base;
  return { ...base, ...(value as Partial<SettingsMap[K]>) };
}
