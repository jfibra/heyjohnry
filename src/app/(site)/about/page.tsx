import React from "react";
import Image from "next/image";
import { IntroVideoSection } from "@/components/video/IntroVideoSection";
import { ServiceLinks } from "@/components/services/ServiceLinks";
import { InlineLinks } from "@/components/content/InlineLinks";
import { siteConfig } from "@/data/siteConfig";
import { aboutContent } from "@/data/about";
import {
  getPublicExperiences,
  getPublicSettings,
  safePublicImage,
} from "@/lib/content/public";
import { LinkedinIcon } from "@/components/ui/Icons";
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
import { ProductionStack } from "@/components/conversion/ProductionStack";
import { FeaturedRecommendation, RecommendedByLine } from "@/components/conversion/Recommendations";
import { SocialIcon } from "@/components/social/SocialIcons";
import { SOCIAL_LINKS } from "@/config/social";
import { MapPin } from "lucide-react";
import { ContentIcon } from "../content-icons";

import { buildNextMetadata } from "@/lib/mydailykit";
import { withVerifiedClaims } from "@/lib/content/claims";
import { PageJsonLd } from "@/components/seo/PageJsonLd";
import { requireSeo } from "@/data/seoKeywords";

export async function generateMetadata() {
  return buildNextMetadata("/about");
}

/**
 * Renders a biography paragraph as plain text. `**words**` are highlighted;
 * without markers, `autoHighlight` (the location) is highlighted once, which
 * reproduces the original design. CMS text is never rendered as HTML.
 */
function emphasize(text: string, autoHighlight?: string): React.ReactNode {
  const parts = text.split("**");
  if (parts.length > 1 && parts.length % 2 === 1) {
    return parts.map((part, i) =>
      i % 2 === 1 ? (
        <strong key={i} className="text-white">
          {part}
        </strong>
      ) : (
        part
      )
    );
  }
  const idx = autoHighlight ? text.indexOf(autoHighlight) : -1;
  if (autoHighlight && idx >= 0) {
    return (
      <>
        {text.slice(0, idx)}
        <strong className="text-white">{autoHighlight}</strong>
        {text.slice(idx + autoHighlight.length)}
      </>
    );
  }
  return text;
}

const text = (value: unknown, fallback: string): string =>
  typeof value === "string" && value.trim() ? value : fallback;

