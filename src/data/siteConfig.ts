export interface SiteConfig {
  name: string;
  title: string;
  tagline: string;
  handle: string;
  description: string;
  author: string;
  location: string;
  phone: string;
  phoneRaw: string;
  email: string;
  url: string;
  ogImage: string;
  links: {
    github: string;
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
}

export const siteConfig: SiteConfig = {
  name: "HeyJohnry",
  title: "HeyJohnry | Johnry Fibra — Full-Stack Web Developer & Digital Solutions",
  tagline: "I build things for the web.",
  handle: "@heyjohnry",
  author: "Johnry Fibra",
  location: "Cebu, Philippines",
  phone: "+63 919 310 3370",
  phoneRaw: "09193103370",
  email: "build@heyjohnry.com",
  description:
    "Portfolio, web projects, and technical insights of Johnry Fibra. Full-stack web developer based in Cebu, Philippines crafting high-performance web applications, digital products, and modern platforms.",
  url: "https://heyjohnry.com",
  ogImage: "/og-image.png",
  links: {
    github: "https://github.com/heyjohnry",
    linkedin: "https://www.linkedin.com/in/johnry-fibra/",
    email: "mailto:build@heyjohnry.com",
    phone: "tel:09193103370",
  },
  status: {
    availableForHire: true,
    text: "Available for new projects & client collaborations",
  },
  stats: [
    { value: "5+", label: "Years Experience", sublabel: "Modern Web & Architecture" },
    { value: "30+", label: "Projects Delivered", sublabel: "Startups & Enterprises" },
    { value: "99.9%", label: "Uptime & Speed", sublabel: "Performance Focused" },
    { value: "100%", label: "Dedicated Quality", sublabel: "Cebu, Philippines & Global" },
  ],
};
