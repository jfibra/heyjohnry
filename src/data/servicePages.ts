/**
 * Content of the four landing pages for specific services:
 * /services/nextjs-development, /services/saas-mvp-development,
 * /web-developer-cebu and /hire-filipino-web-developer. Rendered by
 * src/components/services/ServiceLanding.tsx; titles, descriptions, H1s and
 * banner intros come from src/data/seoKeywords.ts.
 *
 * Paragraph, card and step text may contain [anchor](/path) links. FAQ
 * questions and answers are plain text, because they are also the page's
 * FAQPage JSON-LD. An FAQ whose answer is a TODO-JOHNRY placeholder stays
 * hidden (on the page and in the JSON-LD) until it is filled in.
 *
 * Only facts from elsewhere in src/data or already stated on the site: no
 * prices, clients, results or promises beyond those.
 *
 * Plain TypeScript with no "@/" imports, so tests can load it.
 */

/** Johnry's own terms used on these pages. Each FAQ using one stays hidden until it is filled in. */
export const landingFacts = {
  // TODO-JOHNRY: the hours you work (Philippine time) and which of them you keep for calls with US, Australian and European clients. Write it in the first person, e.g. "I work 9am to 6pm Philippine time and keep 7am to 9am free for calls with US clients."
  workingHours: "TODO-JOHNRY: answer to 'Do your working hours overlap with the US, Australia or Europe?'",
  // TODO-JOHNRY: confirm whether you meet Cebu clients in person, and where, e.g. "Yes. For Cebu clients I'm happy to meet at your office or a café in Cebu City, Mandaue or Lapu-Lapu."
  inPersonMeetings: "TODO-JOHNRY: answer to 'Can we meet in person in Cebu?'",
  // TODO-JOHNRY: how clients outside the Philippines pay you (e.g. bank transfer, Wise or PayPal), in which currencies, and when (e.g. a deposit before work starts).
  payments: "TODO-JOHNRY: answer to 'How do I pay you from overseas?'",
};

/**
 * Questions answered from shared site data: communication (the channels and
 * reply time on /contact), handoff and after-launch answers (src/data/faqs.ts),
 * and the price or timeline of an engagement (src/data/engagements.ts).
 */
export type SharedFaq =
  | "communication"
  | "handoff"
  | "maintenance"
  | { price: string; q: string }
  | { timeline: string; q: string };

export interface LandingFaq {
  q: string;
  a: string;
}

export interface LandingCard {
  title: string;
  text: string;
}

export interface LandingPage {
  route: string;
  /** Visible breadcrumb between Home and this page. */
  parent?: { label: string; href: string };
  intro: { eyebrow: string; title: string; paragraphs: string[] };
  cards: { eyebrow: string; title: string; items: LandingCard[] };
  work: { eyebrow: string; title: string; description: string; slugs: string[] };
  steps: { eyebrow: string; title: string; items: LandingCard[] };
  /** Extra text sections after the steps. */
  sections?: { eyebrow: string; title: string; paragraphs: string[] }[];
  /** Shows the "Typical engagements" packages with this heading. */
  engagements?: { title: string; description: string };
  /** Show the "Verified elsewhere" profiles (LinkedIn etc.) after the sections. */
  verifiedProfiles?: boolean;
  faqs: (LandingFaq | SharedFaq)[];
  cta: { eyebrow: string; title: string; text: string; label: string; projectType?: string };
  schema:
    | { type: "Service"; name: string; serviceType: string }
    | { type: "ProfessionalService"; name: string };
}

const TIME_ZONES =
  "Philippine Time is UTC+8 all year, with no daylight saving time. That is 2 to 3 hours behind Sydney, 7 to 8 hours ahead of London and 12 to 16 hours ahead of the United States, depending on the coast and the time of year.";

