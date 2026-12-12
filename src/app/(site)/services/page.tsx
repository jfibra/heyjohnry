import React from "react";
import Link from "next/link";
import {
  SectionTitle,
  SplitPillButton,
} from "@/components/mystory/MyStoryUI";
import { PageBanner } from "@/components/ui/PageBanner";
import {
  Reveal,
  StaggerGroup,
  StaggerItem,
} from "@/components/mystory/MotionPrimitives";
import { ArrowUpRight, CheckCircle2 } from "lucide-react";

import { buildNextMetadata } from "@/lib/mydailykit";
import { PageJsonLd } from "@/components/seo/PageJsonLd";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbJsonLd } from "@/lib/seo/jsonld";
import { getPublishedServices, type PublicService } from "@/lib/content/public";
import { ServiceIcon } from "@/components/studio/cms/services/icons";
import { Engagements } from "@/components/conversion/Engagements";
import { TrustStrip } from "@/components/conversion/TrustStrip";
import { requireSeo } from "@/data/seoKeywords";
import { specializedServices } from "@/data/specializedServices";

export async function generateMetadata() {
  return buildNextMetadata("/services");
}

const SEO = requireSeo("/services");

/**
 * Card call-to-action. Defaults to the contact form with the service named;
 * Studio can override the label and link per service.
 */
function serviceCta(srv: PublicService): { label: string; href: string } {
  const label = srv.ctaLabel?.trim() || "Inquire About Service";
  const href = srv.ctaHref?.trim();
  if (!href || href === "/contact") {
    return { label, href: `/contact?service=${encodeURIComponent(srv.title)}` };
  }
  return { label, href };
}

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

/**
 * Services. Cards come from HeyJohnry Studio → Services (published, in
 * display order, cached with the `content:services` tag); src/data/services.ts
 * is the fallback when the database is unavailable.
 */
export default async function ServicesPage() {
  const services = await getPublishedServices();
  return (
    <div className="bg-[#0d0d0d] min-h-screen overflow-hidden">
      <PageJsonLd path="/services" />
      <JsonLd data={[breadcrumbJsonLd([{ label: "Home", href: "/" }, { label: "Services", href: "/services" }])]} />
      <PageBanner
        title={SEO.h1}
        subtitle={SEO.intro}
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "Services" }]}
        backgroundImage="/43538253_2209919549292572_6957302018234908672_n.jpg"
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 space-y-24">
        {/* Services Grid */}
        <div>
          <Reveal className="mb-16">
            <SectionTitle
              eyebrow="MY SERVICES"
              title="HOW I WORK"
            />
          </Reveal>

          <StaggerGroup className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12 pt-4">
            {services.map((srv) => {
              const cta = serviceCta(srv);
              return (
                <StaggerItem key={srv.slug}>
                  <div className="mystory-card relative pt-14 pb-7 px-7 flex flex-col justify-between h-full group">
                    <div className="absolute -top-7 left-7 w-14 h-14 rounded-full bg-[#191919] border-2 border-[#e40a2d] text-[#e40a2d] group-hover:bg-[#e40a2d] group-hover:text-white flex items-center justify-center shadow-[0_10px_25px_rgba(228,10,45,0.25)] transition-all">
                      <ServiceIcon name={srv.icon} className="w-6 h-6" />
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <h2 className="font-display text-2xl font-bold uppercase text-white group-hover:text-[#e40a2d] transition-colors">
                          {srv.title}
                        </h2>
                      </div>

                      {srv.badge && (
                        <span className="inline-block mb-3 font-display text-[10px] uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-[#e40a2d]/15 text-[#ff4d6a] border border-[#e40a2d]/30">
                          {srv.badge}
                        </span>
                      )}

                      <p className="text-sm text-[#878c8f] leading-relaxed mb-6">
                        {srv.description}
                      </p>

                      <div className="space-y-2.5 mb-6">
                        <div className="font-display text-[11px] uppercase tracking-[0.18em] text-[#f52b47]">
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

                    <div
                      className={
                        srv.priceLabel
                          ? "pt-4 border-t border-white/8 flex flex-wrap items-center justify-between gap-3"
                          : "pt-4 border-t border-white/8"
                      }
                    >
                      <Link
                        href={cta.href}
                        className="inline-flex items-center gap-2 font-display text-xs font-semibold uppercase tracking-[0.14em] text-white group-hover:text-[#e40a2d] transition-colors"
                      >
                        <span>{cta.label}</span>
                        <ArrowUpRight className="w-4 h-4 text-[#e40a2d]" />
                      </Link>
                      {srv.priceLabel && (
                        <span className="font-display text-xs font-semibold uppercase tracking-[0.14em] text-[#b4b8bb]">
                          {srv.priceLabel}
                        </span>
                      )}
                    </div>
                  </div>
                </StaggerItem>
              );
            })}
          </StaggerGroup>
        </div>

        {/* Specialized services: a landing page for each specific need */}
        <div>
          <Reveal className="mb-12">
            <SectionTitle eyebrow="SPECIALIZED SERVICES" title="HIRE ME FOR A SPECIFIC NEED" />
          </Reveal>

          <StaggerGroup className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {specializedServices.map((s) => (
              <StaggerItem key={s.route}>
                <Link
                  href={s.route}
                  className="mystory-card group p-6 h-full flex flex-col justify-between gap-5"
                >
                  <div className="space-y-3">
                    <h3 className="font-display text-xl font-bold uppercase text-white group-hover:text-[#e40a2d] transition-colors">
                      {s.label}
                    </h3>
                    <p className="text-sm text-[#878c8f] leading-relaxed">{s.blurb}</p>
                  </div>
                  <span className="inline-flex items-center gap-2 pt-4 border-t border-white/8 font-display text-xs font-semibold uppercase tracking-[0.14em] text-white group-hover:text-[#e40a2d] transition-colors">
                    <span>View service</span>
                    <ArrowUpRight className="w-4 h-4 text-[#e40a2d]" aria-hidden="true" />
                  </span>
                </Link>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </div>

        {/* Typical engagements: packages that open /contact with the type preselected */}
        <Engagements />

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
              <div className="font-display text-xs uppercase tracking-[0.2em] text-[#f52b47]">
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
          <TrustStrip className="mt-6" />
        </Reveal>
      </div>
    </div>
  );
}
