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
    github: string;
    linkedin: string;
    email: string;
    phone: string;
    whatsapp: string;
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
   * Scheduling link (Calendly / Cal.com) for the "Book a 15-min call"
   * buttons. They stay hidden while this holds a TODO-JOHNRY placeholder.
   */
  bookingUrl: string;
}

export const siteConfig: SiteConfig = {
  name: "HeyJohnry",
  title: "HeyJohnry | Johnry Fibra — Full-Stack Web Developer & Digital Solutions",
  tagline: "I build things for the web.",
  handle: "@heyjohnry",
  author: "Johnry Fibra",
  location: "Cebu, Philippines",
  phone: "+63 919 310 3370",
  phoneRaw: "+639193103370",
  email: "build@heyjohnry.com",
  description:
    "Portfolio, web projects, and technical insights of Johnry Fibra. Full-stack web developer based in Cebu, Philippines crafting high-performance web applications, digital products, and modern platforms.",
  url: "https://heyjohnry.com",
  ogImage: "/og-image.jpg",
  links: {
    github: "https://github.com/heyjohnry",
    linkedin: "https://www.linkedin.com/in/johnry-fibra/",
    email: "mailto:build@heyjohnry.com",
    phone: "tel:+639193103370",
    whatsapp: "https://wa.me/639193103370",
  },
  status: {
    availableForHire: true,
    text: "Available for new projects & client collaborations",
  },
  bookingUrl: "TODO-JOHNRY: paste your Calendly or Cal.com 15-minute call link",
  stats: [
    // Years since Johnry started building for the web (2019).
    { value: `${Math.max(1, new Date().getFullYear() - 2019)}+`, label: "Years Experience", sublabel: "Modern Web & Architecture" },
    { value: "30+", label: "Projects Delivered", sublabel: "Startups & Enterprises" },
    { value: "99.9%", label: "Uptime & Speed", sublabel: "Performance Focused" },
    { value: "100%", label: "Dedicated Quality", sublabel: "Cebu, Philippines & Global" },
  ],
};