export const landingPages: LandingPage[] = [
  {
    route: "/services/nextjs-development",
    parent: { label: "Services", href: "/services" },
    intro: {
      eyebrow: "NEXT.JS DEVELOPER",
      title: "One developer, from the first call to launch",
      paragraphs: [
        "Next.js is a React framework for websites and web apps that need to load fast and be easy for search engines to read. It's the framework I use for almost every project, including this website and its [free online tools](/tools).",
        "When you hire me as your Next.js developer, you work with one person the whole way: I plan the pages and the data, design the interface, build the front end and the back end, and put it live. There's no agency layer and no hand-off between a designer, a developer and a project manager, so nothing gets lost between them.",
        "I work remotely from Cebu, Philippines, with clients in other time zones, including the United States. Below is what I build, some recent work, and how a project runs.",
      ],
    },
    cards: {
      eyebrow: "WHAT I BUILD",
      title: "Next.js work I can take on",
      items: [
        {
          title: "New websites and web apps",
          text: "Business websites, customer portals, booking and quote flows, dashboards and admin tools, built with the App Router, TypeScript and Tailwind CSS.",
        },
        {
          title: "Speed and Core Web Vitals",
          text: "Slow pages lose visitors and rankings. I find what delays the page (large images, heavy scripts, data fetched in the browser) and fix it at the source.",
        },
        {
          title: "Upgrades and App Router moves",
          text: "Bringing an older Next.js project up to a current version or from the Pages Router to the App Router, with redirects for any URL that changes.",
        },
        {
          title: "SEO built in",
          text: "Server-rendered pages, unique titles and descriptions, structured data (JSON-LD), sitemaps and fast mobile pages, so search engines can read every page.",
        },
        {
          title: "Back end and integrations",
          text: "PostgreSQL databases, sign-in, payments, email, and APIs such as shipping carriers, CRMs and billing tools, all inside the same Next.js app.",
        },
        {
          title: "Launch and hosting",
          text: "Deployment, domains, analytics and Google Search Console set up, plus monitoring once the site is live.",
        },
      ],
    },
    work: {
      eyebrow: "CASE STUDIES",
      title: "Recent Next.js projects",
      description: "Live production sites built with Next.js, including my own digital publication Fieldnote. Each case study explains what was needed and how it was built.",
      slugs: ["fieldnote", "oc-hospital-beds", "chiloquin-equipment-rentals"],
    },
    steps: {
      eyebrow: "HOW IT WORKS",
      title: "From first message to launch",
      items: [
        {
          title: "Discovery",
          text: "You tell me what you need through the [contact form](/contact). I ask questions about your users, your content and any deadline.",
        },
        {
          title: "Scope and quote",
          text: "Every project gets a written scope and a quote before any work starts, so you know what will be built.",
        },
        {
          title: "Design and build",
          text: "The interface first, then the features, built end to end with TypeScript, so each part can be tried as soon as it's ready.",
        },
        {
          title: "Checks and launch",
          text: "Speed, accessibility and SEO checks on mobile and desktop, then the move to production.",
        },
      ],
    },
    engagements: {
      title: "WAYS TO WORK TOGETHER",
      description: "Most Next.js projects fit one of these. Every project gets a written scope and a quote before any work starts.",
    },
    faqs: [
      { q: "What time zone do you work in?", a: `I'm in Cebu, Philippines. ${TIME_ZONES}` },
      { q: "Do your working hours overlap with the US, Australia or Europe?", a: landingFacts.workingHours },
      "communication",
      "handoff",
      {
        q: "Can you take over an existing Next.js project?",
        a: "Yes. Send me access to the code or a link to the live site, plus a short list of what needs to change. I read the code first and tell you what I find before quoting any work.",
      },
      {
        q: "Do you only work with Next.js?",
        a: "Next.js with React and TypeScript is my main stack, with PostgreSQL for data. I also work with Node.js APIs and plain React apps, and I'll tell you if Next.js isn't the right fit for your project.",
      },
    ],
    cta: {
      eyebrow: "READY TO START?",
      title: "Tell me about your Next.js project",
      text: "Send a few lines about what you need. I reply within 2–4 hours on business days (Philippine time).",
      label: "Start a Project",
      projectType: "Web App",
    },
    schema: { type: "Service", name: "Next.js Development", serviceType: "Next.js web development" },
  },
  {
    route: "/services/saas-mvp-development",
    parent: { label: "Services", href: "/services" },
    intro: {
      eyebrow: "MVP DEVELOPER",
      title: "Build the smallest product that proves your idea",
      paragraphs: [
        "An MVP (minimum viable product) is the first version of your software that real customers can use, and ideally pay for. Its job is to test the idea with as little build time as possible, so you learn what people want before you spend on everything else.",
        "As a full-stack developer, I handle the whole MVP myself: scoping, interface, database, sign-in, billing and deployment. I build with [Next.js](/services/nextjs-development), TypeScript and PostgreSQL, the same tools that run this site, so the first version can keep growing instead of being thrown away and rebuilt.",
      ],
    },
    cards: {
      eyebrow: "WHAT'S INCLUDED",
      title: "What a typical SaaS MVP includes",
      items: [
        {
          title: "Sign-in and accounts",
          text: "Email sign-in, password resets and roles, so you can tell customers apart from admins and keep each account's data separate.",
        },
        {
          title: "Billing",
          text: "Subscriptions or one-off payments through a provider such as Stripe, with webhooks so access changes as soon as a payment succeeds or fails.",
        },
        {
          title: "Customer dashboard",
          text: "The screens your customers use every day: their data, the core feature and their settings, designed to work on a phone as well as a desktop.",
        },
        {
          title: "Admin panel",
          text: "A private area where you can see sign-ups, manage users, fix data and answer support questions without touching the database.",
        },
        {
          title: "Emails and notifications",
          text: "Welcome emails, receipts and alerts sent through a transactional email service.",
        },
        {
          title: "Launch and monitoring",
          text: "Production hosting, error monitoring and analytics, so you can see how people use the product from day one.",
        },
      ],
    },
    work: {
      eyebrow: "RELATED WORK",
      title: "Products I've built",
      description: "Live client builds with the kind of features an MVP needs: admin dashboards, search, comparison tools and online reservations.",
      slugs: ["discount-peptides", "inspira-peptides", "chiloquin-equipment-rentals"],
    },
    steps: {
      eyebrow: "PHASES",
      title: "How an MVP gets built",
      items: [
        {
          title: "Scoping",
          text: "Who the first users are, the one job the product does for them and the shortest path from sign-up to that result. Everything else goes on a list for later.",
        },
        {
          title: "Design",
          text: "User flows and the main screens, settled before any code so the build doesn't change direction halfway.",
        },
        {
          title: "Build",
          text: "Features built end to end, one at a time, with sign-in, billing and the admin panel in place before launch.",
        },
        {
          title: "Launch and handover",
          text: "Deployment, monitoring and a handover, so the product is live and you know how it runs.",
        },
      ],
    },
    sections: [
      {
        eyebrow: "SCOPING",
        title: "Deciding what goes into version one",
        paragraphs: [
          "Most MVPs go wrong by trying to do too much. A product that does one thing well launches sooner, costs less and tells you more than one that does five things halfway.",
          "So scoping comes first. Together we write down the core workflow, the screens and the data it needs, and agree what waits until after launch. You get a written scope and a quote before any work starts, so you know exactly what's being built.",
        ],
      },
      {
        eyebrow: "AFTER LAUNCH",
        title: "What happens once customers arrive",
        paragraphs: [
          "Launch is where the learning starts. Once real users sign up you'll want fixes, small improvements and the next features from your list, guided by what people actually do in the product.",
          "How support and new features are handled after launch is agreed as part of your quote. If the product needs a [custom tool or integration](/services) later, such as a connection to your CRM or accounting software, it can be added to the same codebase.",
        ],
      },
    ],
    engagements: {
      title: "WAYS TO WORK TOGETHER",
      description: "An MVP is usually the Web App / MVP package. Every project gets a written scope and a quote before any work starts.",
    },
    faqs: [
      { price: "web-app-mvp", q: "How much does it cost to build an MVP?" },
      { timeline: "web-app-mvp", q: "How long does it take to build an MVP?" },
      {
        q: "Is an MVP the same as a prototype?",
        a: "No. A prototype shows how a product could look and work, often with fake data. An MVP is a working product with real accounts, a real database and, usually, real payments, so you can launch it to customers.",
      },
      {
        q: "What tech stack do you use for SaaS products?",
        a: "Next.js and React with TypeScript for the app, PostgreSQL for the data, a payment provider such as Stripe for billing, and a managed host such as Vercel. They're widely used, well-documented tools, so another developer can pick up the code later.",
      },
      {
        q: "Can you build from my designs or wireframes?",
        a: "Yes. If you already have designs in Figma or sketches on paper, I build from them. If not, designing the main screens is part of the project.",
      },
      {
        q: "What should I prepare before we talk?",
        a: "A short description of who the product is for, the main thing it should do, any products you'd like it to resemble, and your deadline. Rough notes are fine: turning them into a scope is part of the job.",
      },
      "maintenance",
      "communication",
    ],
    cta: {
      eyebrow: "HAVE AN IDEA?",
      title: "Let's scope your MVP",
      text: "Describe the product and who it's for. I'll come back with questions and the next steps.",
      label: "Scope My MVP",
      projectType: "Web App",
    },
    schema: { type: "Service", name: "SaaS MVP Development", serviceType: "MVP software development" },
  },
  {
    route: "/web-developer-cebu",
    intro: {
      eyebrow: "BASED IN CEBU",
      title: "Websites and web apps, built in Cebu",
      paragraphs: [
        "I'm Johnry Fibra, a full-stack web developer based in Cebu, Philippines. I design and build websites and web apps for local businesses, and for clients overseas, including in the United States.",
        "Hiring an independent website developer instead of a web development company in Cebu means the person you talk to is the person who builds your site. Questions get answered directly, in English, Filipino or Cebuano, and nothing gets lost between a salesperson, a designer and a developer.",
        "Every site I build is made to load fast on a phone, to be easy for Google to read, and to turn visitors into inquiries. You can see examples in my [web development portfolio](/projects).",
      ],
    },
    cards: {
      eyebrow: "WHAT I BUILD",
      title: "Web design and development for Cebu businesses",
      items: [
        {
          title: "Business web design",
          text: "A fast site designed around your brand that explains what you do, shows your work and has a contact form that sends each inquiry straight to your email.",
        },
        {
          title: "Local SEO",
          text: "Pages written for the searches your customers make, LocalBusiness structured data and fast mobile pages, so you show up when people nearby search.",
        },
        {
          title: "Booking and quote forms",
          text: "Quote requests, reservations and order forms that collect the details you need, instead of a long back-and-forth in chat.",
        },
        {
          title: "Web apps and internal tools",
          text: "Dashboards, calculators and portals that replace spreadsheets and repetitive manual work.",
        },
        {
          title: "Online stores",
          text: "Product catalogs with search and filters, and checkout through a payment provider.",
        },
        {
          title: "Speed fixes and redesigns",
          text: "Making a slow or dated website fast and easy to use on a phone, without losing the pages that already bring in visitors.",
        },
      ],
    },
    work: {
      eyebrow: "PORTFOLIO",
      title: "Business websites I've built",
      description: "Including a Cebu I.T. Park outsourcing company and local service businesses that depend on search.",
      slugs: ["signature-outsourcing", "oc-hospital-beds", "chiloquin-lawn-care"],
    },
    steps: {
      eyebrow: "HOW IT WORKS",
      title: "From first message to a live website",
      items: [
        {
          title: "Tell me what you need",
          text: "Use the [contact form](/contact), email, phone or WhatsApp: what your business does, what the website should do and any deadline.",
        },
        {
          title: "Scope and quote",
          text: "Every project gets a written scope and a quote before any work starts.",
        },
        {
          title: "Design and build",
          text: "The design first, built around your brand, then the pages, forms and content.",
        },
        {
          title: "Launch",
          text: "Speed and SEO checks, the move to your domain, and Google Analytics and Search Console set up.",
        },
      ],
    },
    sections: [
      {
        eyebrow: "A CEBU CLIENT",
        title: "Signature Outsourcing, Cebu I.T. Park",
        paragraphs: [
          "Signature Outsourcing runs dedicated offshore teams from Cebu I.T. Park: CAD designers, civil engineers, quantity surveyors and operations specialists who work for companies abroad. Its website has to explain those technical roles clearly to international engineering firms.",
          "I built it with Next.js and Tailwind CSS. It shows the roles available, explains the onboarding steps and leads visitors to request a quote or schedule a call. Read the [Signature Outsourcing case study](/projects/signature-outsourcing).",
        ],
      },
      {
        eyebrow: "WHY A DEVELOPER, NOT A PAGE BUILDER",
        title: "Built to load fast and rank",
        paragraphs: [
          "Page builders make it easy to get a site online, but they often load slowly on mobile data and give you little control over how Google reads your pages. A site built in code with Next.js loads only what each page needs, so it's quick even on a slow connection.",
          "That speed matters for search: Google uses page experience as one of its signals, and visitors leave pages that take too long to appear. Need more than a website? See [Next.js development](/services/nextjs-development) and [SaaS MVP development](/services/saas-mvp-development).",
        ],
      },
    ],
    engagements: {
      title: "WEBSITE PACKAGES",
      description: "Most Cebu businesses start with a business website. Every project gets a written scope and a quote before any work starts.",
    },
    faqs: [
      {
        q: "Where are you based?",
        a: "I'm based in Cebu, Philippines. I work with clients in Cebu, elsewhere in the Philippines and overseas, mostly remotely.",
      },
      { q: "Can we meet in person in Cebu?", a: landingFacts.inPersonMeetings },
      {
        q: "Are you a web development company in Cebu or a freelancer?",
        a: "I'm an independent developer, not an agency. You deal with me directly from the first message to the launch, and I do the design and the code myself.",
      },
      {
        q: "Do you do web design as well as development?",
        a: "Yes. The design comes first, built around your brand, and then I build the pages, forms and content from it. You don't need to hire a separate designer.",
      },
      {
        q: "Do you work with businesses outside Cebu City?",
        a: "Yes. I work mostly remotely, so it makes no difference whether you're in Cebu City, Mandaue, Lapu-Lapu or anywhere else in the province.",
      },
      {
        q: "Will my website show up on Google?",
        a: "I build every site so Google can read it: clear page titles, structured data and fast mobile pages, with Search Console set up at launch. Nobody can promise a position, and a new site usually takes time to be indexed and ranked.",
      },
      { price: "business-website", q: "How much does a website cost?" },
      {
        q: "Do you build websites for small businesses?",
        a: "Yes. Many of the sites in my portfolio are for small and local businesses, such as a lawn care company, an equipment rental yard, a catering business and a hospital bed rental service.",
      },
      {
        q: "Which languages can we work in?",
        a: "English, Filipino or Cebuano, in writing or on a call.",
      },
      {
        q: "Can you work on my existing website?",
        a: "Often, yes. Send me the link and what you'd like to change. I'll tell you whether it's better to improve the current site or rebuild it, and why.",
      },
      "communication",
    ],
    cta: {
      eyebrow: "LET'S TALK",
      title: "Need a website for your Cebu business?",
      text: "Tell me what your business does and what the website should do. I reply within 2–4 hours on business days.",
      label: "Plan My Website",
      projectType: "Website",
    },
    schema: { type: "ProfessionalService", name: "HeyJohnry (Johnry Fibra), website developer in Cebu" },
  },
  {
    route: "/hire-filipino-web-developer",
    intro: {
      eyebrow: "HIRE DIRECT",
      title: "Work directly with a developer in the Philippines",
      paragraphs: [
        "The Philippines has a large, English-speaking tech workforce, and companies in the US, Australia and Europe hire Filipino developers for that reason. You can hire through an agency or a staffing firm, or you can work directly with an independent developer.",
        "I'm Johnry Fibra, a full-stack web developer in Cebu. I've been building for the web since 2019, and I work with clients directly: no recruiter, no account manager and no agency margin on top of the work.",
        "Below are the reasons to hire a Filipino web developer, the step-by-step process with me, and ways to check my work before you commit.",
      ],
    },
    cards: {
      eyebrow: "WHY HIRE IN THE PHILIPPINES",
      title: "Why hire a Filipino web developer",
      items: [
        {
          title: "Clear English",
          text: "English is an official language in the Philippines and the language of business and university. Specs, questions and documentation are written in clear English.",
        },
        {
          title: "Useful time difference",
          text: "Philippine Time (UTC+8) is a few hours behind Australia and overnight for the US and Europe, so work can move forward while you're offline.",
        },
        {
          title: "Better value",
          text: "Hiring in the Philippines usually costs less than hiring locally in the US, Australia or Western Europe, and with a direct hire none of the budget goes to an agency.",
        },
        {
          title: "A modern stack",
          text: "Next.js, React, TypeScript and PostgreSQL: the tools product teams use worldwide, so your code isn't tied to one person.",
        },
        {
          title: "One person, start to finish",
          text: "Design, front end, back end, SEO and deployment, handled by the developer you talk to.",
        },
        {
          title: "Work you can check",
          text: "Live client sites in the [portfolio](/projects) and [free tools](/tools) on this site you can try before we ever talk.",
        },
      ],
    },
    work: {
      eyebrow: "CASE STUDIES",
      title: "Work for clients abroad",
      description: "Live sites for clients in the United States and elsewhere, built remotely from Cebu.",
      slugs: ["oc-hospital-beds", "chiloquin-equipment-rentals", "discount-peptides"],
    },
    steps: {
      eyebrow: "STEP BY STEP",
      title: "How to hire me",
      items: [
        {
          title: "Send the project details",
          text: "Use the [contact form](/contact) or email: what you need, your deadline and links to anything that exists today.",
        },
        {
          title: "Questions and a call if needed",
          text: "I reply within 2–4 hours on business days (Philippine time), usually with a few questions about the scope.",
        },
        {
          title: "Written scope and quote",
          text: "Every project gets a written scope and a quote before any work starts.",
        },
        {
          title: "Build and review",
          text: "The work is built in stages, so you can review it as it takes shape instead of only at the end.",
        },
        {
          title: "Launch and handover",
          text: "Deployment, final speed and SEO checks, and a handover of the project.",
        },
      ],
    },
    sections: [
      {
        eyebrow: "BEFORE YOU HIRE",
        title: "Check my work first",
        paragraphs: [
          "Hiring someone you haven't met is a reasonable thing to be careful about. The best check is real work: open the live client sites in my [web development portfolio](/projects), try the [free developer tools](/tools) on this site, and read the [blog](/news) for how I approach speed, SEO and Next.js.",
          "For specific projects, see [Next.js development](/services/nextjs-development), [SaaS MVP development](/services/saas-mvp-development) or, if you're local, [website developer in Cebu](/web-developer-cebu).",
        ],
      },
    ],
    verifiedProfiles: true,
    engagements: {
      title: "WAYS TO WORK TOGETHER",
      description: "Every project gets a written scope and a quote before any work starts.",
    },
    faqs: [
      {
        q: "Is it safe to hire a freelance web developer from the Philippines?",
        a: "Treat it like any hire: look at real work, talk before you commit and agree the scope in writing. You can open my live client sites from the portfolio, try the tools on this site, and you get a written scope and a quote before any work starts.",
      },
      {
        q: "How do time zones work when hiring from the Philippines?",
        a: `${TIME_ZONES} With US clients, a request sent at the end of your day can be worked on during mine.`,
      },
      { q: "How do I pay you from overseas?", a: landingFacts.payments },
      {
        q: "What can you build?",
        a: "Business websites, web apps and SaaS MVPs, custom tools and integrations, and online stores, mostly with Next.js, React, TypeScript and PostgreSQL.",
      },
      {
        q: "Do I need a technical background to hire you?",
        a: "No. I explain options in plain language, write the scope in terms of what your customers will be able to do, and take care of the technical setup, from hosting to the domain.",
      },
      "handoff",
      "communication",
    ],
    cta: {
      eyebrow: "READY TO HIRE?",
      title: "Tell me about your project",
      text: "A few lines are enough to start. I reply within 2–4 hours on business days (Philippine time).",
      label: "Start a Project",
    },
    schema: { type: "Service", name: "Remote Web Development from the Philippines", serviceType: "Web development" },
  },
];

export function landingFor(route: string): LandingPage | undefined {
  return landingPages.find((p) => p.route === route);
}
