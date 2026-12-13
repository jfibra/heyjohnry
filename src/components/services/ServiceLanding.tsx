import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2, MapPin } from "lucide-react";
import { PageBanner } from "@/components/ui/PageBanner";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { SplitPillButton } from "@/components/ui/SplitPillButton";
import { Engagements } from "@/components/conversion/Engagements";
import { TestimonialsSection } from "@/components/conversion/Testimonials";
import { RecommendationsSection } from "@/components/conversion/Recommendations";
import { BookCallButton } from "@/components/conversion/BookCallButton";
import { TrustStrip } from "@/components/conversion/TrustStrip";
import { VerifiedElsewhere } from "@/components/conversion/VerifiedElsewhere";
import { InlineLinks } from "@/components/content/InlineLinks";
import { JsonLd } from "@/components/seo/JsonLd";
import { CONTACT } from "@/config/social";
import { requireSeo } from "@/data/seoKeywords";
import { landingFor, type LandingPage } from "@/data/servicePages";
import { specializedServices } from "@/data/specializedServices";
import { getPublishedProjects } from "@/lib/content/public";
import { getShownTestimonials } from "@/lib/content/testimonials";
import { resolveLandingFaqs } from "@/lib/content/landing-faqs";
import { PERSON_ID } from "@/lib/mydailykit";
import { IntroVideoSection } from "@/components/video/IntroVideoSection";
import {
  breadcrumbJsonLd,
  faqJsonLd,
  professionalServiceJsonLd,
  serviceJsonLd,
  type Crumb,
} from "@/lib/seo/jsonld";

const body = "text-[15px] sm:text-base text-[#b4b8bb] leading-relaxed";

function trailFor(page: LandingPage): Crumb[] {
  const seo = requireSeo(page.route);
  return [
    { label: "Home", href: "/" },
    ...(page.parent ? [page.parent] : []),
    { label: seo.label, href: page.route },
  ];
}

/** JSON-LD for a landing page: Service or ProfessionalService, breadcrumbs and the visible FAQ. */
function landingJsonLd(page: LandingPage) {
  const seo = requireSeo(page.route);
  const main =
    page.schema.type === "ProfessionalService"
      ? professionalServiceJsonLd({
          name: page.schema.name,
          url: page.route,
          description: seo.description,
          personId: PERSON_ID,
          telephone: CONTACT.phoneHref.replace(/^tel:/, ""),
          email: CONTACT.email,
          image: seo.ogImage,
        })
      : serviceJsonLd({
          name: page.schema.name,
          serviceType: page.schema.serviceType,
          url: page.route,
          description: seo.description,
          personId: PERSON_ID,
          image: seo.ogImage,
        });
  return [main, breadcrumbJsonLd(trailFor(page)), faqJsonLd(resolveLandingFaqs(page.faqs), page.route)];
}

/**
 * A landing page for one specific service (Next.js development, SaaS MVPs,
 * Cebu, hiring from the Philippines), built from src/data/servicePages.ts
 * with the site's existing banner, section titles, engagements, testimonials
 * and call-to-action blocks. Server-rendered; adds no client JavaScript of
 * its own.
 */
