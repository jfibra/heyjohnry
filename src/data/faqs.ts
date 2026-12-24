/**
 * Static website content (fallback when the database is unreachable, and the
 * source used to seed HeyJohnry Studio). Edit live content in /studio.
 */
export const homepageFaqs: { q: string; a: string }[] = [
  {
    q: "What types of web projects do you build?",
    a: "I engineer full-stack web applications, SaaS MVPs, custom business portals, real estate and logistics platforms, high-converting corporate websites, and specialized web tools using Next.js, React, TypeScript, and PostgreSQL.",
  },
  {
    q: "How does your project workflow and timeline work?",
    a: "Every project starts with a discovery and architecture roadmap, followed by interactive UI implementation, full-stack backend integration, and Core Web Vitals optimization. Most MVPs launch within 4 to 8 weeks.",
  },
  {
    q: "Are you available for freelance, contract, or long-term collaborations?",
    a: "Yes — I partner with startups, agencies, and businesses worldwide from my studio base in Cebu, Philippines for both fixed-scope builds and ongoing technical leadership.",
  },
  {
    q: "Are the 10 web tools on HeyJohnry really free to use?",
    a: "100% free with no paywalls or account to create. Enter your email to unlock full audit reports and downloads, while image tools and security utilities run directly in your browser without uploading your files.",
  },
];

/**
 * Process questions listed under the Studio FAQs on the homepage (built in
 * src/lib/content/process-faqs.ts, in this order: cost, timeline, handoff,
 * maintenance, communication). Cost and timeline answers come from the
 * prices and timelines in src/data/engagements.ts. The answers below are
 * Johnry's own terms, so each question stays hidden while its answer is a
 * TODO-JOHNRY placeholder. Write them in the first person, like the other FAQs.
 */
export const processFaqAnswers = {
  // TODO-JOHNRY: what a client gets at handover: who owns the code and accounts, documentation, where it is deployed, any training or walkthrough.
  handoff: "TODO-JOHNRY: answer to 'What do I get when the project is handed over?'",
  // TODO-JOHNRY: what happens after launch: any bug-fix period, maintenance or support options, and how they are billed.
  maintenance: "TODO-JOHNRY: answer to 'What happens after launch?'",
  // TODO-JOHNRY: one sentence on how often clients get progress updates during a project (e.g. a written update every Friday).
  updateCadence: "TODO-JOHNRY: how often clients get progress updates during a project",
};
