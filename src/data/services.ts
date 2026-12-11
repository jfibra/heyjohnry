/**
 * Static website content (fallback when the database is unreachable, and the
 * source used to seed HeyJohnry Studio). Edit live content in /studio.
 */
export interface ServiceItem {
  slug: string;
  title: string;
  icon: string;
  badge: string | null;
  description: string;
  outcomes: string[];
}

export const servicesList: ServiceItem[] = [
  {
    slug: "web-apps",
    title: "Web Applications & Platforms",
    icon: "LayoutDashboard",
    badge: "Flagship",
    description:
      "Full-stack custom web applications, multi-tenant SaaS platforms, interactive client portals, and administrative dashboards engineered with Next.js, TypeScript, and PostgreSQL.",
    outcomes: [
      "Sub-second page rendering and edge-cached data queries",
      "Robust role-based access control and user authentication",
      "Seamless integration with third-party carrier, billing, and CRM APIs",
      "Mobile-responsive, accessible user interfaces",
    ],
  },
  {
    slug: "websites",
    title: "Marketing & Corporate Websites",
    icon: "Globe",
    badge: null,
    description:
      "High-converting, lightning-fast digital brand presences and corporate websites designed to establish authority and drive inbound conversions.",
    outcomes: [
      "Top-tier Core Web Vitals (95+ Google Lighthouse scores)",
      "Structured JSON-LD schema markup and semantic SEO architecture",
      "Zero layout shift, instant asset delivery via cloud CDNs",
      "Tailored visual identity and custom interactive elements",
    ],
  },
  {
    slug: "business-systems",
    title: "Custom Business Systems & Tools",
    icon: "Wrench",
    badge: "Automation",
    description:
      "Internal calculators, rate computation engines, automated lead routing, and workflow software designed to replace slow spreadsheets and manual tasks.",
    outcomes: [
      "Eliminate repetitive manual data entry and calculation errors",
      "Custom business logic tailored to your specific operations",
      "Direct webhook triggers and real-time database synchronizations",
      "Clean UI for rapid employee and client onboarding",
    ],
  },
  {
    slug: "ecommerce",
    title: "E-Commerce & Digital Stores",
    icon: "ShoppingBag",
    badge: null,
    description:
      "Bespoke e-commerce storefronts, payment gateway integrations, automated invoicing, and digital product delivery workflows.",
    outcomes: [
      "Frictionless checkout flows with instant payment confirmations",
      "Dynamic catalog search, real-time inventory, and filtering",
      "Optimized for high-speed mobile conversions",
      "Custom discount code engines and promotional campaigns",
    ],
  },
  {
    slug: "ai-integrations",
    title: "AI Integrations & Workflows",
    icon: "Bot",
    badge: "Next Gen",
    description:
      "Integrating cutting-edge AI models, automated content processors, vector search, and intelligent assistants into production web applications.",
    outcomes: [
      "Automated document processing, summarization, and data extraction",
      "Context-aware AI chatbots and customer assistance bots",
      "Vector embeddings and semantic search integration",
      "Reliable error handling and cost-optimized token usage",
    ],
  },
  {
    slug: "ui-ux",
    title: "UI / UX & Design Systems",
    icon: "Palette",
    badge: null,
    description:
      "Transforming complex workflows and wireframes into clean, modern component libraries and intuitive user experiences.",
    outcomes: [
      "Design systems with reusable React / Tailwind components",
      "High-contrast accessibility (WCAG AA) and responsive craft",
      "Fluid micro-animations and intuitive hover feedback",
      "Cross-browser and multi-device consistency",
    ],
  },
];
