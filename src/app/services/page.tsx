import React from "react";
import Link from "next/link";
import {
  PageBanner,
  SectionTitle,
  SplitPillButton,
} from "@/components/mystory/MyStoryUI";
import {
  Reveal,
  StaggerGroup,
  StaggerItem,
} from "@/components/mystory/MotionPrimitives";
import {
  Globe,
  LayoutDashboard,
  ShoppingBag,
  Palette,
  Wrench,
  Bot,
  ArrowUpRight,
  CheckCircle2,
} from "lucide-react";

import { buildNextMetadata } from "@/lib/mydailykit";
import { PageJsonLd } from "@/components/seo/PageJsonLd";

export async function generateMetadata() {
  return buildNextMetadata("/services", {
    fallback: {
      title: "Engineering Services | HeyJohnry",
      description:
        "End-to-end full-stack web engineering, custom tools, SaaS development, and high-performance digital platforms by Johnry Fibra.",
    },
  });
}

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
    title: "E-Commerce & Digital Stores",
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
    title: "AI Integrations & Workflows",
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
    title: "UI / UX & Design Systems",
    icon: Palette,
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
      "Running Core Web Vitals audits, security verifications, edge caching setup, and deploying to high-reliability production infrastructure.",
  },
];

export default function ServicesPage() {
  return (
    <div className="bg-[#0d0d0d] min-h-screen overflow-hidden">
      <PageJsonLd path="/services" />
      <PageBanner
        title="SERVICES"
        subtitle="Full-lifecycle web engineering — turning ambitious ideas into fast, scalable production platforms."
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "Services" }]}
        backgroundImage="/43538253_2209919549292572_6957302018234908672_n.jpg"
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 space-y-24">
        {/* Services Grid */}
        <div>
          <Reveal className="mb-16">
            <SectionTitle
              eyebrow="CAPABILITIES"
              title="THE EASE-SERVICE PROCESS"
            />
          </Reveal>

          <StaggerGroup className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12 pt-4">
            {services.map((srv) => {
              const Icon = srv.icon;
              return (
                <StaggerItem key={srv.id}>
                  <div className="mystory-card relative pt-14 pb-7 px-7 flex flex-col justify-between h-full group">
                    <div className="absolute -top-7 left-7 w-14 h-14 rounded-full bg-[#191919] border-2 border-[#e40a2d] text-[#e40a2d] group-hover:bg-[#e40a2d] group-hover:text-white flex items-center justify-center shadow-[0_10px_25px_rgba(228,10,45,0.25)] transition-all">
                      <Icon className="w-6 h-6" />
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <h2 className="font-display text-2xl font-bold uppercase text-white group-hover:text-[#e40a2d] transition-colors">
                          {srv.title}
                        </h2>
                      </div>

                      {srv.badge && (
                        <span className="inline-block mb-3 font-display text-[10px] uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-[#e40a2d]/15 text-[#e40a2d] border border-[#e40a2d]/30">
                          {srv.badge}
                        </span>
                      )}

                      <p className="text-sm text-[#878c8f] leading-relaxed mb-6">
                        {srv.description}
                      </p>

                      <div className="space-y-2.5 mb-6">
                        <div className="font-display text-[11px] uppercase tracking-[0.18em] text-[#e40a2d]">
                          Key Deliverables
                        </div>
                        {srv.outcomes.map((out, idx) => (
                          <div
                            key={idx}
                            className="flex items-start gap-2.5 text-xs text-[#b4b8bb]"
                          >
                            <CheckCircle2 className="w-4 h-4 text-[#e40a2d] shrink-0 mt-0.5" />
                            <span>{out}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="pt-4 border-t border-white/8">
                      <Link
                        href={`/contact?service=${encodeURIComponent(srv.title)}`}
                        className="inline-flex items-center gap-2 font-display text-xs font-semibold uppercase tracking-[0.14em] text-white group-hover:text-[#e40a2d] transition-colors"
                      >
                        <span>Inquire About Service</span>
                        <ArrowUpRight className="w-4 h-4 text-[#e40a2d]" />
                      </Link>
                    </div>
                  </div>
                </StaggerItem>
              );
            })}
          </StaggerGroup>
        </div>

        {/* Working Process */}
        <div>
          <Reveal className="mb-12">
            <SectionTitle
              eyebrow="WORKING PROCESS"
              title="FROM IDEA TO PRODUCTION LAUNCH"
              align="center"
            />
          </Reveal>

          <StaggerGroup className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {processSteps.map((step) => (
              <StaggerItem key={step.step}>
                <div className="mystory-bracket-left p-6 space-y-3 h-full">
                  <div className="font-display text-3xl font-bold text-[#e40a2d]">
                    {step.step}
                  </div>
                  <h3 className="font-display text-xl font-bold uppercase text-white">
                    {step.title}
                  </h3>
                  <p className="text-sm text-[#878c8f] leading-relaxed">
                    {step.description}
                  </p>
                </div>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </div>

        {/* Bottom CTA */}
        <Reveal>
          <div className="mystory-bracket-left p-8 sm:p-12 flex flex-col md:flex-row items-center justify-between gap-8">
            <div className="max-w-xl space-y-2">
              <div className="font-display text-xs uppercase tracking-[0.2em] text-[#e40a2d]">
                READY TO START?
              </div>
              <h3 className="font-display text-2xl sm:text-3xl font-bold uppercase text-white">
                LET&apos;S BUILD YOUR DIGITAL PLATFORM TOGETHER.
              </h3>
              <p className="text-sm text-[#878c8f]">
                Submit your project details and receive an architectural roadmap
                and estimate within 24 hours.
              </p>
            </div>
            <SplitPillButton
              label="Start a Project"
              href="/contact"
              size="lg"
            />
          </div>
        </Reveal>
      </div>
    </div>
  );
}
