import type { StackIcon } from "@/components/conversion/stackIcons";

/**
 * "Shipped in production": tools Johnry has used on live projects, each with
 * one line about real usage. Entries marked TODO-JOHNRY are hidden.
 */
export interface StackTool {
  name: string;
  icon?: StackIcon;
  usage: string;
}

export interface StackGroup {
  title: string;
  tools: StackTool[];
}

export const productionStack: StackGroup[] = [
  {
    title: "Frontend",
    tools: [
      { name: "Next.js", icon: "nextdotjs", usage: "Every site in my portfolio, including this one (App Router, server rendering)." },
      { name: "React", icon: "react", usage: "Interactive UI on client sites and the HeyJohnry Studio dashboard." },
      { name: "TypeScript", icon: "typescript", usage: "Type-safe codebases for OC Hospital Beds, Peptide Punch and heyjohnry.com." },
      { name: "Tailwind CSS", icon: "tailwindcss", usage: "Design systems for most of my client builds." },
      { name: "Framer Motion", icon: "framer", usage: "Page and section animations across heyjohnry.com." },
    ],
  },
  {
    title: "Backend & Data",
    tools: [
      { name: "Supabase", icon: "supabase", usage: "Database, auth and storage behind the HeyJohnry CMS, leads CRM and analytics." },
      { name: "PostgreSQL", icon: "postgresql", usage: "SQL migrations, row-level security and database functions." },
      { name: "Node.js", icon: "nodedotjs", usage: "API routes, scheduled jobs and transactional email over SMTP." },
    ],
  },
  {
    title: "Cloud & DevOps",
    tools: [
      { name: "Vercel", icon: "vercel", usage: "Hosting, preview deployments and scheduled jobs for heyjohnry.com." },
      { name: "GitHub", icon: "github", usage: "Source control and change history for my projects." },
      { name: "Google Tag Manager", icon: "googletagmanager", usage: "Conversion tracking: form submits, call and WhatsApp taps." },
      { name: "Google Analytics 4", icon: "googleanalytics", usage: "Traffic and conversion reporting for my own website." },
    ],
  },
  {
    title: "AI",
    tools: [
      { name: "Claude", icon: "claude", usage: "AI-assisted development and code review in my day-to-day workflow." },
      { name: "TODO-JOHNRY: AI API you've shipped in client work", usage: "TODO-JOHNRY: one line on how it was used" },
    ],
  },
];
