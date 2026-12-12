/**
 * Static website content (fallback when the database is unreachable, and the
 * source used to seed HeyJohnry Studio). Edit live content in /studio.
 */
import type { HomepageSettings } from "../lib/studio/types";
import { CONTACT } from "../config/social.ts";

/** Years since Johnry started building for the web (2019). */
const CAREER_YEARS = Math.max(1, new Date().getFullYear() - 2019);

export const homepageContent: HomepageSettings = {
  hero_badge: "MY DIGITAL SPACE",
  hero_title: "JOHNRY FIBRA",
  hero_role: "FULL STACK DEVELOPER",
  hero_description:
    "I build things for the web — turning ambitious ideas and business challenges into high-speed web applications, scalable SaaS platforms, and handy browser utilities for builders.",
  hero_image: "/johnry-fibra-profile.jpg",
  hero_image_alt: "Johnry Fibra — Full-Stack Developer",
  hero_location_label: "Cebu, Philippines • Global Remote",
  cta_primary: { label: "Hire Me", href: "/contact" },
  cta_secondary: { label: "Free Tools (10)", href: "/tools" },
  marquee_items: [
    "NEXT.JS 16",
    "FULL-STACK APPS",
    "SAAS PLATFORMS",
    "BROWSER UTILITIES",
    "UI/UX ENGINEERING",
    "CLOUD ARCHITECTURE",
    "POSTGRESQL & SUPABASE",
    "CORE WEB VITALS",
  ],
  about_eyebrow: "ABOUT ME",
  about_title: "FULL-STACK WEB DEVELOPER BASED IN CEBU",
  about_description:
    "Based in Cebu, Philippines, I partner with founders, startups, and enterprises to craft fast, resilient, and SEO-driven web applications from concept to production.",
  about_body:
    `Over the past ${CAREER_YEARS}+ years, I've engineered multi-carrier shipping platforms, nationwide Philippine real estate portals, international summit experiences in Bangkok, financial SaaS apps, and a set of 10 browser utilities.`,
  personal_info: [
    { label: "Name", value: "Johnry Fibra" },
    { label: "Location", value: "Cebu, Philippines" },
    { label: "Email", value: CONTACT.email },
    { label: "Phone", value: CONTACT.phoneDisplay },
    { label: "Experience", value: `${CAREER_YEARS}+ Years Full-Stack` },
    { label: "Freelance", value: "Available for Hire" },
    { label: "Languages", value: "English, Filipino, Cebuano" },
    { label: "Core Tech", value: "Next.js, React, PostgreSQL" },
  ],
  stats: [
    { value: 30, suffix: "+", label: "Projects Completed" },
    { value: CAREER_YEARS, suffix: "+", label: "Years Experience" },
    { value: 10, suffix: "", label: "Browser Utilities" },
  ],
  service_highlights: [
    {
      title: "Web Applications & SaaS",
      icon: "LayoutDashboard",
      description:
        "Full-stack custom web apps, multi-tenant SaaS portals, and interactive dashboards engineered with Next.js, TypeScript, and PostgreSQL.",
      href: "/services",
    },
    {
      title: "Custom Business Tools",
      icon: "Wrench",
      description:
        "Rate calculators, automated lead routing, workflow utilities, and high-throughput internal tools that replace manual bottlenecks.",
      href: "/services",
    },
    {
      title: "AI & Modern Integrations",
      icon: "Bot",
      description:
        "Intelligent workflows, carrier & billing API integrations, edge-cached backends, and high-converting digital brand platforms.",
      href: "/services",
    },
  ],
  capability_milestones: [
    {
      title: "High-Scale Platform Architecture",
      subtitle: "Next.js App Router — Production",
      description:
        "Architected nationwide marketplaces, multi-carrier logistics rate engines, and international summit platforms serving tens of thousands of users.",
    },
    {
      title: "Browser Utilities Suite",
      subtitle: "HeyJohnry Studio — 10 Live Utilities",
      description:
        "Engineered 10 privacy-first, zero-paywall web utilities including a database-backed Link Shortener, QR Generator, Image Compressor, and JSON Formatter.",
    },
    {
      title: "Performance & SEO Engineering",
      subtitle: "Core Web Vitals — 99+ Lighthouse",
      description:
        "Specialized in sub-second LCP, structured JSON-LD schema architecture, edge caching, and clean semantic HTML for maximum organic conversion.",
    },
  ],
  client_platforms: [
    "OC HOSPITAL BEDS",
    "PEPTIDE PUNCH",
    "SIGNATURE OUTSOURCING",
    "BARAKOBREWS",
    "CHILOQUIN RENTALS",
    "SUGAR SPLASH",
  ],
  featured_project_slugs: [],
};

export const homepageSkillBars: { name: string; percent: number }[] = [
  { name: "Next.js / React 19", percent: 96 },
  { name: "TypeScript", percent: 95 },
  { name: "Tailwind CSS & UI Systems", percent: 95 },
  { name: "PostgreSQL & Supabase", percent: 92 },
  { name: "Node.js & REST / GraphQL APIs", percent: 90 },
  { name: "Framer Motion & Interactions", percent: 91 },
  { name: "SEO & Core Web Vitals", percent: 94 },
  { name: "Cloud (Vercel / GCP / AWS S3)", percent: 88 },
  { name: "Docker & CI/CD Pipelines", percent: 85 },
  { name: "AI & Workflow Automation", percent: 88 },
];
