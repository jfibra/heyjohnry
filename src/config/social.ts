/**
 * Single source of truth for HeyJohnry's social profiles and contact details.
 * Everything public reads from here: siteConfig.links, the footer, the
 * Follow & Reach Out grid, headers, the blog author box, /links and the
 * JSON-LD `sameAs` / `contactPoint`.
 */
export const SOCIAL_LINKS = [
  { id: "linkedin", label: "LinkedIn", handle: "johnry-fibra", url: "https://www.linkedin.com/in/johnry-fibra/" },
  // github.com/heyjohnry does not exist (404, checked 2026-12-12); this is the
  // account behind the site's repository. Change it here if you claim
  // the "heyjohnry" username on GitHub.
  { id: "github", label: "GitHub", handle: "jfibra", url: "https://github.com/jfibra" },
  { id: "facebook", label: "Facebook", handle: "heyjohnry", url: "https://www.facebook.com/heyjohnry" },
  { id: "instagram", label: "Instagram", handle: "@heyjohnry", url: "https://www.instagram.com/heyjohnry" },
  { id: "x", label: "X", handle: "@heyjohnry", url: "https://x.com/heyjohnry" },
  { id: "tiktok", label: "TikTok", handle: "@heyjohnry", url: "https://www.tiktok.com/@heyjohnry" },
  { id: "youtube", label: "YouTube", handle: "@heyjohnry", url: "https://www.youtube.com/@heyjohnry" },
  { id: "devto", label: "DEV", handle: "heyjohnry", url: "https://dev.to/heyjohnry" },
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

/** What Johnry posts on each platform (About → "Find me online"). */
export const SOCIAL_BLURBS: Record<SocialId, string> = {
  linkedin: "Professional updates, client work and what I'm building next.",
  github: "Code: open-source experiments and project repositories.",
  facebook: "The HeyJohnry business page: news, launches and updates.",
  instagram: "Short build videos and behind-the-scenes of client projects.",
  x: "Quick tips on Next.js, performance and shipping on the web.",
  tiktok: "Short build videos: features going from idea to live in minutes.",
  youtube: "Tutorials and full project walkthroughs.",
  devto: "Technical articles on web development, SEO and AI integrations.",
};

export function socialLink(id: SocialId): SocialLink {
  const link = SOCIAL_LINKS.find((s) => s.id === id);
  if (!link) throw new Error(`Unknown social profile: ${id}`);
  return link;
}

/** Every profile URL, for JSON-LD `sameAs` and <link rel="me">. */
export const SOCIAL_URLS: string[] = SOCIAL_LINKS.map((s) => s.url);
