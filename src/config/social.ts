/**
 * Single source of truth for HeyJohnry's social profiles and contact details.
 * Everything public reads from here: siteConfig.links, the footer, the
 * Follow & Reach Out grid, headers, the blog author box, /links and the
 * JSON-LD `sameAs` / `contactPoint`.
 */
export const SOCIAL_LINKS = [
  {
    id: "linkedin",
    label: "LinkedIn",
    handle: "johnry-fibra",
    url: "https://www.linkedin.com/in/johnry-fibra/",
    description: "Professional updates, client work and what I'm building next.",
  },
  {
    id: "facebook",
    label: "Facebook",
    handle: "heyjohnry",
    url: "https://www.facebook.com/heyjohnry",
    description: "The HeyJohnry business page: news, launches and updates.",
  },
  {
    id: "instagram",
    label: "Instagram",
    handle: "@heyjohnry",
    url: "https://www.instagram.com/heyjohnry",
    description: "Short build videos and behind-the-scenes of client projects.",
  },
  {
    id: "x",
    label: "X",
    handle: "@heyjohnry",
    url: "https://x.com/heyjohnry",
    description: "Quick tips on Next.js, performance and shipping on the web.",
  },
  {
    id: "tiktok",
    label: "TikTok",
    handle: "@heyjohnry",
    url: "https://www.tiktok.com/@heyjohnry",
    description: "Short build videos: features going from idea to live in minutes.",
  },
  {
    id: "youtube",
    label: "YouTube",
    handle: "@heyjohnry",
    url: "https://www.youtube.com/@heyjohnry",
    description: "Tutorials and full project walkthroughs.",
  },
  {
    id: "devto",
    label: "DEV",
    handle: "heyjohnry",
    url: "https://dev.to/heyjohnry",
    description: "Technical articles on web development, SEO and AI integrations.",
  },
] as const;

export type SocialLink = (typeof SOCIAL_LINKS)[number];
export type SocialId = SocialLink["id"];

export const CONTACT = {
  email: "build@heyjohnry.com",
  phoneDisplay: "+63 919 310 3370",
  phoneHref: "tel:+639193103370",
  whatsapp: "https://wa.me/639193103370",
};

/** X / Twitter handle for metadata (twitter:site, twitter:creator). */
export const X_HANDLE = "@heyjohnry";

export function socialLink(id: SocialId): SocialLink {
  const link = SOCIAL_LINKS.find((s) => s.id === id);
  if (!link) throw new Error(`Unknown social profile: ${id}`);
  return link;
}

/** Every profile URL, for JSON-LD `sameAs` and <link rel="me">. */
export const SOCIAL_URLS: string[] = SOCIAL_LINKS.map((s) => s.url);
