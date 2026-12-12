/**
 * Static website content (fallback when the database is unreachable, and the
 * source used to seed HeyJohnry Studio). Edit live content in /studio.
 */
import type { AboutSettings } from "../lib/studio/types";

/** Years since Johnry started building for the web (2019). */
const CAREER_YEARS = Math.max(1, new Date().getFullYear() - 2019);

export const aboutContent: AboutSettings = {
  banner_subtitle:
    "Full-stack web architect, product builder, and creator of free web tools based in Cebu, Philippines.",
  eyebrow: "WHO AM I",
  headline: "TURNING IDEAS INTO REAL DIGITAL PRODUCTS",
  biography: [
    "Based in Cebu, Philippines, I build high-performance web applications, specialized SaaS platforms, enterprise systems, and free browser utilities for creators.",
    `Over the past ${CAREER_YEARS}+ years, I've engineered everything from multi-carrier discount shipping calculators handling 50K+ shipments to nationwide Philippine property portals and international summit platforms in Bangkok.`,
  ],
  availability_label: "Open for Client Projects",
  profile_image: "/917464222_4828860537398447_3708970638015089192_n.avif.jpeg",
  profile_image_caption: "Full-Stack Software Engineer",
  principles: [
    {
      icon: "Compass",
      title: "Utility First",
      description:
        "Pretty interfaces mean nothing if the product doesn't solve real human or business problems efficiently. Every line of code delivers measurable utility.",
    },
    {
      icon: "Zap",
      title: "Obsessive Performance",
      description:
        "Speed is a core feature. Sub-second queries, minimal bundle sizes, edge rendering, and zero layout shift make digital products feel effortless.",
    },
    {
      icon: "Heart",
      title: "Craft & Reliability",
      description:
        "Clean architecture, thorough validation, and strict typing. Code that is easy to maintain, scale, and hand off to teams long after deployment.",
    },
  ],
};