export async function ServiceLanding({ route }: { route: string }) {
  const page = landingFor(route);
  if (!page) return null;
  const seo = requireSeo(route);
  const trail = trailFor(page);
  const faqs = resolveLandingFaqs(page.faqs);

  const [projects, testimonials] = await Promise.all([getPublishedProjects(), getShownTestimonials()]);
  const work = page.work.slugs
    .map((slug) => projects.find((p) => p.slug === slug))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));
  const others = specializedServices.filter((s) => s.route !== route);

  return (
    <div className="bg-[#0d0d0d] min-h-screen overflow-hidden">
      <JsonLd data={landingJsonLd(page)} />
      <PageBanner
        title={seo.h1}
        subtitle={seo.intro}
        breadcrumbs={trail.map((c, i) => (i === trail.length - 1 ? { label: c.label } : c))}
        backgroundImage={null}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-20 sm:space-y-24">
        {/* Intro */}
        <section className="max-w-3xl space-y-5">
          <SectionTitle eyebrow={page.intro.eyebrow} title={page.intro.title} />
          {page.intro.paragraphs.map((p, i) => (
            <p key={i} className={body}>
              <InlineLinks text={p} />
            </p>
          ))}
        </section>

        {/* Intro video */}
        <IntroVideoSection placement={`service: ${route}`} eyebrow="MEET YOUR DEVELOPER" />

        {/* What's offered */}
        <section>
          <SectionTitle eyebrow={page.cards.eyebrow} title={page.cards.title} className="mb-10" />
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {page.cards.items.map((card) => (
              <li key={card.title} className="mystory-card p-6 sm:p-7 h-full space-y-3">
                <h3 className="flex items-start gap-2.5 font-display text-xl font-bold uppercase text-white">
                  <CheckCircle2 className="w-5 h-5 text-[#e40a2d] shrink-0 mt-1" aria-hidden="true" />
                  <span>{card.title}</span>
                </h3>
                <p className="text-sm text-[#b4b8bb] leading-relaxed">
                  <InlineLinks text={card.text} />
                </p>
              </li>
            ))}
          </ul>
        </section>

        {/* Case studies */}
        {work.length > 0 && (
          <section>
            <SectionTitle
              eyebrow={page.work.eyebrow}
              title={page.work.title}
              description={page.work.description}
              className="mb-10"
            />
            <ul className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {work.map((p) => (
                <li key={p.slug} className="mystory-card overflow-hidden h-full flex flex-col">
                  <div className="relative aspect-[16/10] bg-[#141414]">
                    <Image
                      src={p.image}
                      alt={`${p.title} website`}
                      fill
                      sizes="(min-width: 768px) 33vw, 100vw"
                      className="object-cover object-top"
                    />
                  </div>
                  <div className="p-6 flex flex-col gap-3 flex-1">
                    <div className="font-display text-[11px] uppercase tracking-[0.18em] text-[#f52b47]">{p.category}</div>
                    <h3 className="font-display text-xl font-bold uppercase text-white">{p.title}</h3>
                    <p className="text-sm text-[#b4b8bb] leading-relaxed flex-1">{p.tagline}</p>
                    {p.clientLocation && (
                      <div className="flex items-center gap-1.5 text-xs text-[#878c8f]">
                        <MapPin className="w-3.5 h-3.5 text-[#e40a2d]" aria-hidden="true" />
                        <span>{p.clientLocation}</span>
                      </div>
                    )}
                    <Link
                      href={`/projects/${p.slug}`}
                      className="inline-flex items-center gap-2 pt-3 border-t border-white/8 font-display text-xs font-semibold uppercase tracking-[0.14em] text-white hover:text-[#e40a2d] transition-colors"
                    >
                      <span>
                        Read the {p.title} case study
                      </span>
                      <ArrowUpRight className="w-4 h-4 text-[#e40a2d]" aria-hidden="true" />
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Process */}
        <section>
          <SectionTitle eyebrow={page.steps.eyebrow} title={page.steps.title} align="center" className="mb-10" />
          <ol
            className={`grid grid-cols-1 sm:grid-cols-2 gap-6 ${
              page.steps.items.length === 5 ? "lg:grid-cols-5" : "lg:grid-cols-4"
            }`}
          >
            {page.steps.items.map((step, i) => (
              <li key={step.title} className="mystory-bracket-left p-6 space-y-3 h-full">
                <div className="font-display text-3xl font-bold text-[#e40a2d]" aria-hidden="true">
                  {String(i + 1).padStart(2, "0")}
                </div>
                <h3 className="font-display text-xl font-bold uppercase text-white">{step.title}</h3>
                <p className="text-sm text-[#878c8f] leading-relaxed">
                  <InlineLinks text={step.text} />
                </p>
              </li>
            ))}
          </ol>
        </section>

        {/* Extra sections */}
        {page.sections?.map((section) => (
          <section key={section.title} className="max-w-3xl space-y-5">
            <SectionTitle eyebrow={section.eyebrow} title={section.title} />
            {section.paragraphs.map((p, i) => (
              <p key={i} className={body}>
                <InlineLinks text={p} />
              </p>
            ))}
          </section>
        ))}
        {page.verifiedProfiles && <VerifiedElsewhere className="-mt-10" />}

        {page.engagements && (
          <Engagements eyebrow="TYPICAL ENGAGEMENTS" title={page.engagements.title} description={page.engagements.description} />
        )}
      </div>

      {/* FAQ: the same questions and answers as the FAQPage JSON-LD */}
      {faqs.length > 0 && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
          <section className="max-w-3xl">
            <SectionTitle eyebrow="FAQ" title="Frequently asked questions" className="mb-8" />
            <div className="divide-y divide-white/10 border-y border-white/10">
              {faqs.map((faq) => (
                <div key={faq.q} className="py-6 space-y-2">
                  <h3 className="font-display text-lg sm:text-xl font-bold uppercase text-white">{faq.q}</h3>
                  <p className={body}>{faq.a}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* LinkedIn recommendations, then any client testimonials, just before the call to action */}
      <RecommendationsSection className="border-t" />
      <TestimonialsSection items={testimonials} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-20 sm:space-y-24">
        {/* Call to action */}
        <section className="mystory-bracket-left p-8 sm:p-12 flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="max-w-xl space-y-2">
            <div className="font-display text-xs uppercase tracking-[0.2em] text-[#f52b47]">{page.cta.eyebrow}</div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase text-white">{page.cta.title}</h2>
            <p className="text-sm text-[#b4b8bb]">{page.cta.text}</p>
          </div>
          <div className="flex flex-col sm:flex-row items-center gap-3">
            <SplitPillButton
              label={page.cta.label}
              href={page.cta.projectType ? `/contact?type=${encodeURIComponent(page.cta.projectType)}` : "/contact"}
              size="lg"
            />
            <BookCallButton placement={`service: ${route}`} />
          </div>
        </section>
        <TrustStrip className="-mt-14" />

        {/* Other specialized services */}
        <nav aria-labelledby="more-services">
          <h2 id="more-services" className="font-display text-xl sm:text-2xl font-bold uppercase text-white mb-6">
            More ways I can help
          </h2>
          <ul className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {others.map((s) => (
              <li key={s.route}>
                <Link
                  href={s.route}
                  className="mystory-card group p-5 h-full flex flex-col gap-2 hover:border-[#e40a2d]/60 transition-colors"
                >
                  <span className="inline-flex items-center gap-2 font-display text-base font-bold uppercase text-white group-hover:text-[#e40a2d] transition-colors">
                    {s.label}
                    <ArrowUpRight className="w-4 h-4 text-[#e40a2d]" aria-hidden="true" />
                  </span>
                  <span className="text-sm text-[#878c8f] leading-relaxed">{s.blurb}</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-sm text-[#b4b8bb]">
            Or see <InlineLinks text="[all web development services](/services)" />.
          </p>
        </nav>
      </div>
    </div>
  );
}
