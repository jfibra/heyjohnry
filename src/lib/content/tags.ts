/** Cache tags for public website content. Studio mutations revalidate these. */
export const CONTENT_TAGS = {
  projects: "content:projects",
  posts: "content:posts",
  services: "content:services",
  tools: "content:tools",
  faqs: "content:faqs",
  testimonials: "content:testimonials",
  skills: "content:skills",
  experiences: "content:experiences",
  settings: "content:settings",
  seo: "content:seo",
} as const;

export type ContentTag = (typeof CONTENT_TAGS)[keyof typeof CONTENT_TAGS];
