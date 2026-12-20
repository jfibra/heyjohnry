"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { siteConfig } from "@/data/siteConfig";
import { specializedServices } from "@/data/specializedServices";
import { clientLogo } from "@/data/clientLogos";
import { formatPostDate, isoDate, wasUpdated } from "@/lib/content/dates";
import { isGeneratedCover } from "@/lib/content/covers";
import type { HomepageSettings } from "@/lib/studio/types";
import type { HomeSectionKey } from "@/components/studio/cms/site/options";
import { LinkedinIcon } from "@/components/ui/Icons";
import {
  Reveal,
  StaggerGroup,
  StaggerItem,
  CountUp,
} from "@/components/mystory/MotionPrimitives";
import { SplitPillButton, SectionTitle } from "@/components/mystory/MyStoryUI";
import { InquiryErrorNotice, useInquiry } from "@/components/contact/useInquiry";
import { BookCallButton } from "@/components/conversion/BookCallButton";
import { TrustStrip } from "@/components/conversion/TrustStrip";
import { RecommendedByLine } from "@/components/conversion/Recommendations";
import { SocialIcons } from "@/components/social/SocialIcons";
import {
  Mail,
  Phone,
  MapPin,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Plus,
  Minus,
  Globe,
  Calendar,
  User,
  CheckCircle2,
  Loader2,
} from "lucide-react";

export interface HomeProject {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  image: string;
  liveUrl: string;
  category: string;
  badge?: string;
  /** "Live since 2024", "Ongoing", "Completed"… */
  status: string;
  /** First measurable result from src/data/caseStudies.ts, once one is filled in. */
  result?: { label: string; value: string };
  tags: string[];
}

export interface HomePost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  publishedAt: string;
  author: string;
  readingTime: string;
  coverImage?: string;
  coverAlt?: string;
  updatedAt?: string;
}

export interface HomeTool {
  id: string;
  slug: string;
  name: string;
  description: string;
  /** Icon rendered on the server (keeps the icon set out of the client bundle) */
  icon: React.ReactNode;
  badge?: string;
  href: string;
}

export interface HomeExperience {
  id: string;
  role: string;
  organization: string;
  location: string;
  period: string;
  description: string;
}

export interface HomeClientProps {
  /** Homepage settings (Studio → Website → Homepage), already merged with the bundled defaults */
  content: HomepageSettings;
  /**
   * The H1 from src/data/seoKeywords.ts, split at " — ": the name in the
   * outlined crimson style and the role in solid white below it.
   */
  heading: { name: string; role: string };
  /** Server-rendered icons for content.service_highlights (same order) */
  serviceIcons: React.ReactNode[];
  hiddenSections: HomeSectionKey[];
  projects: HomeProject[];
  posts: HomePost[];
  tools: HomeTool[];
  toolCount: number;
  experiences: HomeExperience[];
  faqs: { q: string; a: string }[];
  /**
   * Static sections rendered on the server and passed in, so their markup
   * (and ProductionStack's icon paths) ships as HTML instead of client JS.
   */
  testimonials: React.ReactNode;
  engagements: React.ReactNode;
  productionStack: React.ReactNode;
  /** A client quote and the "Verified elsewhere" row, under the contact details. */
  contactProof: React.ReactNode;
  /** The intro video section, right after the hero and the marquee. */
  introVideo: React.ReactNode;
}

