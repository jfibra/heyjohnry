import React from "react";
import Image from "next/image";
import { siteConfig } from "@/data/siteConfig";
import { skillGroups } from "@/data/skills";
import { experiences } from "@/data/experience";
import { GithubIcon, LinkedinIcon } from "@/components/ui/Icons";
import {
  PageBanner,
  SectionTitle,
  SplitPillButton,
} from "@/components/mystory/MyStoryUI";
import {
  Reveal,
  StaggerGroup,
  StaggerItem,
  AnimatedSkillBar,
} from "@/components/mystory/MotionPrimitives";
import { MapPin, Compass, Zap, Heart } from "lucide-react";

import { buildNextMetadata } from "@/lib/mydailykit";
import { PageJsonLd } from "@/components/seo/PageJsonLd";

export async function generateMetadata() {
  return buildNextMetadata("/about", {
    fallback: {
      title: "About Johnry Fibra | HeyJohnry",
      description:
        "I'm Johnry. I like turning ideas into things people can actually use. Full-stack developer, software architect, and web tools creator based in Cebu, Philippines.",
    },
  });
}

const levelToPercent = (level: string): number => {
  if (level === "Advanced") return 95;
  if (level === "Specialized") return 92;
  return 86;
};

export default function AboutPage() {
  return (
    <div className="bg-[#0d0d0d] min-h-screen overflow-hidden">
      <PageJsonLd path="/about" />
      <PageBanner
        title="ABOUT ME"
        subtitle="Full-stack web architect, product builder, and creator of free web tools based in Cebu, Philippines."
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "About" }]}
        backgroundImage="/864869683_1105405352340465_1137373300181445207_n.jpg"
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 space-y-24">
        {/* Hero Narrative Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <Reveal direction="right" className="lg:col-span-7 space-y-6">
            <SectionTitle
              eyebrow="WHO AM I"
              title="TURNING IDEAS INTO REAL DIGITAL PRODUCTS"
            />

            <div className="text-sm sm:text-base text-[#b4b8bb] space-y-4 leading-relaxed">
              <p>
                Based in <strong className="text-white">Cebu, Philippines</strong>
                , I build high-performance web applications, specialized SaaS
                platforms, enterprise systems, and free browser utilities for
                creators.
              </p>
              <p className="text-[#878c8f]">
                Over the past 5+ years, I&apos;ve engineered everything from
                multi-carrier discount shipping calculators handling 50K+
                shipments to nationwide Philippine property portals and
                international summit platforms in Bangkok.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-[#141414] border border-white/10 text-xs text-white font-display uppercase tracking-wider">
                <MapPin className="w-3.5 h-3.5 text-[#e40a2d]" />
                <span>Cebu, Philippines</span>
              </div>
              <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-[#e40a2d]/15 border border-[#e40a2d]/40 text-xs text-[#e40a2d] font-display uppercase tracking-wider">
                <span className="w-2 h-2 rounded-full bg-[#e40a2d] animate-pulse" />
                <span>Open for Client Projects</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-4 border-t border-white/10">
              <SplitPillButton label="Hire Me" href="/contact" />
              <a
                href={siteConfig.links.github}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-3 rounded-full bg-[#141414] border border-white/12 hover:border-[#e40a2d] text-xs font-display uppercase tracking-wider text-white flex items-center gap-2 transition-colors"
              >
                <GithubIcon className="w-4 h-4" />
                <span>GitHub</span>
              </a>
              <a
                href={siteConfig.links.linkedin}
                target="_blank"
                rel="noopener noreferrer"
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
                  src="/917464222_4828860537398447_3708970638015089192_n.avif.jpeg"
                  alt="Johnry Fibra"
                  fill
                  priority
                  className="object-cover object-top"
                  sizes="(max-width: 768px) 100vw, 450px"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0d0d0d] via-transparent to-transparent" />
                <div className="absolute bottom-5 left-5 right-5">
                  <div className="font-display text-2xl font-bold uppercase text-white">
                    Johnry Fibra
                  </div>
                  <div className="font-display text-xs uppercase tracking-[0.18em] text-[#e40a2d]">
                    Full-Stack Software Engineer
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </div>

        {/* Core Principles */}
        <div>
          <Reveal className="mb-12">
            <SectionTitle
              eyebrow="CORE PRINCIPLES"
              title="ENGINEERING PHILOSOPHY"
            />
          </Reveal>

          <StaggerGroup className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {[
              {
                icon: Compass,
                title: "Utility First",
                desc: "Pretty interfaces mean nothing if the product doesn't solve real human or business problems efficiently. Every line of code delivers measurable utility.",
              },
              {
                icon: Zap,
                title: "Obsessive Performance",
                desc: "Speed is a core feature. Sub-second queries, minimal bundle sizes, edge rendering, and zero layout shift make digital products feel effortless.",
              },
              {
                icon: Heart,
                title: "Craft & Reliability",
                desc: "Clean architecture, thorough validation, and strict typing. Code that is easy to maintain, scale, and hand off to teams long after deployment.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <StaggerItem key={item.title}>
                  <div className="mystory-card p-7 space-y-4 h-full group">
                    <div className="w-12 h-12 rounded-full bg-[#191919] border border-[#e40a2d]/50 group-hover:bg-[#e40a2d] text-[#e40a2d] group-hover:text-white flex items-center justify-center transition-all">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="font-display text-xl font-bold uppercase text-white">
                      {item.title}
                    </h3>
                    <p className="text-sm text-[#878c8f] leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </StaggerItem>
              );
            })}
          </StaggerGroup>
        </div>

        {/* Technical Arsenal */}
        <div>
          <Reveal className="mb-12">
            <SectionTitle
              eyebrow="TECHNICAL ARSENAL"
              title="SKILLS & ARCHITECTURE"
              align="center"
            />
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
            {skillGroups.map((group) => (
              <Reveal key={group.category}>
                <div className="mystory-card p-7 space-y-6 h-full">
                  <div>
                    <div className="font-display text-xs uppercase tracking-[0.2em] text-[#e40a2d] mb-1">
                      SPECIALTY
                    </div>
                    <h3 className="font-display text-2xl font-bold uppercase text-white">
                      {group.category}
                    </h3>
                    <p className="text-xs text-[#878c8f] mt-1">
                      {group.description}
                    </p>
                  </div>

                  <div className="space-y-4">
                    {group.skills.map((s, idx) => (
                      <AnimatedSkillBar
                        key={s.name}
                        name={s.name}
                        percent={levelToPercent(s.level)}
                        delay={idx * 0.04}
                      />
                    ))}
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>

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
                      <div className="text-xs font-semibold text-[#e40a2d]">
                        {item.organization} — {item.location}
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
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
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

        {/* Bottom CTA */}
        <Reveal>
          <div className="mystory-bracket-left p-8 sm:p-12 flex flex-col md:flex-row items-center justify-between gap-8">
            <div className="max-w-xl space-y-2">
              <div className="font-display text-xs uppercase tracking-[0.2em] text-[#e40a2d]">
                READY TO COLLABORATE
              </div>
              <h3 className="font-display text-2xl sm:text-3xl font-bold uppercase text-white">
                LET&apos;S TALK ABOUT WHAT YOU&apos;RE BUILDING.
              </h3>
              <p className="text-sm text-[#878c8f]">
                Whether you need full-stack technical leadership, a custom SaaS
                build, or system architecture consulting.
              </p>
            </div>
            <SplitPillButton label="Start a Project" href="/contact" size="lg" />
          </div>
        </Reveal>
      </div>
    </div>
  );
}
