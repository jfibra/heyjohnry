export interface Project {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  description: string;
  longDescription?: string;
  category: "Full Stack" | "Web Apps" | "SaaS & Finance" | "Platform & Marketplace" | "Healthcare & Web" | "Enterprise & BPO" | "Event & PropTech" | "E-Commerce & Brand";
  tags: string[];
  image?: string;
  liveUrl?: string;
  githubUrl?: string;
  featured: boolean;
  badge?: string;
  clientName?: string;
  clientLocation?: string;
  metrics?: string[];
  challenges?: string;
  solutions?: string;
}

export const projectCategories = [
  "All",
  "Full Stack",
  "Web Apps",
  "SaaS & Finance",
  "Platform & Marketplace",
  "Enterprise & BPO",
  "Event & PropTech",
] as const;

export const projects: Project[] = [
  {
    id: "alienshipper",
    slug: "alienshipper",
    title: "AlienShipper",
    tagline: "Intergalactic Shipping Solutions & Rate Calculator",
    description:
      "A modern, high-speed discount shipping platform connecting e-commerce merchants and businesses to up to 87% savings across USPS, UPS, and FedEx carriers with instant rate calculation and automated workflows.",
    longDescription:
      "AlienShipper is an innovative logistics web platform designed to streamline domestic and international package shipping. Built with high-performance Next.js and API integrations, it offers live rate calculations, seamless carrier discounts, batch processing, and a responsive customer portal.",
    category: "Web Apps",
    tags: ["Next.js", "TypeScript", "Tailwind CSS", "Carrier APIs", "Rate Engine", "Supabase"],
    image: "/images/projects/alienshipper.jpg",
    liveUrl: "https://alienshipper.com",
    featured: true,
    badge: "Live Platform",
    metrics: [
      "Up to 87% carrier rate discounts",
      "Instant multi-carrier rate calculations",
      "50K+ shippers supported across systems",
    ],
    challenges:
      "Integrating disparate carrier APIs (USPS, UPS, FedEx) while delivering instant sub-second rate calculations without layout shift.",
    solutions:
      "Engineered edge-cached API routes, optimized state handling, and designed an intuitive calculator UI with clear visual comparisons.",
  },
  {
    id: "homes-ph",
    slug: "homes-ph",
    title: "Homes.ph",
    tagline: "Philippine Real Estate Marketplace & Agent Portal",
    description:
      "The premier nationwide property marketplace in the Philippines connecting property buyers, investors, and licensed brokers with verified residential and commercial listings across all regions.",
    longDescription:
      "Homes.ph is a high-traffic nationwide property platform featuring intelligent search filters, dynamic regional mapping, broker lead management, mortgage computation tools, and comprehensive property showcases.",
    category: "Platform & Marketplace",
    tags: ["Next.js", "React", "TypeScript", "PostgreSQL", "Tailwind CSS", "SEO Architecture"],
    image: "/images/projects/homes-ph.jpg",
    liveUrl: "https://homes.ph",
    featured: true,
    badge: "Flagship Portal",
    metrics: [
      "Nationwide Philippine real estate coverage",
      "Multi-region geo search & filter engine",
      "Verified broker & property directory",
    ],
    challenges:
      "Managing massive real estate datasets, high media volume, and maintaining fast search indexing and SEO ranking across thousands of property pages.",
    solutions:
      "Implemented server-side rendering with incremental static regeneration (ISR), structured JSON-LD schema, and high-performance cloud media storage.",
  },
  {
    id: "asian-real-estate-summit",
    slug: "asian-real-estate-summit",
    title: "Asian Real Estate Summit (ARES)",
    tagline: "Asia's Premier Biennial Real Estate & PropTech Conference",
    description:
      "International conference and summit platform for ARES in Bangkok, Thailand, uniting over 400+ real estate leaders, developers, and proptech pioneers with interactive video teasers, speaker lineups, and registration funnels.",
    longDescription:
      "Built for the prestigious Asian Real Estate Summit organized with Filipino Homes. The web platform features high-impact cinematic video embeds, speaker schedules, ticket booking integration, and multimedia galleries.",
    category: "Event & PropTech",
    tags: ["Next.js", "Tailwind CSS", "Video Player", "Event Ticketing", "AWS S3 Assets", "Responsive Design"],
    image: "/images/projects/asian-real-estate-summit.jpg",
    liveUrl: "https://asianrealestatesummit.com",
    featured: true,
    badge: "International Summit",
    metrics: [
      "400+ International attendees & delegates",
      "12+ Keynote speaker profiles & tracks",
      "High-definition video & gallery showcase",
    ],
    challenges:
      "Delivering an immersive visual experience with video trailers and high-res photography while maintaining rapid load times on mobile devices.",
    solutions:
      "Leveraged AWS S3 cloud media streaming, responsive poster fallbacks, and sleek glassmorphic interactive elements.",
  },
  {
    id: "mytallybee",
    slug: "mytallybee",
    title: "MyTallyBee",
    tagline: "Remote QuickBooks Online Bookkeeping & Accounting SaaS",
    description:
      "Specialized financial SaaS platform providing small businesses with certified QuickBooks Online ProAdvisor bookkeeping, monthly reconciliations, audit-ready compliance, and transparent pricing.",
    longDescription:
      "MyTallyBee provides clean, accurate financial management for growing businesses. The web platform showcases service tiers, interactive financial dashboard previews, automated appointment scheduling, and customer testimonials.",
    category: "SaaS & Finance",
    tags: ["Next.js", "TypeScript", "Tailwind CSS", "Financial UI", "Calendly API", "Lead Conversion"],
    image: "/images/projects/mytallybee.jpg",
    liveUrl: "https://mytallybee.com",
    featured: true,
    badge: "Financial SaaS",
    metrics: [
      "98% Audit-ready compliance rate",
      "Direct QuickBooks ProAdvisor certification",
      "Interactive consultation scheduling",
    ],
    challenges:
      "Translating complex financial services into a friendly, clear, high-converting digital landing experience.",
    solutions:
      "Built animated financial SVG charts, structured feature breakdowns, clear FAQ accordions, and frictionless quote request flows.",
  },
  {
    id: "oc-hospital-beds",
    slug: "oc-hospital-beds",
    title: "OC Hospital Beds",
    tagline: "Southern California Medical Equipment Rental Platform",
    description:
      "Comprehensive healthcare and hospital bed rental portal serving Orange County, Los Angeles, San Diego, Riverside, and San Bernardino with quote generation and multi-channel patient support.",
    longDescription:
      "A dedicated home medical equipment platform allowing patients and caregivers to explore hospital bed configurations, therapeutic mattresses, and mobility accessories with same-day delivery coordination.",
    category: "Healthcare & Web",
    tags: ["Next.js", "React", "Local SEO", "Tailwind CSS", "Schema.org", "Lead Funnel"],
    image: "/images/projects/oc-hospital-beds.jpg",
    liveUrl: "https://www.ochospitalbeds.com/",
    featured: true,
    badge: "Healthcare Platform",
    metrics: [
      "5 Southern California counties served",
      "24/7 Multi-channel support integration",
      "Structured MedicalBusiness Schema markup",
    ],
    challenges:
      "Ensuring local search prominence across multiple California counties and making medical equipment selection straightforward for families.",
    solutions:
      "Implemented comprehensive local SEO geo-tagging, schema structured data, clean product categorization, and 1-click phone and quote routing.",
  },
  {
    id: "signature-outsourcing",
    slug: "signature-outsourcing",
    title: "Signature Outsourcing",
    tagline: "Offshore Staffing & Remote Engineering Talent BPO",
    description:
      "Corporate offshore staffing and remote talent platform connecting international enterprises with top engineering, quantity surveying, CAD drafting, and structural design professionals in the Philippines.",
    longDescription:
      "Signature Outsourcing helps companies scale their technical workforce while cutting costs by up to 75%. The website presents dedicated staffing roles, recruitment workflows, and direct enterprise inquiry funnels.",
    category: "Enterprise & BPO",
    tags: ["Responsive Web", "BPO Platform", "Talent Showcase", "Lead Generation", "Tailwind CSS"],
    image: "/images/projects/signature-outsourcing.jpg",
    liveUrl: "http://signatureoutsourcing.com/",
    featured: false,
    badge: "Enterprise Staffing",
    metrics: [
      "Up to 75% client cost reduction",
      "Specialized in CAD & Engineering staffing",
      "Streamlined candidate recruitment funnel",
    ],
    challenges:
      "Articulating enterprise staffing capabilities and specialized technical roles clearly to international corporate clients.",
    solutions:
      "Designed clean modular staffing cards, clear workflow diagrams, and direct contact inquiry channels.",
  },
  {
    id: "global-partners",
    slug: "global-partners",
    title: "Global Partners",
    tagline: "International Real Estate Affiliate & OFW Partner Network",
    description:
      "A global affiliate and network platform by Filipino Homes connecting overseas Filipino workers (OFWs) and international property investors with accredited real estate developments and investment partnerships.",
    longDescription:
      "Global Partners empowers Filipinos worldwide to participate in real estate brokerage and property investments with dedicated regional chapters, partner resources, and onboarding portals.",
    category: "Platform & Marketplace",
    tags: ["React", "Vite", "Affiliate Network", "International Portal", "Tailwind CSS"],
    image: "/images/projects/global-partners.jpg",
    liveUrl: "http://globalpartners.ph/",
    featured: false,
    badge: "Global Network",
    metrics: [
      "Global OFW & partner reach",
      "Real-time affiliate inquiry handling",
      "Direct integration with Filipino Homes",
    ],
    challenges:
      "Creating a unified platform for agents and partners dispersed across multiple international time zones.",
    solutions:
      "Built a modern, lightweight single-page application with instant asset delivery and streamlined registration.",
  },
  {
    id: "barako-brews",
    slug: "barako-brews",
    title: "Barako Brews",
    tagline: "Artisanal Philippine Craft Beer & Brewery Showcase",
    description:
      "A distinct digital brand experience for Barako Brews, celebrating authentic Philippine craft beer brewing, local ingredients, and brewery newsletter community updates.",
    longDescription:
      "A vibrant brand website capturing the artisanal spirit of craft beer in the Philippines with high-impact typography, brewery storytelling, and community newsletter registration.",
    category: "E-Commerce & Brand",
    tags: ["Brand Experience", "E-Commerce", "Digital Storytelling", "Responsive Layout"],
    image: "/images/projects/barako-brews.jpg",
    liveUrl: "https://barakobrews.com",
    featured: false,
    badge: "Craft Beverage",
    metrics: [
      "Authentic Philippine brand identity",
      "Integrated community newsletter",
      "Optimized mobile browsing experience",
    ],
    challenges:
      "Establishing an unmistakable craft brand identity online that translates the sensory experience of craft brewing.",
    solutions:
      "Implemented rich serif typography (Playfair Display), bold artisanal color palettes, and responsive storytelling sections.",
  },
];

export const initialProjects = projects;
