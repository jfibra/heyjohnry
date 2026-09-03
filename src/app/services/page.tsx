import React from "react";
import Link from "next/link";
import {
  Globe,
  LayoutDashboard,
  ShoppingBag,
  Palette,
  Wrench,
  Bot,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Zap,
} from "lucide-react";

export const metadata = {
  title: "Engineering Services",
  description:
    "End-to-end full-stack web engineering, custom tools, SaaS development, and high-performance digital platforms by Johnry Fibra.",
};

const services = [
  {
    id: "web-apps",
    title: "Web Applications & Platforms",
    icon: LayoutDashboard,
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
    id: "websites",
    title: "Marketing & Corporate Websites",
    icon: Globe,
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
    id: "business-systems",
    title: "Custom Business Systems & Tools",
    icon: Wrench,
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
    id: "ecommerce",
    title: "E-Commerce & Digital Brand Stores",
    icon: ShoppingBag,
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
    id: "ai-integrations",
    title: "AI Integrations & Intelligent Workflows",
    icon: Bot,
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
    id: "ui-ux",
    title: "UI / UX Engineering & Design Systems",
    icon: Palette,
    description:
      "Transforming complex workflows and wireframes into clean, modern component libraries and intuitive user experiences.",
    outcomes: [
      "Design systems with reusable React / Tailwind components",
      "Dark mode support, high-contrast accessibility (WCAG AA)",
      "Fluid micro-animations and intuitive hover feedback",
      "Cross-browser and multi-device consistency",
    ],
  },
];

const processSteps = [
  {
    step: "01",
    title: "Discovery & Architecture",
    description:
      "We dissect your business goals, user requirements, and technical constraints to establish a bulletproof system architecture and database model.",
  },
  {
    step: "02",
    title: "Design & Prototyping",
    description:
      "Crafting high-fidelity UI components, layout wireframes, and interactive user flows that align with your brand identity.",
  },
  {
    step: "03",
    title: "Full-Stack Engineering",
    description:
      "Writing clean, modular, and type-safe code in Next.js, React, and PostgreSQL with automated testing and continuous integration.",
  },
  {
    step: "04",
    title: "Optimization & Launch",
    description:
      "Running Core Web Vitals audits, security verifications, edge caching setup, and deploying the platform to high-reliability production infrastructure.",
  },
];

export default function ServicesPage() {
  return (
    <div className="relative py-12 sm:py-20 bg-[#080c14] min-h-screen overflow-hidden">
      {/* Ambient backgrounds */}
      <div className="ambient-glow-mesh" />
      <div className="ambient-orb-blue" />
      <div className="ambient-orb-purple" />
      <div className="absolute inset-0 bg-grid-dark opacity-40 pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="max-w-3xl mb-16">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-950/60 border border-blue-800/80 text-blue-400 text-xs font-semibold mb-4 shadow-sm">
            <Zap className="w-3.5 h-3.5 text-blue-400" />
            <span>Full-Lifecycle Web Engineering</span>
          </div>

          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white mb-4 leading-tight">
            Engineering Services &amp; <span className="text-gradient-neon">Capabilities</span>
          </h1>

          <p className="text-lg text-slate-300 leading-relaxed">
            I help startups, enterprises, and ambitious founders turn ideas into robust, high-performance web products that scale effortlessly.
          </p>
        </div>

        {/* Services Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mb-24">
          {services.map((srv) => {
            const Icon = srv.icon;
            return (
              <div
                key={srv.id}
                className="workshop-card p-6 sm:p-8 flex flex-col justify-between group hover:border-blue-500/60"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-12 h-12 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-blue-400 group-hover:scale-105 group-hover:border-blue-500 transition-all">
                      <Icon className="w-6 h-6" />
                    </div>
                    {srv.badge && (
                      <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-blue-950 text-blue-300 border border-blue-800 font-mono">
                        {srv.badge}
                      </span>
                    )}
                  </div>

                  <h2 className="text-xl font-bold text-white mb-2 group-hover:text-blue-400 transition-colors">
                    {srv.title}
                  </h2>

                  <p className="text-xs text-slate-300 leading-relaxed mb-6">
                    {srv.description}
                  </p>

                  <div className="space-y-2 mb-6">
                    <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                      Key Deliverables:
                    </div>
                    {srv.outcomes.map((out, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-2 text-xs text-slate-300"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{out}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-800/80">
                  <Link
                    href={`/contact?service=${encodeURIComponent(srv.title)}`}
                    className="text-xs font-bold text-blue-400 hover:text-blue-300 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform"
                  >
                    <span>Inquire About {srv.title}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>

        {/* Process Workflow Section */}
        <div className="mb-24">
          <div className="max-w-3xl mb-12">
            <div className="text-xs font-bold text-purple-400 uppercase tracking-wider mb-2 font-mono">
              Working Process
            </div>
            <h2 className="text-3xl font-extrabold text-white mb-2">
              From Idea &rarr; Architecture &rarr; Code &rarr; Launch
            </h2>
            <p className="text-sm text-slate-400">
              A transparent, agile workflow focused on rapid momentum, constant communication, and technical rigor.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {processSteps.map((step) => (
              <div key={step.step} className="workshop-card p-6 space-y-3">
                <div className="text-2xl font-black text-blue-400 font-mono">
                  {step.step}
                </div>
                <h3 className="text-base font-bold text-white">{step.title}</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Start a Project CTA */}
        <div className="p-8 sm:p-12 rounded-2xl bg-gradient-to-r from-blue-950/80 via-slate-900 to-indigo-950/80 border border-blue-800/60 flex flex-col md:flex-row items-center justify-between gap-8 shadow-2xl">
          <div className="max-w-xl space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-blue-400">
              Ready to Start?
            </div>
            <h3 className="text-2xl sm:text-3xl font-extrabold text-white">
              Let&apos;s build your digital platform together.
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Submit your project details and receive an architectural roadmap and estimate within 24 hours.
            </p>
          </div>
          <Link
            href="/contact"
            className="inline-flex items-center gap-2 px-8 py-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold shadow-lg shadow-blue-600/30 transition-all shrink-0 cursor-pointer"
          >
            <span>Start a Project Inquiry</span>
            <ArrowUpRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