export default async function AboutPage() {
  const [settings, experiences] = await Promise.all([
    getPublicSettings("about"),
    getPublicExperiences(),
  ]);
  const d = aboutContent;
  const biography = (Array.isArray(settings.biography) ? settings.biography : []).filter(
    (p): p is string => typeof p === "string" && p.trim().length > 0
  );
  const paragraphs = (biography.length > 0 ? biography : d.biography).map(withVerifiedClaims);
  const usesMarkers = paragraphs.some((p) => p.includes("**"));
  const principles = (Array.isArray(settings.principles) ? settings.principles : []).filter(
    (p) => p && typeof p.title === "string" && p.title.trim()
  );

  return (
    <div className="bg-[#0d0d0d] min-h-screen overflow-hidden">
      <PageJsonLd path="/about" />
      <PageBanner
        title={requireSeo("/about").h1}
        subtitle={text(settings.banner_subtitle, d.banner_subtitle)}
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "About" }]}
        backgroundImage="/864869683_1105405352340465_1137373300181445207_n.jpg"
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 space-y-24">
        {/* Hero Narrative Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <Reveal direction="right" className="lg:col-span-7 space-y-6">
            <SectionTitle
              eyebrow={text(settings.eyebrow, d.eyebrow)}
              title={text(settings.headline, d.headline)}
            />

            <div className="text-sm sm:text-base text-[#b4b8bb] space-y-4 leading-relaxed">
              {paragraphs.map((paragraph, idx) => (
                <p
                  key={idx}
                  className={idx === 0 ? undefined : "text-[#878c8f]"}
                >
                  {emphasize(
                    paragraph,
                    idx === 0 && !usesMarkers ? siteConfig.location : undefined
                  )}
                </p>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-[#141414] border border-white/10 text-xs text-white font-display uppercase tracking-wider">
                <MapPin className="w-3.5 h-3.5 text-[#e40a2d]" />
                <span>Cebu, Philippines</span>
              </div>
              <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-[#e40a2d]/15 border border-[#e40a2d]/40 text-xs text-[#f52b47] font-display uppercase tracking-wider">
                <span className="w-2 h-2 rounded-full bg-[#e40a2d] animate-pulse" />
                <span>{text(settings.availability_label, d.availability_label)}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-4 border-t border-white/10">
              <SplitPillButton label="Hire Me" href="/contact" />
              <a
                href={siteConfig.links.linkedin}
                target="_blank"
                rel="noopener noreferrer me"
                className="px-5 py-3 rounded-full bg-[#141414] border border-white/12 hover:border-[#e40a2d] text-xs font-display uppercase tracking-wider text-white flex items-center gap-2 transition-colors"
              >
                <LinkedinIcon className="w-4 h-4" />
                <span>LinkedIn</span>
              </a>
            </div>
          </Reveal>

          <Reveal direction="left" className="lg:col-span-5">
            <div className="relative rounded-[24px] overflow-hidden border border-white/12 bg-[#141414] p-3 shadow-2xl">
              <div className="relative aspect-[4/5] w-full rounded-[18px] overflow-hidden">
                <Image
                  src={safePublicImage(settings.profile_image, d.profile_image)}
                  alt="Johnry Fibra"
                  fill
                  preload
                  className="object-cover object-top"
                  sizes="(max-width: 768px) 100vw, 450px"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0d0d0d] via-transparent to-transparent" />
                <div className="absolute bottom-5 left-5 right-5">
                  <div className="font-display text-2xl font-bold uppercase text-white">
                    Johnry Fibra
                  </div>
                  <div className="font-display text-xs uppercase tracking-[0.18em] text-[#f52b47]">
                    {text(settings.profile_image_caption, d.profile_image_caption)}
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </div>

        {/* Intro video */}
        <IntroVideoSection
          placement="about"
          eyebrow="IN MY OWN WORDS"
          title="MEET ME ON VIDEO"
          bookCall
        />

        {/* Core Principles */}
        <div>
          <Reveal className="mb-12">
            <SectionTitle
              eyebrow="CORE PRINCIPLES"
              title="ENGINEERING PHILOSOPHY"
            />
          </Reveal>

          <StaggerGroup className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {(principles.length > 0 ? principles : d.principles).map((item) => {
              return (
                <StaggerItem key={item.title}>
                  <div className="mystory-card p-7 space-y-4 h-full group">
                    <div className="w-12 h-12 rounded-full bg-[#191919] border border-[#e40a2d]/50 group-hover:bg-[#e40a2d] text-[#e40a2d] group-hover:text-white flex items-center justify-center transition-all">
                      <ContentIcon name={item.icon} fallback="Compass" className="w-5 h-5" />
                    </div>
                    <h3 className="font-display text-xl font-bold uppercase text-white">
                      {item.title}
                    </h3>
                    <p className="text-sm text-[#878c8f] leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </StaggerItem>
              );
            })}
          </StaggerGroup>
        </div>

        {/* Shipped in production (replaces the old skill % bars) */}
        <ProductionStack />

        {/* Career Journey (MyStory Resume Spine Style) */}
        <div>
          <Reveal className="mb-12">
            <SectionTitle
              eyebrow="CAREER JOURNEY"
              title="EXPERIENCE TIMELINE"
            />
          </Reveal>

          <Reveal>
            <div className="mystory-resume-card p-6 sm:p-10 space-y-10">
              {experiences.map((item, idx) => (
                <div
                  key={item.id}
                  className={`relative pl-4 ${
                    idx !== experiences.length - 1
                      ? "pb-8 border-b border-white/8"
                      : ""
                  }`}
                >
                  <span className="absolute -left-[30px] sm:-left-[46px] top-1 w-3 h-7 rounded-r-full bg-[#e40a2d]" />
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                    <div>
                      <h3 className="font-display text-2xl font-bold uppercase text-white">
                        {item.role}
                      </h3>
                      <div className="text-xs font-semibold text-[#f52b47]">
                        {[item.organization, item.location].filter(Boolean).join(" — ")}
                      </div>
                    </div>
                    <span className="font-display text-xs uppercase tracking-widest px-3 py-1 rounded-full bg-[#191919] border border-white/10 text-white self-start">
                      {item.period}
                    </span>
                  </div>

                  <p className="text-sm text-[#878c8f] leading-relaxed mb-4">
                    {item.description}
                  </p>

                  <div className="flex flex-wrap gap-2">
                    {item.skills.map((t) => (
                      <span
                        key={t}
                        className="text-[11px] font-display uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#191919] border border-white/10 text-[#b4b8bb]"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Reveal>
        </div>

        {/* LinkedIn recommendation (featured) */}
        <FeaturedRecommendation />

        {/* Life & Builder Moments Gallery */}
        <div>
          <Reveal className="mb-12">
            <SectionTitle
              eyebrow="GALLERY"
              title="BEHIND THE CODE"
              align="center"
            />
          </Reveal>

          <StaggerGroup className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                src: "/864787833_1105406539007013_2404819868445245237_n.jpg",
                caption: "National Real Estate Convention 2026",
              },
              {
                src: "/895149718_1119808177566849_5399917284327192103_n.jpeg",
                caption: "Filipino Homes & Rent.ph Engineering",
              },
              {
                src: "/43538253_2209919549292572_6957302018234908672_n.jpg",
                caption: "Coffee & Code at the Workstation",
              },
              {
                src: "/805027235_4741147142836454_7817189755673232914_n.jpg",
                caption: "Cebu, Philippines — Studio Base",
              },
            ].map((photo) => (
              <StaggerItem key={photo.src}>
                <div className="mystory-card overflow-hidden group">
                  <div className="relative aspect-[4/5] w-full overflow-hidden">
                    <Image
                      src={photo.src}
                      alt={photo.caption}
                      fill
                      className="object-cover object-top group-hover:scale-105 transition-transform duration-500"
                      sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, (max-width: 1279px) 25vw, 290px"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0d0d0d] via-transparent to-transparent" />
                    <div className="absolute bottom-3 left-3 right-3">
                      <span className="font-display text-xs uppercase tracking-wider text-white">
                        {photo.caption}
                      </span>
                    </div>
                  </div>
                </div>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </div>

        {/* Find me online: every profile from src/config/social.ts */}
        <section>
          <Reveal className="mb-12">
            <SectionTitle
              eyebrow="SOCIAL"
              title="FIND ME ONLINE"
              description="Where I share builds, tutorials and updates."
              align="center"
            />
          </Reveal>

          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {SOCIAL_LINKS.map((profile) => (
              <li key={profile.id}>
                <a
                  href={profile.url}
                  target="_blank"
                  rel="noopener noreferrer me"
                  className="group h-full flex items-start gap-4 p-5 rounded-[20px] bg-[#141414] border border-white/10 hover:border-[#e40a2d] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e40a2d] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0d0d0d]"
                >
                  <span className="w-11 h-11 shrink-0 rounded-full bg-[#191919] border border-white/10 text-[#b4b8bb] group-hover:text-[#e40a2d] group-hover:border-[#e40a2d] flex items-center justify-center transition-colors">
                    <SocialIcon id={profile.id} className="w-5 h-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-baseline gap-x-2">
                      <span className="font-display text-base font-bold uppercase tracking-wide text-white group-hover:text-[#e40a2d] transition-colors">
                        {profile.label}
                      </span>
                      <span className="text-xs text-[#878c8f]">{profile.handle}</span>
                    </span>
                    <span className="block text-sm text-[#b4b8bb] leading-relaxed mt-0.5">{profile.description}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>

        {/* What to hire me for, with links to the service pages and the portfolio */}
        <div className="space-y-6">
          <ServiceLinks heading="What I can build for you" />
          <p className="text-sm sm:text-base text-[#b4b8bb] leading-relaxed">
            <InlineLinks text="See finished work in my [web development portfolio](/projects), or all [web development services](/services)." />
          </p>
        </div>

        {/* Bottom CTA */}
        <Reveal>
          <div className="mystory-bracket-left p-8 sm:p-12 flex flex-col md:flex-row items-center justify-between gap-8">
            <div className="max-w-xl space-y-2">
              <div className="font-display text-xs uppercase tracking-[0.2em] text-[#f52b47]">
                READY TO COLLABORATE
              </div>
              <h3 className="font-display text-2xl sm:text-3xl font-bold uppercase text-white">
                LET&apos;S TALK ABOUT WHAT YOU&apos;RE BUILDING.
              </h3>
              <p className="text-sm text-[#878c8f]">
                Whether you need full-stack technical leadership, a custom SaaS
                build, or system architecture consulting.
              </p>
              <RecommendedByLine className="pt-2" />
            </div>
            <SplitPillButton label="Start a Project" href="/contact" size="lg" />
          </div>
        </Reveal>
      </div>
    </div>
  );
}
