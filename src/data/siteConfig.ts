// Relative .ts import: scripts/studio/generate-content-seed.mjs loads this file with plain Node.
import { X_HANDLE, socialLink } from "../config/social.ts";
import { CONTACT } from "../lib/contact.ts";

export interface SiteConfig {
  name: string;
  title: string;
  tagline: string;
  handle: string;
  description: string;
  author: string;
  location: string;
  phone: string;
  /** Dialable international number, used in every tel: link. */
  phoneRaw: string;
  email: string;
  url: string;
  ogImage: string;
  links: {
    linkedin: string;
    email: string;
    phone: string;
  };
  stats: {
    label: string;
    value: string;
    sublabel?: string;
  }[];
  status: {
    availableForHire: boolean;
    text: string;
  };
  /**
   * Scheduling link (Calendly / Cal.com) for the "Book a free 30-min call"
   * buttons (src/lib/booking.ts). They hide when this is empty or a
   * TODO-JOHNRY placeholder; a calendly.com link also gets the inline
   * scheduler on /contact.
   */
  bookingUrl: string;
}

export const siteConfig: SiteConfig = {
  name: "HeyJohnry",
  title: "HeyJohnry | Johnry Fibra — Full-Stack Web Developer & Digital Solutions",
  tagline: "I build things for the web.",
  handle: X_HANDLE,
  author: "Johnry Fibra",
  location: "Cebu, Philippines",
  phone: CONTACT.phoneDisplay,
  phoneRaw: CONTACT.phoneHref.replace(/^tel:/, ""),
  email: CONTACT.email,
  description:
    "Portfolio, web projects, and technical insights of Johnry Fibra. Full-stack web developer based in Cebu, Philippines crafting high-performance web applications, digital products, and modern platforms.",
  url: "https://heyjohnry.com",
  ogImage: "/og-image.jpg",
  // Profiles from src/config/social.ts; email and phone from src/lib/contact.ts.
  // WhatsApp links use whatsappHref(page) from src/lib/contact.ts.
  links: {
    linkedin: socialLink("linkedin").url,
    email: `mailto:${CONTACT.email}`,
    phone: CONTACT.phoneHref,
  },
  status: {
    availableForHire: true,
    text: "Available for new projects & client collaborations",
  },
  // Free 30-minute call (Calendly). Turns on every "Book a free 30-min call" button.
  bookingUrl: "https://calendly.com/heyjohnry",
  stats: [
    // Years since Johnry started building for the web (2019).
    { value: `${Math.max(1, new Date().getFullYear() - 2019)}+`, label: "Years Experience", sublabel: "Modern Web & Architecture" },
    { value: "30+", label: "Projects Delivered", sublabel: "Startups & Enterprises" },
    { value: "99.9%", label: "Uptime & Speed", sublabel: "Performance Focused" },
    { value: "100%", label: "Dedicated Quality", sublabel: "Cebu, Philippines & Global" },
  ],
};
