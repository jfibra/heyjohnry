export interface Project {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  description: string;
  longDescription?: string;
  /** Free-form; managed in HeyJohnry Studio → Portfolio */
  category: string;
  tags: string[];
  image: string;
  imageAlt?: string;
  liveUrl: string;
  githubUrl?: string;
  featured: boolean;
  badge?: string;
  clientName?: string;
  clientLocation?: string;
  metrics?: string[];
  challenges?: string;
  solutions?: string;
  seoTitle?: string;
  seoDescription?: string;
  ogImage?: string;
  gallery?: { url: string; alt: string | null; caption: string | null }[];
}

export const projectCategories = [
  "All",
  "Media & Publishing",
  "E-Commerce & Research",
  "Healthcare & Biotech",
  "Local Service & Rentals",
  "Hospitality & Events",
  "Enterprise & BPO",
] as const;

export const projects: Project[] = [
  {
    id: "fieldnote",
    slug: "fieldnote",
    title: "Fieldnote",
    tagline: "Stories worth knowing. — Independent Digital Publication",
    description:
      "An independent digital publication covering travel, places, people, business, technology, food and lifestyle, built with Next.js.",
    longDescription:
      "Fieldnote is an independent digital publication I designed, built and run. It covers seven sections: Travel, Places, People, Business, Technology, Food and Lifestyle. Its tagline is \"Stories worth knowing.\" The goal was a fast, readable news site that works for both readers and search engines, and that's easy to publish to every day.",
    category: "Media & Publishing",
    tags: ["Next.js", "Tailwind CSS", "Vercel", "Vercel Blob", "SEO", "Publishing"],
    image: "/images/projects/fieldnote/fieldnote-home-desktop.webp",
    imageAlt:
      "Fieldnote homepage with the lead story, two featured stories, latest ticker, and seven-section navigation",
    liveUrl: "https://fieldnote.news",
    featured: true,
    badge: "Own Publication",
    clientName: "Fieldnote (Own Product)",
    clientLocation: "Cebu, Philippines",
    metrics: [
      "Seven topic sections (Travel, Places, People, Business, Technology, Food, Lifestyle), each with its own page and site search",
      "Light and dark mode toggled in the header via CSS custom properties",
      "Public read-only REST API (/developers) with OpenAPI 3.1 spec, RSS feeds (/rss.xml) and HMAC-SHA256 webhooks",
      "NewsMediaOrganization, WebSite SearchAction, NewsArticle and BreadcrumbList JSON-LD structured data",
      "Dedicated newsroom trust pages: About, Editorial Policy, Corrections, Contact, Privacy and Terms",
      "Newsletter sign-up (Stay Connected), strict CSP and HSTS security headers, and Vercel Blob image delivery",
    ],
    challenges:
      "A news site has to load fast on phones, keep hundreds of article pages discoverable in search, and make publishing quick. It also needs clear trust pages (editorial policy, corrections) that readers and search engines expect from a real publication.",
    solutions:
      "Built with the Next.js App Router on Vercel with prerendered articles and section pages, light and dark themes, NewsArticle and NewsMediaOrganization JSON-LD, XML sitemap, RSS feeds, a CORS-enabled public REST API with OpenAPI 3.1 spec, and HMAC-SHA256 outgoing webhooks.",
    seoTitle: "Fieldnote: Next.js News Site Case Study | HeyJohnry",
    seoDescription:
      "Case study of Fieldnote (fieldnote.news), a live Next.js digital publication with seven sections, dark mode, RSS feeds, structured data and a REST API.",
    ogImage: "/images/projects/fieldnote/fieldnote-og.jpg",
    gallery: [
      {
        url: "/images/projects/fieldnote/fieldnote-home-desktop.webp",
        alt: "Fieldnote homepage with the lead story, two featured stories, latest ticker, and seven-section navigation",
        caption: "Homepage (desktop, light mode) — lead story, two featured stories, Latest ticker, and seven-section masthead",
      },
      {
        url: "/images/projects/fieldnote/fieldnote-home-dark.webp",
        alt: "Fieldnote homepage in dark mode with deep navy canvas, crisp white headlines, and section navigation",
        caption: "Dark mode — toggled from the header using CSS custom properties (#0D1422 navy canvas)",
      },
      {
        url: "/images/projects/fieldnote/fieldnote-article.webp",
        alt: "Fieldnote article layout showing headline, deck, Fieldnote Desk byline, reading time, share bar, and related stories sidebar",
        caption: "Article page — Encode Sans Condensed headings, Oxygen body copy, byline, reading time, and related stories",
      },
      {
        url: "/images/projects/fieldnote/fieldnote-section.webp",
        alt: "Fieldnote Travel section page displaying topic header and curated travel stories",
        caption: "Section page (/travel) — dedicated topic archive with colour-coded category labels",
      },
      {
        url: "/images/projects/fieldnote/fieldnote-home-desktop-full.webp",
        alt: "Full-page desktop view of Fieldnote homepage showing lead story, Technology and Business desks, newsletter sign-up, and Editor's Picks",
        caption: "Full homepage flow — topic desks, Stay Connected newsletter, and Editor's Picks",
      },
      {
        url: "/images/projects/fieldnote/fieldnote-mobile-home.webp",
        alt: "Fieldnote mobile homepage on a phone screen with responsive masthead, latest ticker, and stacked story cards",
        caption: "Mobile homepage (390×844) — responsive masthead, Latest ticker, and stacked story cards",
      },
      {
        url: "/images/projects/fieldnote/fieldnote-mobile-article.webp",
        alt: "Fieldnote mobile article view showing readable condensed headline, summary deck, metadata, and hero photo",
        caption: "Mobile article view (390×844) — tuned reading measure and type scale for phones",
      },
    ],
  },
  {
    id: "oc-hospital-beds",
    slug: "oc-hospital-beds",
    title: "OC Hospital Beds",
    tagline: "Southern California Medical Equipment & Hospital Bed Rental Platform",
    description:
      "Comprehensive home medical equipment and electric hospital bed rental portal serving Southern California with free delivery, white-glove setup, quote generation, and 24/7 patient support.",
    longDescription:
      "OC Hospital Beds enables families, caregivers, and healthcare coordinators across Orange County, Los Angeles, San Diego, Riverside, and San Bernardino to compare hospital bed configurations, therapeutic mattresses, and mobility accessories with fast delivery and 24/7 support.",
    category: "Healthcare & Biotech",
    tags: ["Next.js", "TypeScript", "Local SEO", "Tailwind CSS", "Schema.org", "Lead Funnel"],
    image: "/images/projects/oc-hospital-beds.jpg",
    liveUrl: "https://www.ochospitalbeds.com",
    featured: true,
    badge: "Healthcare Platform",
    clientName: "OC Hospital Beds",
    clientLocation: "Southern California, USA",
    metrics: [
      "5 Southern California counties served",
      "Free delivery, setup & 24/7 patient support",
      "MedicalBusiness Schema & geo-targeted local SEO",
    ],
    challenges:
      "Ensuring strong local search visibility across five California counties while making medical bed selection clear and stress-free for families.",
    solutions:
      "Engineered structured MedicalBusiness JSON-LD, county-level SEO landing pages, clear equipment catalogs, and one-click phone and quote routing.",
  },
  {
    id: "peptide-punch",
    slug: "peptide-punch",
    title: "Peptide Punch",
    tagline: "Next-Gen High-Purity Research Peptides Storefront",
    description:
      "Dark, high-impact e-commerce storefront for ultra-pure, third-party tested research peptides featuring multi-faceted category, dosage, formulation, and price-range filtering with expedited cold shipping.",
    longDescription:
      "Peptide Punch delivers a sleek laboratory-grade shopping experience for research compounds (BPC-157, GHK-Cu, Glow 70, longevity, and recovery peptides) complete with purity badges, cold-ship indicators, reseller onboarding, and interactive catalog filtering.",
    category: "E-Commerce & Research",
    tags: ["Next.js", "TypeScript", "Tailwind CSS", "E-Commerce", "Faceted Search", "Cold-Chain UI"],
    image: "/images/projects/peptide-punch.jpg",
    liveUrl: "https://peptidepunch.com",
    featured: true,
    badge: "Research E-Commerce",
    clientName: "Peptide Punch",
    clientLocation: "United States",
    metrics: [
      "99%+ third-party tested purity indicators",
      "Real-time category, dosage & price-range filtering",
      "Dedicated reseller & customer account workflows",
    ],
    challenges:
      "Presenting technical dosage, formulation, and purity data in a high-contrast dark UI that stays fast and effortless to filter on both desktop and mobile.",
    solutions:
      "Built a responsive dark-mode storefront with instant client-side faceted filtering, clear cold-ship badges, and streamlined checkout flows.",
  },
  {
    id: "chiloquin-lawn-care",
    slug: "chiloquin-lawn-care",
    title: "Chiloquin Lawn Care",
    tagline: "ODF Award-Winning Fire Abatement, Lot Clearing & Lawn Care",
    description:
      "Service platform for an Oregon Department of Forestry Award of Merit winner specializing in wildfire defense, defensible space fuels reduction, heavy brush clearing, and all-season lawn care across Klamath County.",
    longDescription:
      "Chiloquin Lawn Care & Fire Abatement pairs high-trust local credibility with instant service booking, free quote funnels, a customer portal, and seamless cross-linking to its sister heavy equipment rental fleet in Chiloquin, Oregon.",
    category: "Local Service & Rentals",
    tags: ["Next.js", "Tailwind CSS", "Booking Funnel", "Customer Portal", "Local SEO"],
    image: "/images/projects/chiloquin-lawn-care.jpg",
    liveUrl: "https://chiloquinlawncare.com",
    featured: true,
    badge: "ODF Award Winner",
    clientName: "Chiloquin Lawn Care & Fire Abatement",
    clientLocation: "Chiloquin & Klamath County, OR",
    metrics: [
      "Oregon Dept. of Forestry Award of Merit showcase",
      "Integrated online service booking & quote requests",
      "Connected customer portal & equipment fleet hub",
    ],
    challenges:
      "Communicating both residential lawn maintenance and heavy wildfire-defense lot clearing clearly to Klamath County property owners.",
    solutions:
      "Designed a rugged, high-contrast hero and modular service breakdown with prominent phone/quote CTAs and fast local SEO architecture.",
  },
  {
    id: "chiloquin-equipment-rentals",
    slug: "chiloquin-equipment-rentals",
    title: "Chiloquin Equipment Rentals",
    tagline: "Heavy Machinery Fleet & Job-Site Equipment Reservation Platform",
    description:
      "Heavy equipment and tool rental platform offering John Deere track loaders and excavators delivered directly to Klamath County job sites in Chiloquin, Agency Lake, Fort Klamath, and Sprague River.",
    longDescription:
      "Built for contractors and landowners in Southern Oregon, Chiloquin Equipment Rentals streamlines fleet browsing, daily/weekly rate transparency, custom quotes, and online machine reservations with live dispatch status.",
    category: "Local Service & Rentals",
    tags: ["Next.js", "TypeScript", "Fleet Reservations", "Tailwind CSS", "Quote Engine"],
    image: "/images/projects/chiloquin-equipment-rentals.jpg",
    liveUrl: "https://chiloquinequipmentrentals.com",
    featured: true,
    badge: "Heavy Machinery",
    clientName: "Chiloquin Heavy Equipment & Tool Rentals",
    clientLocation: "Chiloquin, Oregon",
    metrics: [
      "Direct Klamath County job-site delivery dispatch",
      "Online machine reservation & custom quote flow",
      "Dedicated fleet catalog with transparent rates",
    ],
    challenges:
      "Making heavy machinery reservations, delivery areas, and rental rates effortless for contractors booking from the field on mobile devices.",
    solutions:
      "Engineered a bold industrial UI with one-click reservation flows, clear fleet availability, and mobile-first quote capture.",
  },
  {
    id: "barako-brews",
    slug: "barako-brews",
    title: "BarakoBrews",
    tagline: "Southern California Mobile Coffee & Espresso Bar Catering",
    description:
      "Editorial hospitality website for Southern California's premier mobile espresso bar catering weddings, brand activations, and private celebrations with specialty coffee and modern Filipino brews.",
    longDescription:
      "BarakoBrews captures the warmth of artisanal mobile coffee catering through rich espresso-toned design, interactive service packages, curated drink menus, event galleries, and frictionless quote requests.",
    category: "Hospitality & Events",
    tags: ["Next.js", "Tailwind CSS", "Event Catering", "Quote Funnel", "Brand Design"],
    image: "/images/projects/barako-brews.jpg",
    liveUrl: "https://barakobrews.com",
    featured: true,
    badge: "Mobile Coffee Bar",
    clientName: "BarakoBrews Mobile Coffee Catering",
    clientLocation: "Southern California, USA",
    metrics: [
      "Weddings, corporate activations & private events",
      "Curated packages, drink menus & visual gallery",
      "High-converting mobile-first quote request flow",
    ],
    challenges:
      "Translating the sensory, boutique hospitality feel of a live mobile espresso cart into a high-converting digital booking experience.",
    solutions:
      "Crafted a warm espresso-and-cream visual system with expressive typography, clear event packages, and frictionless quote CTAs.",
  },
  {
    id: "peptide-health-digest",
    slug: "peptide-health-digest",
    title: "Peptide Health Digest",
    tagline: "Evidence-Based Bioactive Peptide Research & Knowledge Platform",
    description:
      "Structured biomedical research repository indexing 20+ bioactive peptides, 16+ peer-reviewed clinical studies, pharmacokinetic profiles, reconstitution guides, and an educational dosage calculator.",
    longDescription:
      "Peptide Health Digest organizes complex clinical literature, receptor mechanisms, PubMed/DOI-traceable citations, and research guides into an accessible, searchable scientific knowledge graph.",
    category: "Healthcare & Biotech",
    tags: ["Next.js", "TypeScript", "Knowledge Graph", "Dosage Calculator", "Clinical Search"],
    image: "/images/projects/peptide-health-digest.jpg",
    liveUrl: "https://peptidehealthdigest.com",
    featured: true,
    badge: "Biomedical Research",
    clientName: "Peptide Health Digest",
    clientLocation: "Global",
    metrics: [
      "20+ indexed bioactive peptides & 8 research domains",
      "16+ clinical studies with PubMed & DOI citations",
      "Built-in reconstitution & dosage calculator",
    ],
    challenges:
      "Structuring dense clinical studies, molecular pathways, and preparation math so researchers can search and cross-reference data effortlessly.",
    solutions:
      "Architected a clean scientific UI with live compound search, categorized research hubs, traceable citations, and an interactive calculator.",
  },
  {
    id: "inspira-peptides",
    slug: "inspira-peptides",
    title: "Inspira Peptide Labs",
    tagline: "USA-Made Research Peptides Catalog, COA Lookup & Admin Portal",
    description:
      "Full-featured catalog and operations platform for Inspira Peptide Labs showcasing 95+ research-grade compounds with COA verification lookup, grid/table views, multi-parameter filtering, and an admin dashboard.",
    longDescription:
      "Inspira Peptide Labs combines a clean clinical storefront with a full-stack admin dashboard, Certificate of Analysis (COA) lookup, reseller portal, dosage/formulation filters, and cold-ship inventory tracking.",
    category: "E-Commerce & Research",
    tags: ["Next.js", "TypeScript", "Admin Dashboard", "COA Lookup", "E-Commerce", "Tailwind CSS"],
    image: "/images/projects/inspira-peptides.jpg",
    liveUrl: "https://v0-inspira-peptides.vercel.app",
    featured: true,
    badge: "Full-Stack Catalog",
    clientName: "Inspira Peptide Labs",
    clientLocation: "United States",
    metrics: [
      "95+ research-grade compounds with ≥99% purity",
      "Interactive COA Lookup & Grid/Table catalog toggle",
      "Integrated Admin Dashboard & reseller management",
    ],
    challenges:
      "Supporting a large 95+ SKU catalog with technical CAS/sequence search, COA verification, and role-based admin controls in one cohesive app.",
    solutions:
      "Built dual Grid/Table browsing, multi-criteria filtering (category, price, dosage, formulation), COA lookup, and a unified admin workspace.",
  },
  {
    id: "sugar-splash",
    slug: "sugar-splash",
    title: "Sugar Splash",
    tagline: "Freshly Squeezed Lemonade Cart Catering in Southern California",
    description:
      "Bright, conversion-focused event catering website for Sugar Splash Lemonade Cart serving weddings, birthdays, corporate events, and celebrations across Orange County, Los Angeles, and San Diego.",
    longDescription:
      "Sugar Splash showcases handcrafted citrus infusions (classic, strawberry, and honey lemonades), customizable event cart setups, catering packages, galleries, and instant date availability checks.",
    category: "Hospitality & Events",
    tags: ["Next.js", "Tailwind CSS", "Event Booking", "Catering UI", "Responsive Web"],
    image: "/images/projects/sugar-splash.jpg",
    liveUrl: "https://sugarsplash.vercel.app",
    featured: false,
    badge: "Event Catering",
    clientName: "Sugar Splash Lemonade Cart Catering",
    clientLocation: "Southern California, USA",
    metrics: [
      "Serving Orange County, LA & San Diego events",
      "Interactive availability check & cart packages",
      "Vibrant editorial brand storytelling & gallery",
    ],
    challenges:
      "Creating a refreshing, high-energy visual brand that makes event planners want to check availability and book within seconds.",
    solutions:
      "Paired crisp serif display typography with sunny citrus accents, clear package breakdowns, and prominent availability CTAs.",
  },
  {
    id: "discount-peptides",
    slug: "discount-peptides",
    title: "Discount Peptides",
    tagline: "Independent Daily Research Peptide Price Comparison Index",
    description:
      "Real-time vendor comparison platform tracking 247+ research-use-only peptide listings across vials, nasal sprays, capsules, and oral formulations with daily price checks, watchlists, and verified discount codes.",
    longDescription:
      "Discount Peptides brings transparency to the research peptide market with like-for-like vial size normalization, multi-category browsing, supplier directories, price alerts, and saved watchlists.",
    category: "E-Commerce & Research",
    tags: ["Next.js", "TypeScript", "Price Index", "Comparison Engine", "Watchlist", "Tailwind CSS"],
    image: "/images/projects/discount-peptides.jpg",
    liveUrl: "https://discount-peptides.vercel.app",
    featured: true,
    badge: "Live Price Index",
    clientName: "Discount Peptides",
    clientLocation: "Global",
    metrics: [
      "247+ indexed compounds across 6+ categories",
      "Daily automated vendor price checks & promo codes",
      "Saved watchlists, alerts & supplier directory",
    ],
    challenges:
      "Normalizing disparate vendor pricing, vial sizes, and promo codes into a fast, scannable comparison index without visual clutter.",
    solutions:
      "Engineered a clean dark emerald index UI with instant category/formulation filtering, live search, watchlists, and transparent methodology pages.",
  },
  {
    id: "signature-outsourcing",
    slug: "signature-outsourcing",
    title: "Signature Outsourcing",
    tagline: "Dedicated Offshore Engineering, CAD & Remote Talent in Cebu",
    description:
      "Enterprise offshore staffing platform connecting international businesses with top 1% vetted CAD designers, civil engineers, quantity surveyors, and operations specialists backed by Cebu I.T. Park HR and IT management.",
    longDescription:
      "Signature Outsourcing helps global companies scale dedicated full-time teams working in their exact local timezone while reducing staffing costs by up to 75%, complete with direct daily reporting and quote scheduling.",
    category: "Enterprise & BPO",
    tags: ["Next.js", "Tailwind CSS", "Enterprise BPO", "Talent Showcase", "Quote Funnel"],
    image: "/images/projects/signature-outsourcing.jpg",
    liveUrl: "https://www.signatureoutsourcing.com",
    featured: true,
    badge: "Enterprise Staffing",
    clientName: "Signature Outsourcing",
    clientLocation: "Cebu I.T. Park, Philippines",
    metrics: [
      "Up to 75% offshore staffing cost reduction",
      "Top 1% vetted CAD & civil engineering talent",
      "Dedicated full-time teams aligned to client timezone",
    ],
    challenges:
      "Communicating enterprise reliability, timezone alignment, and specialized technical roles clearly to international engineering firms.",
    solutions:
      "Built a high-impact dark corporate interface with interactive role showcases, clear onboarding steps, and instant quote/call scheduling.",
  },
];

export const initialProjects = projects;
