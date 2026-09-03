export interface NewsPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  category: string;
  tags: string[];
  author: string;
  readingTime: string;
  publishedAt: string;
  coverImage?: string;
}

export const initialNewsPosts: NewsPost[] = [
  {
    id: "post-1",
    slug: "architecting-high-performance-nextjs-web-apps-2026",
    title: "Architecting High-Performance Next.js Web Apps in 2026",
    excerpt:
      "A deep dive into modern React 19 patterns, Server Actions, edge caching, and strategies for achieving sub-second Largest Contentful Paint (LCP).",
    content: `
# Architecting High-Performance Next.js Web Apps in 2026

Modern web applications demand an obsessive focus on performance from day zero. As digital products grow in sophistication, user expectations for instantaneous load times, fluid transitions, and seamless interactivity have never been higher.

In this article, we'll examine the core architectural principles that drive modern full-stack web platforms:

## 1. Leveraging React 19 & Server Components
React Server Components (RSC) and Server Actions allow us to shift heavy computation, secure database queries, and static HTML generation directly to the edge. This dramatically reduces client-side JavaScript bundle sizes and accelerates Time to First Byte (TTFB).

## 2. Granular Edge Caching & Incremental Static Regeneration
By combining dynamic data fetching with granular caching strategies, pages can be generated on-demand while serving cached versions globally through Content Delivery Networks (CDNs).

## 3. Core Web Vitals Optimization
- **Largest Contentful Paint (LCP)**: Prioritize critical hero assets with \`fetchpriority="high"\`.
- **Cumulative Layout Shift (CLS)**: Enforce explicit aspect ratios and skeleton fallbacks.
- **Interaction to Next Paint (INP)**: Offload non-urgent state updates to React transitions.

## Summary
Performance is not a feature you add at the end of a project; it is the foundation upon which great user experiences and sustainable SEO rankings are built.
    `,
    category: "Engineering",
    tags: ["Next.js", "React 19", "Performance", "Web Dev"],
    author: "Johnry Fibra",
    readingTime: "5 min read",
    publishedAt: "2026-09-02",
  },
  {
    id: "post-2",
    slug: "future-of-fullstack-ai-integrations",
    title: "The Future of Full-Stack Web Development & AI Integrations",
    excerpt:
      "How intelligent interfaces, automated pipelines, and multimodal AI workbenches are reshaping modern software development.",
    content: `
# The Future of Full-Stack Web Development & AI Integrations

Integrating AI capabilities into web platforms has rapidly moved beyond simple chatbot wrappers. Modern digital products require deep architectural integrations that deliver actionable value to users.

## 1. Multimodal Streaming Interfaces
Rather than waiting for lengthy server completions, modern applications stream tokens directly to the client with rich visual markdown rendering and structured JSON streaming.

## 2. Edge-Ready Server Actions
Executing AI calls securely on the backend prevents exposing private API keys to client browsers while enabling automated telemetry, token budgeting, and cost optimization.

## 3. Human-in-the-Loop Workflows
The most successful AI tools combine generative speed with intuitive review mechanisms, allowing users to verify, tweak, and approve automated actions before final execution.
    `,
    category: "AI & Technology",
    tags: ["AI", "Full Stack", "Cloud", "Next.js"],
    author: "Johnry Fibra",
    readingTime: "4 min read",
    publishedAt: "2026-08-28",
  },
  {
    id: "post-3",
    slug: "why-clean-code-and-seo-driven-architecture-matters",
    title: "Why Clean Code & SEO-Driven Architecture Drive Real Business ROI",
    excerpt:
      "Exploring why semantic HTML, Core Web Vitals, and structured JSON-LD schemas are fundamental to organic discovery and conversion.",
    content: `
# Why Clean Code & SEO-Driven Architecture Drive Real Business ROI

Organic search traffic remains the most scalable and cost-effective user acquisition channel for web products. However, technical SEO requires more than just meta tags.

## 1. Semantic HTML Structure
Search engine crawlers rely on proper heading hierarchies (\`h1\` through \`h6\`), semantic landmark tags (\`<main>\`, \`<nav>\`, \`<article>\`, \`<aside>\`), and accessible ARIA attributes to understand content structure.

## 2. Structured Data (JSON-LD)
Providing schema markup for Articles, BreadcrumbLists, Organizations, and Person entities allows search engines to generate rich snippets and accurate knowledge graph entries.

## 3. Mobile Responsiveness & Speed
With mobile-first indexing, page speed and zero layout shifts directly correlate to lower bounce rates and higher conversion rates for business inquiries.
    `,
    category: "Strategy & SEO",
    tags: ["SEO", "Web Architecture", "Business Growth"],
    author: "Johnry Fibra",
    readingTime: "6 min read",
    publishedAt: "2026-08-20",
  },
];