export default function HomeClient({
  content,
  heading,
  serviceIcons,
  hiddenSections,
  projects,
  posts,
  tools,
  toolCount,
  experiences,
  faqs,
  testimonials,
  engagements,
  productionStack,
  contactProof,
  introVideo,
}: HomeClientProps) {
  const show = (section: HomeSectionKey) => !hiddenSections.includes(section);
  const [stat1, stat2, stat3] = content.stats;
  const [projectOffset, setProjectOffset] = useState(0);
  // Carousel cards fade in on mount only after the visitor pages: the first
  // three are in the server HTML at full opacity.
  const [paged, setPaged] = useState(false);
  const reduceMotion = useReducedMotion();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Home contact form state
  const emptyForm = { name: "", email: "", phone: "", projectType: "", message: "" };
  const { submit, reset: resetInquiry, status: inquiryStatus, sending, error: inquiryError, honeypotField } = useInquiry("homepage");
  const submitted = inquiryStatus === "success";
  const [form, setForm] = useState(emptyForm);

  const portfolioList = projects;
  const visibleCount = 3;
  const maxOffset = Math.max(0, portfolioList.length - visibleCount);
  const displayedProjects = portfolioList.slice(
    projectOffset,
    projectOffset + visibleCount
  );
  const progressPct =
    maxOffset > 0 ? ((projectOffset + 1) / (maxOffset + 1)) * 100 : 100;

  const featuredTools = tools;

  const sendContact = async () => {
    const ok = await submit(form);
    // Fields are only cleared once the message is delivered.
    if (ok) setForm(emptyForm);
  };

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendContact();
  };

  return (
    <div className="bg-[#0d0d0d] text-[#878c8f] overflow-hidden">
      {/* =================================================================== */}
      {/* 1. HERO SECTION (MYSTORY SPLIT 2-COLUMN + VERTICAL SOCIAL STRIP)    */}
      {/* =================================================================== */}
      <section className="relative mystory-grain border-b border-white/8 pt-10 pb-16 sm:pt-14 sm:pb-24 lg:pt-16 lg:pb-24 overflow-hidden">
        <div className="mystory-glow-tl" />
        <div className="mystory-glow-tr opacity-45" />

        {/* Far-Left Vertical Social Strip (Desktop) */}
        <div className="hidden xl:flex flex-col items-center gap-4 fixed-none absolute left-6 top-1/2 -translate-y-1/2 z-20">
          <div className="w-px h-14 bg-white/15" />
          <a
            href={siteConfig.links.linkedin}
            target="_blank"
            rel="noopener noreferrer me"
            aria-label="HeyJohnry on LinkedIn"
            className="w-10 h-10 rounded-full border border-white/15 bg-[#141414]/90 hover:border-[#e40a2d] hover:bg-[#e40a2d] text-white flex items-center justify-center transition-all"
          >
            <LinkedinIcon className="w-4 h-4" />
          </a>
          <a
            href={siteConfig.links.email}
            aria-label="Email"
            className="w-10 h-10 rounded-full border border-white/15 bg-[#141414]/90 hover:border-[#e40a2d] hover:bg-[#e40a2d] text-white flex items-center justify-center transition-all"
          >
            <Mail className="w-4 h-4" />
          </a>
          <a
            href={siteConfig.links.phone}
            aria-label="Phone"
            className="w-10 h-10 rounded-full border border-white/15 bg-[#141414]/90 hover:border-[#e40a2d] hover:bg-[#e40a2d] text-white flex items-center justify-center transition-all"
          >
            <Phone className="w-4 h-4" />
          </a>
          <div className="w-px h-14 bg-white/15" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 xl:pl-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Column: Editorial Stack */}
            <div className="lg:col-span-7 space-y-6 text-left lg:text-right flex flex-col items-start lg:items-end">
              {/* Skewed Badge */}
              {/* The entrance is on a wrapper: the badge's own transform is its skew. */}
              <div className="rise-in" style={{ "--rise-from": "20px" } as React.CSSProperties}>
                <div className="mystory-skew-badge">
                  <span className="font-display text-xs sm:text-sm font-semibold uppercase tracking-[0.22em] text-[#f52b47]">
                    <span className="w-2 h-2 rounded-full bg-[#e40a2d] animate-pulse" />
                    {content.hero_badge}
                  </span>
                </div>
              </div>

              {/* Giant Outlined Crimson Name + Solid White Role */}
              <div
                className="rise-in"
                style={{ "--rise-from": "26px", animationDelay: "0.08s" } as React.CSSProperties}
              >
                {/* One H1 for name + role (keyword), styled exactly like the old h1 + div pair. */}
                <h1 className="font-bold">
                  <span className="block mystory-hero-name text-5xl sm:text-7xl xl:text-[84px]">
                    {heading.name}
                  </span>
                  <span className="sr-only"> — </span>
                  <span className="block mt-2 font-display text-3xl sm:text-5xl xl:text-[54px] uppercase text-white leading-[1.05] tracking-tight">
                    {heading.role}
                  </span>
                </h1>
              </div>

              {/* Bio Copy */}
              <p
                className="rise-in text-sm sm:text-base text-[#b4b8bb] max-w-xl leading-relaxed"
                style={{ "--rise-from": "20px", animationDelay: "0.16s" } as React.CSSProperties}
              >
                {content.hero_description}
              </p>

              {/* Inline Contact Metadata (Crimson labels, Muted gray values) */}
              <div
                className="rise-in flex flex-wrap items-center justify-start lg:justify-end gap-x-6 gap-y-2 text-xs sm:text-sm pt-1"
                style={{ "--rise-from": "18px", animationDelay: "0.22s" } as React.CSSProperties}
              >
                <div>
                  <span className="font-display uppercase tracking-wider text-[#f52b47] font-semibold mr-1.5">
                    Phone:
                  </span>
                  <a
                    href={siteConfig.links.phone}
                    className="text-[#b4b8bb] hover:text-white transition-colors"
                  >
                    {siteConfig.phone}
                  </a>
                </div>
                <div>
                  <span className="font-display uppercase tracking-wider text-[#f52b47] font-semibold mr-1.5">
                    Email:
                  </span>
                  <a
                    href={`mailto:${siteConfig.email}`}
                    className="text-[#b4b8bb] hover:text-white transition-colors"
                  >
                    {siteConfig.email}
                  </a>
                </div>
                <div>
                  <span className="font-display uppercase tracking-wider text-[#f52b47] font-semibold mr-1.5">
                    Address:
                  </span>
                  <span className="text-[#b4b8bb]">{siteConfig.location}</span>
                </div>
              </div>

              {/* Compact social row: the four most useful profiles */}
              <div
                className="rise-in flex lg:justify-end"
                style={{ "--rise-from": "18px", animationDelay: "0.25s" } as React.CSSProperties}
              >
                <SocialIcons variant="compact" only={["linkedin", "instagram", "youtube"]} ariaLabel="HeyJohnry on LinkedIn, Instagram and YouTube" />
              </div>

              {/* CTAs */}
              <div
                className="rise-in flex flex-wrap items-center justify-start lg:justify-end gap-4 pt-2"
                style={{ "--rise-from": "18px", animationDelay: "0.28s" } as React.CSSProperties}
              >
                <SplitPillButton
                  label={content.cta_primary.label}
                  href={content.cta_primary.href}
                  size="md"
                />
                <BookCallButton placement="home: hero" size="md" />
                <SplitPillButton
                  label={content.cta_secondary.label}
                  href={content.cta_secondary.href}
                  size="md"
                  variant="outline"
                />
                {/* Desktop only, as its own row. On phones any extra height here
                    pushes the portrait (the LCP image) below the fold and the
                    late-fading intro paragraph becomes the LCP element; phones
                    see this line next to the other calls to action. */}
                <RecommendedByLine align="right" className="hidden lg:block basis-full" />
              </div>
            </div>

            {/* Right Column: Dramatic Dark Editorial Portrait */}
            <motion.div
              // No opacity fade here: the portrait is the LCP element and must
              // be painted from the server HTML, not after hydration.
              initial={{ scale: 0.96 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.75, delay: 0.14 }}
              className="lg:col-span-5"
            >
              <div className="relative mx-auto max-w-md lg:max-w-none">
                {/* Crimson Backlight Ring */}
                <div className="absolute -inset-3 rounded-[28px] bg-gradient-to-tr from-[#e40a2d]/30 via-transparent to-[#e40a2d]/20 blur-2xl pointer-events-none" />

                <div className="relative rounded-[24px] overflow-hidden border border-white/12 bg-[#141414] shadow-[0_30px_80px_rgba(0,0,0,0.85)]">
                  <div className="relative aspect-[4/5] w-full">
                    <Image
                      src={content.hero_image}
                      alt={content.hero_image_alt}
                      fill
                      // LCP element: preloaded from <head> (ahead of the scripts) at high priority.
                      preload
                      fetchPriority="high"
                      className="object-cover object-top"
                      sizes="(max-width: 767px) 100vw, 460px"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0d0d0d] via-[#0d0d0d]/15 to-transparent" />
                  </div>

                  {/* Floating Status Overlay */}
                  <div className="absolute bottom-5 left-5 right-5 flex items-center justify-between gap-3 p-4 rounded-2xl bg-[#0d0d0d]/85 backdrop-blur-md border border-white/10">
                    <div>
                      <div className="font-display text-sm font-bold uppercase tracking-wider text-white">
                        {siteConfig.author}
                      </div>
                      <div className="text-xs text-[#f52b47] font-semibold">
                        {content.hero_location_label}
                      </div>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-[#e40a2d]/15 border border-[#e40a2d]/40 text-[11px] font-display uppercase tracking-wider text-[#f52b47] shrink-0">
                      Available
                    </span>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* 2. FULL-WIDTH CRIMSON MARQUEE TICKER                                */}
      {/* =================================================================== */}
      {show("marquee") && (
      <div className="bg-[#e40a2d] py-4 sm:py-5 overflow-hidden border-y border-white/10 select-none">
        <div className="animate-mystory-marquee items-center">
          {[...content.marquee_items, ...content.marquee_items].map((item, idx) => (
            <div
              key={`${item}-${idx}`}
              className="flex items-center gap-8 sm:gap-12 px-4 sm:px-6"
            >
              <span className="font-display text-xl sm:text-2xl md:text-3xl font-bold uppercase tracking-[0.08em] text-white whitespace-nowrap">
                {item}
              </span>
              <span className="text-white/90 text-xl sm:text-2xl animate-rotateme inline-block">
                ✦
              </span>
            </div>
          ))}
        </div>
      </div>
      )}

      {/* =================================================================== */}
      {/* 2b. INTRO VIDEO (click to play)                                     */}
      {/* =================================================================== */}
      {show("video") && introVideo}

      {/* =================================================================== */}
      {/* 3. ABOUT SECTION ("WHO AM I ?")                                     */}
      {/* =================================================================== */}
      {show("about") && (
      <section className="relative py-20 sm:py-28 bg-[#0d0d0d] border-b border-white/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
            {/* Left: Photo Collage + Animated Odometer Stat Cards */}
            <Reveal direction="right" className="lg:col-span-5 space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div className="relative aspect-[4/5] rounded-[20px] overflow-hidden border border-white/10 bg-[#141414] group">
                  <Image
                    src="/917464222_4828860537398447_3708970638015089192_n.avif.jpeg"
                    alt="Johnry Fibra Studio Portrait"
                    fill
                    className="object-cover object-top group-hover:scale-105 transition-transform duration-500"
                    sizes="(max-width: 767px) 50vw, (max-width: 1023px) 350px, 230px"
                  />
                </div>
                <div className="space-y-4 flex flex-col justify-between">
                  <div className="relative aspect-square rounded-[20px] overflow-hidden border border-white/10 bg-[#141414] group">
                    <Image
                      src="/43538253_2209919549292572_6957302018234908672_n.jpg"
                      alt="Johnry Fibra coding at developer workstation"
                      fill
                      className="object-cover object-center group-hover:scale-105 transition-transform duration-500"
                      sizes="(max-width: 767px) 50vw, (max-width: 1023px) 350px, 230px"
                    />
                  </div>
                  {stat1 && (
                  <div className="p-5 rounded-[20px] bg-[#141414] border border-white/10 border-l-[3px] border-l-[#e40a2d]">
                    <div className="font-display text-3xl sm:text-4xl font-bold text-white">
                      <CountUp target={stat1.value} suffix={stat1.suffix} />
                    </div>
                    <div className="font-display text-xs uppercase tracking-[0.14em] text-[#f52b47] mt-1">
                      {stat1.label}
                    </div>
                  </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {stat2 && (
                <div className="p-5 rounded-[20px] bg-[#141414] border border-white/10">
                  <div className="font-display text-3xl sm:text-4xl font-bold text-[#e40a2d]">
                    <CountUp target={stat2.value} suffix={stat2.suffix} />
                  </div>
                  <div className="font-display text-xs uppercase tracking-[0.14em] text-white mt-1">
                    {stat2.label}
                  </div>
                </div>
                )}
                {stat3 && (
                <div className="p-5 rounded-[20px] bg-[#141414] border border-white/10">
                  <div className="font-display text-3xl sm:text-4xl font-bold text-white">
                    <CountUp target={stat3.value} suffix={stat3.suffix} />
                  </div>
                  <div className="font-display text-xs uppercase tracking-[0.14em] text-[#f52b47] mt-1">
                    {stat3.label}
                  </div>
                </div>
                )}
              </div>
            </Reveal>

            {/* Right: Narrative + Personal Info Key-Value Grid */}
            <Reveal direction="left" className="lg:col-span-7 space-y-6">
              <SectionTitle
                eyebrow={content.about_eyebrow}
                title={content.about_title}
                description={content.about_description}
              />

              <p className="text-sm sm:text-base text-[#878c8f] leading-relaxed">
                {content.about_body}
              </p>

              {/* Personal Info Grid with Crimson Square Bullets */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3.5 pt-2 pb-3 border-y border-white/10">
                {content.personal_info.map((info) => (
                  <div
                    key={info.label}
                    className="flex items-center gap-3 text-sm"
                  >
                    <span className="w-2 h-2 bg-[#e40a2d] shrink-0" />
                    <span className="font-display uppercase tracking-wider text-white font-semibold min-w-[92px]">
                      {info.label}:
                    </span>
                    <span className="text-[#b4b8bb] truncate">{info.value}</span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <SplitPillButton label="More About Me" href="/about" />
                <SplitPillButton
                  label="View Projects"
                  href="/projects"
                  variant="outline"
                />
              </div>
            </Reveal>
          </div>
        </div>
      </section>
      )}

      {/* =================================================================== */}
      {/* 4. SERVICES SECTION ("HOW I WORK")                                  */}
      {/* =================================================================== */}
      {show("services") && (
      <section className="relative py-20 sm:py-28 bg-[#0d0d0d] border-b border-white/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-16">
            <SectionTitle
              eyebrow="MY SERVICES"
              title="HOW I WORK"
            />
            <SplitPillButton label="View All Services" href="/services" />
          </Reveal>

          <StaggerGroup className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-6">
            {content.service_highlights.map((srv, srvIdx) => {
              return (
                <StaggerItem key={srv.title}>
                  <div className="mystory-card relative pt-14 pb-8 px-7 h-full flex flex-col justify-between group">
                    {/* Overlapping Top Circular Icon Badge */}
                    <div className="absolute -top-8 left-7 w-16 h-16 rounded-full bg-[#191919] border-2 border-[#e40a2d] text-[#e40a2d] group-hover:bg-[#e40a2d] group-hover:text-white flex items-center justify-center shadow-[0_10px_25px_rgba(228,10,45,0.28)] transition-all duration-300">
                      {serviceIcons[srvIdx]}
                    </div>

                    <div>
                      <h3 className="font-display text-2xl font-bold uppercase text-white mb-3 group-hover:text-[#e40a2d] transition-colors">
                        {srv.title}
                      </h3>
                      <p className="text-sm text-[#878c8f] leading-relaxed mb-6">
                        {srv.description}
                      </p>
                    </div>

                    <Link
                      href={srv.href}
                      className="inline-flex items-center gap-2 font-display text-xs font-semibold uppercase tracking-[0.14em] text-white group-hover:text-[#e40a2d] transition-colors pt-4 border-t border-white/8"
                    >
                      <span>View Services</span>
                      <ArrowUpRight className="w-4 h-4 text-[#e40a2d]" />
                    </Link>
                  </div>
                </StaggerItem>
              );
            })}
          </StaggerGroup>

          {/* Specialized services: Next.js development, SaaS MVPs, Cebu, hiring from the Philippines */}
          <nav aria-label="Specialized services" className="mt-12 flex flex-wrap items-center gap-2.5">
            <span className="font-display text-xs uppercase tracking-[0.18em] text-[#f52b47] mr-2">
              Specialized services:
            </span>
            {specializedServices.map((s) => (
              <Link
                key={s.route}
                href={s.route}
                className="px-3.5 py-1.5 rounded-full bg-[#141414] border border-white/10 hover:border-[#e40a2d] text-xs text-white/85 hover:text-white transition-colors inline-flex items-center gap-1"
              >
                <span>{s.label}</span>
                <ArrowUpRight className="w-3 h-3 text-[#e40a2d]" />
              </Link>
            ))}
          </nav>
        </div>
      </section>
      )}

      {/* =================================================================== */}
      {/* 5. FEATURED PORTFOLIO CAROUSEL                                      */}
      {/* =================================================================== */}
      {show("portfolio") && portfolioList.length > 0 && (
      <section className="relative py-20 sm:py-28 bg-[#0d0d0d] border-b border-white/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <SectionTitle eyebrow="PORTFOLIO" title="FEATURED WEB DEVELOPMENT PROJECTS" />
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setPaged(true);
                  setProjectOffset((p) => Math.max(0, p - 1));
                }}
                disabled={projectOffset === 0}
                aria-label="Previous projects"
                className="w-11 h-11 rounded-full bg-[#191919] border border-white/12 hover:bg-[#e40a2d] hover:border-[#e40a2d] text-white flex items-center justify-center transition-all disabled:opacity-35 cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setPaged(true);
                  setProjectOffset((p) => Math.min(maxOffset, p + 1));
                }}
                disabled={projectOffset >= maxOffset}
                aria-label="Next projects"
                className="w-11 h-11 rounded-full bg-[#191919] border border-white/12 hover:bg-[#e40a2d] hover:border-[#e40a2d] text-white flex items-center justify-center transition-all disabled:opacity-35 cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
              <div className="hidden sm:block ml-2">
                <SplitPillButton
                  label="View All Projects"
                  href="/projects"
                  size="sm"
                />
              </div>
            </div>
          </Reveal>

          {/* 3-Column Portfolio Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {displayedProjects.map((project) => (
              <motion.div
                key={project.id}
                layout={!reduceMotion}
                data-card
                initial={paged && !reduceMotion ? { opacity: 0, y: 20 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="mystory-card overflow-hidden flex flex-col justify-between group"
              >
                <div>
                  {/* Project Thumbnail */}
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#191919] border-b border-white/8">
                    <Image
                      src={
                        project.image || `/images/projects/${project.slug}.jpg`
                      }
                      alt={`${project.title} website screenshot`}
                      fill
                      quality={75}
                      className="object-cover object-top group-hover:scale-105 transition-transform duration-500"
                      sizes="(max-width: 767px) 100vw, (max-width: 1023px) 50vw, (max-width: 1279px) 33vw, 390px"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0d0d0d]/85 via-transparent to-transparent" />

                    {/* Quick Action Pills */}
                    <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
                      {project.liveUrl && (
                        <a
                          href={project.liveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-full bg-[#e40a2d] hover:bg-white hover:text-[#0d0d0d] text-white font-display text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1 transition-colors"
                        >
                          <Globe className="w-3 h-3" />
                          <span>Live Demo</span>
                        </a>
                      )}
                      <Link
                        href={`/projects/${project.slug}`}
                        className="px-3 py-1.5 rounded-full bg-[#0d0d0d]/85 border border-white/15 hover:border-[#e40a2d] text-white font-display text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1 transition-colors"
                      >
                        <span>Case Study</span>
                        <ArrowUpRight className="w-3 h-3 text-[#e40a2d]" />
                      </Link>
                    </div>
                  </div>

                  {/* Body */}
                  <div className="p-6 space-y-4">
                    <div>
                      <h3 className="font-display text-2xl font-bold uppercase text-white group-hover:text-[#e40a2d] transition-colors">
                        <Link href={`/projects/${project.slug}`}>
                          {project.title}
                        </Link>
                      </h3>
                      <p className="text-xs text-[#878c8f] mt-1 line-clamp-2">
                        {project.tagline}
                      </p>
                    </div>

                    {/* Crimson PROJECT INFO Micro-Header */}
                    <div className="pt-3 border-t border-white/8 space-y-2">
                      <div className="font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-[#f52b47]">
                        PROJECT INFO
                      </div>
                      <div className="space-y-1.5 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-2 text-[#878c8f]">
                            <span className="w-[3px] h-3 bg-[#e40a2d] rounded-full" />
                            Category
                          </span>
                          <span className="text-white font-medium">
                            {project.category}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-2 text-[#878c8f]">
                            <span className="w-[3px] h-3 bg-[#e40a2d] rounded-full" />
                            Status
                          </span>
                          <span className="text-white font-medium">
                            {project.status}
                          </span>
                        </div>
                        {project.result && (
                          <div className="flex items-center justify-between gap-3">
                            <span className="flex items-center gap-2 text-[#878c8f] min-w-0">
                              <span className="w-[3px] h-3 bg-[#e40a2d] rounded-full shrink-0" />
                              <span className="truncate">{project.result.label}</span>
                            </span>
                            <span className="text-[#f52b47] font-semibold shrink-0">
                              {project.result.value}
                            </span>
                          </div>
                        )}
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-2 text-[#878c8f]">
                            <span className="w-[3px] h-3 bg-[#e40a2d] rounded-full" />
                            Stack
                          </span>
                          <span className="text-white font-medium truncate max-w-[160px]">
                            {project.tags.slice(0, 2).join(", ")}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Crimson Progress Bar */}
          <div className="mt-8 h-[3px] w-full bg-white/10 rounded-full overflow-hidden">
            <motion.div
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.4 }}
              className="h-full bg-[#e40a2d]"
            />
          </div>

          {/* Every case study as a plain link: the carousel only renders three at a time */}
          <nav aria-label="All case studies" className="mt-8 flex flex-wrap items-center gap-2.5">
            <span className="font-display text-xs uppercase tracking-[0.18em] text-[#f52b47] mr-2">
              All case studies:
            </span>
            {portfolioList.map((project) => (
              <Link
                key={project.id}
                href={`/projects/${project.slug}`}
                className="px-3.5 py-1.5 rounded-full bg-[#141414] border border-white/10 hover:border-[#e40a2d] text-xs text-white/85 hover:text-white transition-colors"
              >
                {project.title}
              </Link>
            ))}
          </nav>
        </div>
      </section>
      )}

      {/* =================================================================== */}
      {/* TESTIMONIALS (hidden until there is at least one real quote)        */}
      {/* =================================================================== */}
      {show("testimonials") && testimonials}

      {/* =================================================================== */}
      {/* TYPICAL ENGAGEMENTS                                                 */}
      {/* =================================================================== */}
      <section className="relative py-20 sm:py-28 bg-[#111111] border-b border-white/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {engagements}
        </div>
      </section>

      {/* =================================================================== */}
      {/* 6. FREE WEB TOOLS SPOTLIGHT                                         */}
      {/* =================================================================== */}
      {show("tools") && featuredTools.length > 0 && (
      <section className="relative py-20 sm:py-24 bg-[#111111] border-b border-white/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <SectionTitle
              eyebrow="FREE UTILITIES"
              title="BROWSER UTILITIES"
              description="Fast, privacy-first helpers for creators and engineers. No paywalls, no sign-up."
            />
            <SplitPillButton label={`Browse all ${toolCount}`} href="/tools" />
          </Reveal>

          <StaggerGroup className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {featuredTools.map((tool) => (
              <StaggerItem key={tool.id}>
                <Link
                  href={tool.href}
                  className="mystory-card p-6 h-full flex flex-col justify-between group"
                >
                  <div>
                    <div className="flex items-center justify-between mb-5">
                      <div className="w-12 h-12 rounded-full bg-[#191919] border border-white/10 group-hover:bg-[#e40a2d] group-hover:border-[#e40a2d] text-[#e40a2d] group-hover:text-white flex items-center justify-center transition-all">
                        {tool.icon}
                      </div>
                      {tool.badge && (
                        <span className="font-display text-[10px] uppercase tracking-widest px-2.5 py-1 rounded-full bg-[#e40a2d]/15 text-[#ff4d6a] border border-[#e40a2d]/30">
                          {tool.badge}
                        </span>
                      )}
                    </div>
                    <h3 className="font-display text-lg font-bold uppercase text-white mb-2 group-hover:text-[#e40a2d] transition-colors">
                      {tool.name}
                    </h3>
                    <p className="text-xs text-[#878c8f] line-clamp-2 leading-relaxed">
                      {tool.description}
                    </p>
                  </div>
                  <div className="pt-4 mt-5 border-t border-white/8 flex items-center justify-between font-display text-xs uppercase tracking-wider text-white group-hover:text-[#e40a2d] transition-colors">
                    <span>Open<span className="sr-only"> {tool.name}</span></span>
                    <ArrowUpRight className="w-4 h-4 text-[#e40a2d]" />
                  </div>
                </Link>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </div>
      </section>
      )}

      {/* =================================================================== */}
      {/* 7. RESUME SECTION ("MY RESUME")                                     */}
      {/* =================================================================== */}
      {show("resume") && (
      <section className="relative py-20 sm:py-28 bg-[#0d0d0d] border-b border-white/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="mb-14">
            <SectionTitle eyebrow="RESUME" title="MY RESUME" align="center" />
          </Reveal>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
            {/* Column 1: Experience */}
            <Reveal direction="right" className="space-y-5">
              <h3 className="font-display text-2xl font-bold uppercase text-white">
                Experience <span className="text-[#e40a2d]">:-</span>
              </h3>
              <div className="mystory-resume-card p-6 sm:p-8 space-y-8">
                {experiences.map((exp, idx) => (
                  <div
                    key={exp.id}
                    className={`relative pl-4 ${
                      idx !== experiences.length - 1
                        ? "pb-7 border-b border-white/8"
                        : ""
                    }`}
                  >
                    {/* Protruding Crimson Half-Pill Tab Marker */}
                    <span className="absolute -left-[30px] sm:-left-[38px] top-1 w-3 h-7 rounded-r-full bg-[#e40a2d]" />
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                      <h4 className="font-display text-xl font-bold uppercase text-white">
                        {exp.role}
                      </h4>
                      <span className="font-display text-xs uppercase tracking-wider text-[#f52b47] bg-[#e40a2d]/10 px-2.5 py-0.5 rounded-full">
                        {exp.period}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-[#b4b8bb] mb-2">
                      {[exp.organization, exp.location].filter(Boolean).join(" — ")}
                    </div>
                    <p className="text-sm text-[#878c8f] leading-relaxed">
                      {exp.description}
                    </p>
                  </div>
                ))}
              </div>
            </Reveal>

            {/* Column 2: Engineering Milestones */}
            <Reveal direction="left" className="space-y-5">
              <h3 className="font-display text-2xl font-bold uppercase text-white">
                Engineering Highlights <span className="text-[#e40a2d]">:-</span>
              </h3>
              <div className="mystory-resume-card p-6 sm:p-8 space-y-8">
                {content.capability_milestones.map((item, idx) => (
                  <div
                    key={item.title}
                    className={`relative pl-4 ${
                      idx !== content.capability_milestones.length - 1
                        ? "pb-7 border-b border-white/8"
                        : ""
                    }`}
                  >
                    <span className="absolute -left-[30px] sm:-left-[38px] top-1 w-3 h-7 rounded-r-full bg-[#e40a2d]" />
                    <h4 className="font-display text-xl font-bold uppercase text-white mb-1">
                      {item.title}
                    </h4>
                    <div className="text-xs font-semibold text-[#f52b47] mb-2">
                      {item.subtitle}
                    </div>
                    <p className="text-sm text-[#878c8f] leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                ))}
              </div>
            </Reveal>
          </div>
        </div>
      </section>
      )}

      {/* =================================================================== */}
      {/* 8. SHIPPED IN PRODUCTION (tools used on live projects)              */}
      {/* =================================================================== */}
      {show("skills") && (
      <section className="relative py-20 sm:py-28 bg-[#0d0d0d] border-b border-white/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {productionStack}
        </div>
      </section>
      )}

      {/* =================================================================== */}
      {/* 9. FULL-WIDTH CRIMSON CLIENT / PLATFORM BAND                        */}
      {/* =================================================================== */}
      {show("clients") && (
      <section className="bg-[#e40a2d] py-10 sm:py-12 border-y border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {content.client_platforms.map((brand) => {
              const logo = clientLogo(brand);
              return (
                <div
                  key={brand}
                  className="h-28 sm:h-32 px-4 py-3 rounded-xl bg-white flex flex-col items-center justify-center gap-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.18)] hover:-translate-y-1 transition-transform"
                >
                  {logo ? (
                    <>
                      <Image
                        src={logo.src}
                        alt={logo.alt}
                        width={logo.width}
                        height={logo.height}
                        sizes="160px"
                        className={`${logo.markOnly ? "h-14" : "h-full"} w-auto max-w-full object-contain ${logo.rounded ? "rounded-lg" : ""}`}
                      />
                      {logo.markOnly && (
                        <span className="font-display text-xs font-bold uppercase tracking-[0.12em] text-[#0d0d0d]">
                          {brand}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="text-center font-display text-sm sm:text-base font-bold uppercase tracking-[0.12em] text-[#0d0d0d]">
                      {brand}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
      )}

      {/* =================================================================== */}
      {/* 10. FAQ SECTION ("HAVE ANY QUESTIONS?")                             */}
      {/* =================================================================== */}
      {show("faq") && faqs.length > 0 && (
      <section className="relative py-20 sm:py-28 bg-[#0d0d0d] border-b border-white/8">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="mb-12">
            <SectionTitle
              eyebrow="FAQ"
              title="HAVE ANY QUESTIONS?"
              align="center"
            />
          </Reveal>

          <div className="space-y-4">
            {faqs.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <Reveal key={item.q} delay={idx * 0.05}>
                  <div
                    className={`rounded-[14px] bg-[#141414] border transition-colors ${
                      isOpen ? "border-[#e40a2d]/60" : "border-white/10"
                    }`}
                  >
                    <button
                      type="button"
                      id={`home-faq-q${idx}`}
                      aria-expanded={isOpen}
                      aria-controls={`home-faq-a${idx}`}
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="w-full px-6 py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                    >
                      <span className="font-display text-base sm:text-lg font-semibold uppercase tracking-wide text-white">
                        {item.q}
                      </span>
                      <span
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                          isOpen
                            ? "bg-[#e40a2d] text-white"
                            : "bg-[#191919] border border-white/12 text-white"
                        }`}
                      >
                        {isOpen ? (
                          <Minus className="w-4 h-4" />
                        ) : (
                          <Plus className="w-4 h-4" />
                        )}
                      </span>
                    </button>

                    {/* Every answer is in the HTML (search engines read them and the
                        FAQPage JSON-LD matches the page); closed ones collapse to
                        zero height and are inert. Same 0.28 s height + fade as before. */}
                    <div
                      id={`home-faq-a${idx}`}
                      role="region"
                      aria-labelledby={`home-faq-q${idx}`}
                      inert={!isOpen}
                      className={`grid transition-[grid-template-rows,opacity] duration-[280ms] ease-in-out ${
                        isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                      }`}
                    >
                      <div className="min-h-0 overflow-hidden">
                        <div className="px-6 pb-5 pt-1 text-sm text-[#878c8f] leading-relaxed border-t border-white/8">
                          {item.a}
                        </div>
                      </div>
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>
      )}

      {/* =================================================================== */}
      {/* 11. LATEST FROM THE BLOG (hidden when the newest post is stale)    */}
      {/* =================================================================== */}
      {show("blog") && posts.length > 0 && (
      <section className="relative py-20 sm:py-28 bg-[#0d0d0d] border-b border-white/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="mb-14">
            <SectionTitle
              eyebrow="BLOG & INSIGHTS"
              title="LATEST FROM THE BLOG"
              align="center"
            />
          </Reveal>

          <StaggerGroup className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {posts.map((post) => {
              const thumb = post.coverImage || "/blog/default.png";
              return (
              <StaggerItem key={post.id}>
                <article className="mystory-card overflow-hidden h-full flex flex-col justify-between group">
                  <div>
                    <Link
                      href={`/news/${post.slug}`}
                      className="block relative aspect-[16/9] w-full overflow-hidden bg-[#191919] border-b border-white/8"
                      aria-label={`Read “${post.title}”`}
                    >
                      <Image
                        src={thumb}
                        alt={post.coverAlt ?? `Cover image for “${post.title}”`}
                        fill
                        className="object-cover group-hover:scale-105 transition-transform duration-500"
                        sizes="(max-width: 767px) 100vw, (max-width: 1279px) 33vw, 390px"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0d0d0d]/80 via-transparent to-transparent" />
                      {/* Generated covers already show the category. */}
                      {!isGeneratedCover(thumb) && (
                        <span className="absolute top-3 left-3 font-display text-[11px] uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#e40a2d] text-white">
                        {post.category}
                      </span>
                      )}
                    </Link>

                    <div className="p-6 sm:p-7">
                    <div className="flex flex-wrap items-center gap-3 text-xs text-[#878c8f] mb-3 pb-3 border-b border-white/8">
                      <span className="font-display uppercase tracking-wider text-[#f52b47]">{post.category}</span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-[#e40a2d]" aria-hidden="true" />
                        <time dateTime={isoDate(post.publishedAt)}>{formatPostDate(post.publishedAt)}</time>
                      </span>
                      {wasUpdated(post.publishedAt, post.updatedAt) && (
                        <span>
                          Updated <time dateTime={isoDate(post.updatedAt)}>{formatPostDate(post.updatedAt)}</time>
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <User className="w-3.5 h-3.5 text-[#e40a2d]" />
                        {post.author}
                      </span>
                    </div>

                    <h3 className="font-display text-xl sm:text-2xl font-bold uppercase text-white leading-snug mb-3 group-hover:text-[#e40a2d] transition-colors">
                      <Link href={`/news/${post.slug}`}>{post.title}</Link>
                    </h3>

                    <p className="text-sm text-[#878c8f] line-clamp-3 leading-relaxed">
                      {post.excerpt}
                    </p>
                    </div>
                  </div>

                  <div className="px-6 sm:px-7 py-4 border-t border-white/8 flex items-center justify-between">
                    <span className="text-xs text-[#878c8f]">
                      {post.readingTime}
                    </span>
                    <Link
                      href={`/news/${post.slug}`}
                      className="inline-flex items-center gap-1.5 font-display text-xs font-semibold uppercase tracking-[0.14em] text-white group-hover:text-[#e40a2d] transition-colors"
                    >
                      <span>Read Article<span className="sr-only">: {post.title}</span></span>
                      <ArrowUpRight className="w-4 h-4 text-[#e40a2d]" />
                    </Link>
                  </div>
                </article>
              </StaggerItem>
            );
            })}
          </StaggerGroup>
        </div>
      </section>
      )}

      {/* =================================================================== */}
      {/* 12. CONTACT SECTION ("GET IN TOUCH NOW")                            */}
      {/* =================================================================== */}
      {show("contact") && (
      <section className="relative py-20 sm:py-28 bg-[#0d0d0d]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="mb-14">
            <SectionTitle
              eyebrow="CONTACT ME"
              title="GET IN TOUCH NOW"
              description="Have a product, web platform, or custom tool in mind? Drop a message and let's engineer it together."
            />
          </Reveal>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: 3 Crimson Left-Bracketed Contact Info Cards */}
            <Reveal direction="right" className="lg:col-span-5 space-y-5">
              <div className="mystory-bracket-left p-6 flex items-center gap-5">
                <span className="w-14 h-14 rounded-full bg-[#191919] border border-white/10 text-[#e40a2d] flex items-center justify-center shrink-0">
                  <Phone className="w-5 h-5" />
                </span>
                <div>
                  <div className="font-display text-xs uppercase tracking-[0.18em] text-[#f52b47] mb-1">
                    CALL / WHATSAPP
                  </div>
                  <a href={siteConfig.links.phone} className="font-display text-xl font-bold text-white hover:text-[#e40a2d] transition-colors">
                    {siteConfig.phone}
                  </a>
                  <div className="pt-1">
                    <a
                      href={siteConfig.links.whatsapp}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-display text-xs uppercase tracking-wider text-white/75 hover:text-[#e40a2d] underline underline-offset-2 transition-colors"
                    >
                      Message on WhatsApp
                    </a>
                  </div>
                </div>
              </div>

              <a
                href={`mailto:${siteConfig.email}`}
                className="mystory-bracket-left p-6 flex items-center gap-5 group block"
              >
                <span className="w-14 h-14 rounded-full bg-[#191919] border border-white/10 group-hover:bg-[#e40a2d] text-[#e40a2d] group-hover:text-white flex items-center justify-center shrink-0 transition-all">
                  <Mail className="w-5 h-5" />
                </span>
                <div>
                  <div className="font-display text-xs uppercase tracking-[0.18em] text-[#f52b47] mb-1">
                    WRITE EMAIL
                  </div>
                  <div className="font-display text-xl font-bold text-white break-all">
                    {siteConfig.email}
                  </div>
                </div>
              </a>

              <div className="mystory-bracket-left p-6 flex items-center gap-5">
                <span className="w-14 h-14 rounded-full bg-[#191919] border border-white/10 text-[#e40a2d] flex items-center justify-center shrink-0">
                  <MapPin className="w-5 h-5" />
                </span>
                <div>
                  <div className="font-display text-xs uppercase tracking-[0.18em] text-[#f52b47] mb-1">
                    BASED IN
                  </div>
                  <div className="font-display text-xl font-bold text-white">
                    {siteConfig.location}
                  </div>
                </div>
              </div>

              {contactProof}
            </Reveal>

            {/* Right: Crimson Left-Bracketed Contact Form */}
            <Reveal direction="left" className="lg:col-span-7">
              <div className="rounded-[20px] bg-[#141414] border border-white/10 p-6 sm:p-8">
                {submitted ? (
                  <div className="py-12 text-center space-y-4">
                    <CheckCircle2 className="w-14 h-14 text-[#e40a2d] mx-auto" />
                    <h3 className="font-display text-2xl font-bold uppercase text-white">
                      Message Received!
                    </h3>
                    <p className="text-sm text-[#878c8f] max-w-md mx-auto">
                      Thanks for reaching out. Your inquiry has been sent to{" "}
                      <span className="text-white">{siteConfig.author}</span>{" "}
                      and I&apos;ll reply within 2–4 hours on business days.
                    </p>
                    <SplitPillButton
                      label="Send Another"
                      onClick={resetInquiry}
                    />
                  </div>
                ) : (
                  <form onSubmit={handleContactSubmit} data-track-form="home_contact" className="relative space-y-4" aria-busy={sending}>
                    {honeypotField}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <input
                        type="text"
                        required
                        aria-label="Your name"
                        autoComplete="name"
                        placeholder="Your Name *"
                        value={form.name}
                        onChange={(e) =>
                          setForm({ ...form, name: e.target.value })
                        }
                        className="mystory-input px-4 py-3.5 text-sm"
                      />
                      <input
                        type="email"
                        required
                        aria-label="Email address"
                        autoComplete="email"
                        placeholder="Email Address *"
                        value={form.email}
                        onChange={(e) =>
                          setForm({ ...form, email: e.target.value })
                        }
                        className="mystory-input px-4 py-3.5 text-sm"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <input
                        type="tel"
                        aria-label="Phone or WhatsApp number"
                        autoComplete="tel"
                        placeholder="Phone / WhatsApp"
                        value={form.phone}
                        onChange={(e) =>
                          setForm({ ...form, phone: e.target.value })
                        }
                        className="mystory-input px-4 py-3.5 text-sm"
                      />
                      <select
                        aria-label="Project type"
                        value={form.projectType}
                        onChange={(e) =>
                          setForm({ ...form, projectType: e.target.value })
                        }
                        className={`mystory-input px-4 py-3.5 text-sm ${form.projectType ? "" : "text-[#878c8f]"}`}
                      >
                        <option value="">Select project type…</option>
                        <option value="Web App">Web Application</option>
                        <option value="SaaS Platform">SaaS Platform</option>
                        <option value="Website">Corporate Website</option>
                        <option value="Custom Tool">Custom Tool / API</option>
                        <option value="AI Integration">AI Integration</option>
                      </select>
                    </div>

                    <textarea
                      required
                      rows={5}
                      aria-label="Your message"
                      placeholder="Write your message or project requirements... *"
                      value={form.message}
                      onChange={(e) =>
                        setForm({ ...form, message: e.target.value })
                      }
                      className="mystory-input px-4 py-3.5 text-sm resize-none"
                    />

                    {inquiryStatus === "error" && inquiryError && (
                      <InquiryErrorNotice error={inquiryError} onRetry={() => void sendContact()} fields={form} />
                    )}

                    <div className="pt-2 flex flex-wrap items-center gap-3">
                      <SplitPillButton
                        type="submit"
                        disabled={sending}
                        label={sending ? "Sending..." : "Send Message"}
                        size="lg"
                      />
                      {sending && (
                        <Loader2 className="w-4 h-4 text-[#e40a2d] animate-spin" aria-label="Sending" />
                      )}
                      <BookCallButton placement="home: contact form" size="md" />
                    </div>
                    <TrustStrip align="left" className="pt-1" />
                  </form>
                )}
              </div>
            </Reveal>
          </div>
        </div>
      </section>
      )}
    </div>
  );
}
