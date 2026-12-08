"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { siteConfig } from "@/data/siteConfig";
import { initialProjects } from "@/data/projects";
import { experiences } from "@/data/experience";
import { initialNewsPosts } from "@/data/news";
import { toolsList } from "@/data/tools";
import { GithubIcon, LinkedinIcon } from "@/components/ui/Icons";
import {
  Reveal,
  StaggerGroup,
  StaggerItem,
  CountUp,
  AnimatedSkillBar,
} from "@/components/mystory/MotionPrimitives";
import { SplitPillButton, SectionTitle } from "@/components/mystory/MyStoryUI";
import {
  Mail,
  Phone,
  MapPin,
  LayoutDashboard,
  Wrench,
  Bot,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Plus,
  Minus,
  Globe,
  QrCode,
  Link2,
  FileJson,
  Minimize2,
  Calendar,
  User,
  CheckCircle2,
  Loader2,
  AlertCircle,
} from "lucide-react";

const marqueeItems = [
  "NEXT.JS 16",
  "FULL-STACK APPS",
  "SAAS PLATFORMS",
  "FREE WEB TOOLS",
  "UI/UX ENGINEERING",
  "CLOUD ARCHITECTURE",
  "POSTGRESQL & SUPABASE",
  "CORE WEB VITALS",
];

const coreServices = [
  {
    title: "Web Applications & SaaS",
    icon: LayoutDashboard,
    description:
      "Full-stack custom web apps, multi-tenant SaaS portals, and interactive dashboards engineered with Next.js, TypeScript, and PostgreSQL.",
    href: "/services",
  },
  {
    title: "Custom Business Tools",
    icon: Wrench,
    description:
      "Rate calculators, automated lead routing, workflow utilities, and high-throughput internal tools that replace manual bottlenecks.",
    href: "/services",
  },
  {
    title: "AI & Modern Integrations",
    icon: Bot,
    description:
      "Intelligent workflows, carrier & billing API integrations, edge-cached backends, and high-converting digital brand platforms.",
    href: "/services",
  },
];

const skillBars = [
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

const capabilityMilestones = [
  {
    title: "High-Scale Platform Architecture",
    subtitle: "Next.js App Router — Production",
    description:
      "Architected nationwide marketplaces, multi-carrier logistics rate engines, and international summit platforms serving tens of thousands of users.",
  },
  {
    title: "Free Developer Tools Suite",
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
];

const faqItems = [
  {
    q: "What types of web projects do you build?",
    a: "I engineer full-stack web applications, SaaS MVPs, custom business portals, real estate and logistics platforms, high-converting corporate websites, and specialized web tools using Next.js, React, TypeScript, and PostgreSQL.",
  },
  {
    q: "How does your project workflow and timeline work?",
    a: "Every project starts with a discovery and architecture roadmap, followed by interactive UI implementation, full-stack backend integration, and Core Web Vitals optimization. Most MVPs launch within 4 to 8 weeks.",
  },
  {
    q: "Are you available for freelance, contract, or long-term collaborations?",
    a: "Yes — I partner with startups, agencies, and businesses worldwide from my studio base in Cebu, Philippines for both fixed-scope builds and ongoing technical leadership.",
  },
  {
    q: "Are the 10 web tools on HeyJohnry really free to use?",
    a: "100% free with no paywalls or account required. Most tools run directly in your browser for maximum speed and privacy, while the Link Shortener is backed by a fast PostgreSQL database.",
  },
];

const clientPlatforms = [
  "OC HOSPITAL BEDS",
  "PEPTIDE PUNCH",
  "SIGNATURE OUTSOURCING",
  "BARAKOBREWS",
  "CHILOQUIN RENTALS",
  "SUGAR SPLASH",
];

export default function HomePage() {
  const [projectOffset, setProjectOffset] = useState(0);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Home contact form state
  const [sending, setSending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    projectType: "Web App",
    message: "",
  });

  const portfolioList = initialProjects;
  const visibleCount = 3;
  const maxOffset = Math.max(0, portfolioList.length - visibleCount);
  const displayedProjects = portfolioList.slice(
    projectOffset,
    projectOffset + visibleCount
  );
  const progressPct =
    maxOffset > 0 ? ((projectOffset + 1) / (maxOffset + 1)) * 100 : 100;

  const featuredTools = toolsList.slice(0, 4);

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send message.");
      setSubmitted(true);
      setForm({
        name: "",
        email: "",
        phone: "",
        projectType: "Web App",
        message: "",
      });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSending(false);
    }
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
            href={siteConfig.links.github}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub"
            className="w-10 h-10 rounded-full border border-white/15 bg-[#141414]/90 hover:border-[#e40a2d] hover:bg-[#e40a2d] text-white flex items-center justify-center transition-all"
          >
            <GithubIcon className="w-4 h-4" />
          </a>
          <a
            href={siteConfig.links.linkedin}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="LinkedIn"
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
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55 }}
                className="mystory-skew-badge"
              >
                <span className="font-display text-xs sm:text-sm font-semibold uppercase tracking-[0.22em] text-[#e40a2d]">
                  <span className="w-2 h-2 rounded-full bg-[#e40a2d] animate-pulse" />
                  MY DIGITAL SPACE
                </span>
              </motion.div>

              {/* Giant Outlined Crimson Name + Solid White Role */}
              <motion.div
                initial={{ opacity: 0, y: 26 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.08 }}
                className="space-y-2"
              >
                <h1 className="mystory-hero-name text-5xl sm:text-7xl xl:text-[84px] font-bold">
                  JOHNRY FIBRA
                </h1>
                <div className="font-display text-3xl sm:text-5xl xl:text-[54px] font-bold uppercase text-white leading-[1.05] tracking-tight">
                  FULL STACK DEVELOPER
                </div>
              </motion.div>

              {/* Bio Copy */}
              <motion.p
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.16 }}
                className="text-sm sm:text-base text-[#b4b8bb] max-w-xl leading-relaxed"
              >
                I build things for the web — turning ambitious ideas and
                business challenges into high-speed web applications, scalable
                SaaS platforms, and free browser tools for builders.
              </motion.p>

              {/* Inline Contact Metadata (Crimson labels, Muted gray values) */}
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.22 }}
                className="flex flex-wrap items-center justify-start lg:justify-end gap-x-6 gap-y-2 text-xs sm:text-sm pt-1"
              >
                <div>
                  <span className="font-display uppercase tracking-wider text-[#e40a2d] font-semibold mr-1.5">
                    Phone:
                  </span>
                  <a
                    href={`tel:${siteConfig.phoneRaw}`}
                    className="text-[#b4b8bb] hover:text-white transition-colors"
                  >
                    {siteConfig.phone}
                  </a>
                </div>
                <div>
                  <span className="font-display uppercase tracking-wider text-[#e40a2d] font-semibold mr-1.5">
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
                  <span className="font-display uppercase tracking-wider text-[#e40a2d] font-semibold mr-1.5">
                    Address:
                  </span>
                  <span className="text-[#b4b8bb]">{siteConfig.location}</span>
                </div>
              </motion.div>

              {/* CTAs */}
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.28 }}
                className="flex flex-wrap items-center justify-start lg:justify-end gap-4 pt-2"
              >
                <SplitPillButton label="Hire Me" href="/contact" size="md" />
                <SplitPillButton
                  label="Free Tools (10)"
                  href="/tools"
                  size="md"
                  variant="outline"
                />
              </motion.div>
            </div>

            {/* Right Column: Dramatic Dark Editorial Portrait */}
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.75, delay: 0.14 }}
              className="lg:col-span-5"
            >
              <div className="relative mx-auto max-w-md lg:max-w-none">
                {/* Crimson Backlight Ring */}
                <div className="absolute -inset-3 rounded-[28px] bg-gradient-to-tr from-[#e40a2d]/30 via-transparent to-[#e40a2d]/20 blur-2xl pointer-events-none" />

                <div className="relative rounded-[24px] overflow-hidden border border-white/12 bg-[#141414] shadow-[0_30px_80px_rgba(0,0,0,0.85)]">
                  <div className="relative aspect-[4/5] w-full">
                    <Image
                      src="/864787833_1105406539007013_2404819868445245237_n.jpg"
                      alt="Johnry Fibra — Full-Stack Developer"
                      fill
                      priority
                      className="object-cover object-top"
                      sizes="(max-width: 1024px) 100vw, 480px"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0d0d0d] via-[#0d0d0d]/15 to-transparent" />
                  </div>

                  {/* Floating Status Overlay */}
                  <div className="absolute bottom-5 left-5 right-5 flex items-center justify-between gap-3 p-4 rounded-2xl bg-[#0d0d0d]/85 backdrop-blur-md border border-white/10">
                    <div>
                      <div className="font-display text-sm font-bold uppercase tracking-wider text-white">
                        {siteConfig.author}
                      </div>
                      <div className="text-xs text-[#e40a2d] font-semibold">
                        Cebu, Philippines • Global Remote
                      </div>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-[#e40a2d]/15 border border-[#e40a2d]/40 text-[11px] font-display uppercase tracking-wider text-[#e40a2d] shrink-0">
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
      <div className="bg-[#e40a2d] py-4 sm:py-5 overflow-hidden border-y border-white/10 select-none">
        <div className="animate-mystory-marquee items-center">
          {[...marqueeItems, ...marqueeItems].map((item, idx) => (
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

      {/* =================================================================== */}
      {/* 3. ABOUT SECTION ("WHO AM I ?")                                     */}
      {/* =================================================================== */}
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
                    sizes="(max-width: 768px) 50vw, 260px"
                  />
                </div>
                <div className="space-y-4 flex flex-col justify-between">
                  <div className="relative aspect-square rounded-[20px] overflow-hidden border border-white/10 bg-[#141414] group">
                    <Image
                      src="/43538253_2209919549292572_6957302018234908672_n.jpg"
                      alt="Johnry Fibra coding at developer workstation"
                      fill
                      className="object-cover object-center group-hover:scale-105 transition-transform duration-500"
                      sizes="(max-width: 768px) 50vw, 240px"
                    />
                  </div>
                  <div className="p-5 rounded-[20px] bg-[#141414] border border-white/10 border-l-[3px] border-l-[#e40a2d]">
                    <div className="font-display text-3xl sm:text-4xl font-bold text-white">
                      <CountUp target={30} suffix="+" />
                    </div>
                    <div className="font-display text-xs uppercase tracking-[0.14em] text-[#e40a2d] mt-1">
                      Projects Completed
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="p-5 rounded-[20px] bg-[#141414] border border-white/10">
                  <div className="font-display text-3xl sm:text-4xl font-bold text-[#e40a2d]">
                    <CountUp target={5} suffix="+" />
                  </div>
                  <div className="font-display text-xs uppercase tracking-[0.14em] text-white mt-1">
                    Years Experience
                  </div>
                </div>
                <div className="p-5 rounded-[20px] bg-[#141414] border border-white/10">
                  <div className="font-display text-3xl sm:text-4xl font-bold text-white">
                    <CountUp target={10} />
                  </div>
                  <div className="font-display text-xs uppercase tracking-[0.14em] text-[#e40a2d] mt-1">
                    Free Web Tools
                  </div>
                </div>
              </div>
            </Reveal>

            {/* Right: Narrative + Personal Info Key-Value Grid */}
            <Reveal direction="left" className="lg:col-span-7 space-y-6">
              <SectionTitle
                eyebrow="ABOUT ME"
                title="WHO AM I ?"
                description="Based in Cebu, Philippines, I partner with founders, startups, and enterprises to craft fast, resilient, and SEO-driven web applications from concept to production."
              />

              <p className="text-sm sm:text-base text-[#878c8f] leading-relaxed">
                Over the past 5+ years, I&apos;ve engineered multi-carrier
                shipping platforms, nationwide Philippine real estate portals,
                international summit experiences in Bangkok, financial SaaS
                apps, and a suite of 10 free developer tools.
              </p>

              {/* Personal Info Grid with Crimson Square Bullets */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3.5 pt-2 pb-3 border-y border-white/10">
                {[
                  { label: "Name", value: siteConfig.author },
                  { label: "Location", value: siteConfig.location },
                  { label: "Email", value: siteConfig.email },
                  { label: "Phone", value: siteConfig.phone },
                  { label: "Experience", value: "5+ Years Full-Stack" },
                  { label: "Freelance", value: "Available for Hire" },
                  { label: "Languages", value: "English, Filipino, Cebuano" },
                  { label: "Core Stack", value: "Next.js, React, PostgreSQL" },
                ].map((info) => (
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

      {/* =================================================================== */}
      {/* 4. SERVICES SECTION ("THE EASE-SERVICE PROCESS")                    */}
      {/* =================================================================== */}
      <section className="relative py-20 sm:py-28 bg-[#0d0d0d] border-b border-white/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-16">
            <SectionTitle
              eyebrow="OUR SERVICES"
              title="THE EASE-SERVICE PROCESS"
            />
            <SplitPillButton label="View All Services" href="/services" />
          </Reveal>

          <StaggerGroup className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-6">
            {coreServices.map((srv) => {
              const Icon = srv.icon;
              return (
                <StaggerItem key={srv.title}>
                  <div className="mystory-card relative pt-14 pb-8 px-7 h-full flex flex-col justify-between group">
                    {/* Overlapping Top Circular Icon Badge */}
                    <div className="absolute -top-8 left-7 w-16 h-16 rounded-full bg-[#191919] border-2 border-[#e40a2d] text-[#e40a2d] group-hover:bg-[#e40a2d] group-hover:text-white flex items-center justify-center shadow-[0_10px_25px_rgba(228,10,45,0.28)] transition-all duration-300">
                      <Icon className="w-7 h-7" />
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
        </div>
      </section>

      {/* =================================================================== */}
      {/* 5. FEATURED PORTFOLIO CAROUSEL                                      */}
      {/* =================================================================== */}
      <section className="relative py-20 sm:py-28 bg-[#0d0d0d] border-b border-white/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <SectionTitle eyebrow="PORTFOLIO" title="FEATURED PORTFOLIO" />
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setProjectOffset((p) => Math.max(0, p - 1))}
                disabled={projectOffset === 0}
                aria-label="Previous projects"
                className="w-11 h-11 rounded-full bg-[#191919] border border-white/12 hover:bg-[#e40a2d] hover:border-[#e40a2d] text-white flex items-center justify-center transition-all disabled:opacity-35 cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setProjectOffset((p) => Math.min(maxOffset, p + 1))
                }
                disabled={projectOffset >= maxOffset}
                aria-label="Next projects"
                className="w-11 h-11 rounded-full bg-[#191919] border border-white/12 hover:bg-[#e40a2d] hover:border-[#e40a2d] text-white flex items-center justify-center transition-all disabled:opacity-35 cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
              <div className="hidden sm:block ml-2">
                <SplitPillButton
                  label="View All Project"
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
                layout
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45 }}
                className="mystory-card overflow-hidden flex flex-col justify-between group"
              >
                <div>
                  {/* Project Thumbnail */}
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#191919] border-b border-white/8">
                    <Image
                      src={
                        project.image || `/images/projects/${project.slug}.jpg`
                      }
                      alt={project.title}
                      fill
                      quality={90}
                      className="object-cover object-top group-hover:scale-105 transition-transform duration-500"
                      sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 480px"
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
                      <div className="font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-[#e40a2d]">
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
                            {project.badge || "Live Production"}
                          </span>
                        </div>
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
        </div>
      </section>

      {/* =================================================================== */}
      {/* 6. FREE WEB TOOLS SPOTLIGHT                                         */}
      {/* =================================================================== */}
      <section className="relative py-20 sm:py-24 bg-[#111111] border-b border-white/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <SectionTitle
              eyebrow="FREE UTILITIES"
              title="DEVELOPER TOOLS DIRECTORY"
              description="Fast, privacy-first web utilities built for creators and engineers — zero paywalls, zero sign-up."
            />
            <SplitPillButton label="Explore All 10 Tools" href="/tools" />
          </Reveal>

          <StaggerGroup className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {featuredTools.map((tool) => (
              <StaggerItem key={tool.id}>
                <Link
                  href={`/tools/${tool.slug}`}
                  className="mystory-card p-6 h-full flex flex-col justify-between group"
                >
                  <div>
                    <div className="flex items-center justify-between mb-5">
                      <div className="w-12 h-12 rounded-full bg-[#191919] border border-white/10 group-hover:bg-[#e40a2d] group-hover:border-[#e40a2d] text-[#e40a2d] group-hover:text-white flex items-center justify-center transition-all">
                        {tool.iconName === "QrCode" && (
                          <QrCode className="w-5 h-5" />
                        )}
                        {tool.iconName === "Link2" && (
                          <Link2 className="w-5 h-5" />
                        )}
                        {tool.iconName === "FileJson" && (
                          <FileJson className="w-5 h-5" />
                        )}
                        {tool.iconName === "Minimize2" && (
                          <Minimize2 className="w-5 h-5" />
                        )}
                      </div>
                      {tool.badge && (
                        <span className="font-display text-[10px] uppercase tracking-widest px-2.5 py-1 rounded-full bg-[#e40a2d]/15 text-[#e40a2d] border border-[#e40a2d]/30">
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
                    <span>Launch Tool</span>
                    <ArrowUpRight className="w-4 h-4 text-[#e40a2d]" />
                  </div>
                </Link>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </div>
      </section>

      {/* =================================================================== */}
      {/* 7. RESUME SECTION ("OUR RESUME")                                    */}
      {/* =================================================================== */}
      <section className="relative py-20 sm:py-28 bg-[#0d0d0d] border-b border-white/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="mb-14">
            <SectionTitle eyebrow="RESUME" title="OUR RESUME" align="center" />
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
                      <span className="font-display text-xs uppercase tracking-wider text-[#e40a2d] bg-[#e40a2d]/10 px-2.5 py-0.5 rounded-full">
                        {exp.period}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-[#b4b8bb] mb-2">
                      {exp.organization} — {exp.location}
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
                {capabilityMilestones.map((item, idx) => (
                  <div
                    key={item.title}
                    className={`relative pl-4 ${
                      idx !== capabilityMilestones.length - 1
                        ? "pb-7 border-b border-white/8"
                        : ""
                    }`}
                  >
                    <span className="absolute -left-[30px] sm:-left-[38px] top-1 w-3 h-7 rounded-r-full bg-[#e40a2d]" />
                    <h4 className="font-display text-xl font-bold uppercase text-white mb-1">
                      {item.title}
                    </h4>
                    <div className="text-xs font-semibold text-[#e40a2d] mb-2">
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

      {/* =================================================================== */}
      {/* 8. SKILLS SECTION ("OUR SKILLS")                                    */}
      {/* =================================================================== */}
      <section className="relative py-20 sm:py-28 bg-[#0d0d0d] border-b border-white/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="mb-14">
            <SectionTitle eyebrow="SKILLS" title="OUR SKILLS" align="center" />
          </Reveal>

          <Reveal>
            <div className="rounded-[20px] bg-[#141414] border border-white/10 p-6 sm:p-10 lg:p-12">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-7">
                {skillBars.map((skill, idx) => (
                  <AnimatedSkillBar
                    key={skill.name}
                    name={skill.name}
                    percent={skill.percent}
                    delay={idx * 0.05}
                  />
                ))}
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* =================================================================== */}
      {/* 9. FULL-WIDTH CRIMSON CLIENT / PLATFORM BAND                        */}
      {/* =================================================================== */}
      <section className="bg-[#e40a2d] py-10 sm:py-12 border-y border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {clientPlatforms.map((brand) => (
              <div
                key={brand}
                className="py-4 px-3 rounded-xl border border-white/25 bg-white/10 text-center font-display text-sm sm:text-base font-bold uppercase tracking-[0.12em] text-white hover:bg-white hover:text-[#0d0d0d] transition-colors"
              >
                {brand}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* 10. FAQ SECTION ("HAVE ANY QUESTIONS?")                             */}
      {/* =================================================================== */}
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
            {faqItems.map((item, idx) => {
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

                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.28 }}
                          className="overflow-hidden"
                        >
                          <div className="px-6 pb-5 pt-1 text-sm text-[#878c8f] leading-relaxed border-t border-white/8">
                            {item.a}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* 11. BLOG / INSIGHTS ("CHECK OUT MY ARTICLES")                       */}
      {/* =================================================================== */}
      <section className="relative py-20 sm:py-28 bg-[#0d0d0d] border-b border-white/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="mb-14">
            <SectionTitle
              eyebrow="BLOG & INSIGHTS"
              title="CHECK OUT MY ARTICLES"
              align="center"
            />
          </Reveal>

          <StaggerGroup className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {initialNewsPosts.map((post, postIdx) => {
              const coverPhotos = [
                "/43538253_2209919549292572_6957302018234908672_n.jpg",
                "/864869683_1105405352340465_1137373300181445207_n.jpg",
                "/805027235_4741147142836454_7817189755673232914_n.jpg",
              ];
              const thumb = post.coverImage || coverPhotos[postIdx % coverPhotos.length];
              return (
              <StaggerItem key={post.id}>
                <article className="mystory-card overflow-hidden h-full flex flex-col justify-between group">
                  <div>
                    <Link
                      href={`/news/${post.slug}`}
                      className="block relative aspect-[16/10] w-full overflow-hidden bg-[#191919] border-b border-white/8"
                    >
                      <Image
                        src={thumb}
                        alt={post.title}
                        fill
                        className="object-cover object-top group-hover:scale-105 transition-transform duration-500"
                        sizes="(max-width: 768px) 100vw, 33vw"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0d0d0d]/80 via-transparent to-transparent" />
                      <span className="absolute top-3 left-3 font-display text-[11px] uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#e40a2d] text-white">
                        {post.category}
                      </span>
                    </Link>

                    <div className="p-6 sm:p-7">
                    <div className="flex flex-wrap items-center gap-3 text-xs text-[#878c8f] mb-3 pb-3 border-b border-white/8">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-[#e40a2d]" />
                        {post.publishedAt}
                      </span>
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
                      <span>Read Article</span>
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

      {/* =================================================================== */}
      {/* 12. CONTACT SECTION ("GET IN TOUCH NOW")                            */}
      {/* =================================================================== */}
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
              <a
                href={`tel:${siteConfig.phoneRaw}`}
                className="mystory-bracket-left p-6 flex items-center gap-5 group block"
              >
                <span className="w-14 h-14 rounded-full bg-[#191919] border border-white/10 group-hover:bg-[#e40a2d] text-[#e40a2d] group-hover:text-white flex items-center justify-center shrink-0 transition-all">
                  <Phone className="w-5 h-5" />
                </span>
                <div>
                  <div className="font-display text-xs uppercase tracking-[0.18em] text-[#e40a2d] mb-1">
                    HAVE QUESTION ?
                  </div>
                  <div className="font-display text-xl font-bold text-white">
                    {siteConfig.phone}
                  </div>
                </div>
              </a>

              <a
                href={`mailto:${siteConfig.email}`}
                className="mystory-bracket-left p-6 flex items-center gap-5 group block"
              >
                <span className="w-14 h-14 rounded-full bg-[#191919] border border-white/10 group-hover:bg-[#e40a2d] text-[#e40a2d] group-hover:text-white flex items-center justify-center shrink-0 transition-all">
                  <Mail className="w-5 h-5" />
                </span>
                <div>
                  <div className="font-display text-xs uppercase tracking-[0.18em] text-[#e40a2d] mb-1">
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
                  <div className="font-display text-xs uppercase tracking-[0.18em] text-[#e40a2d] mb-1">
                    OUR LOCATION
                  </div>
                  <div className="font-display text-xl font-bold text-white">
                    {siteConfig.location}
                  </div>
                </div>
              </div>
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
                      and I&apos;ll reply shortly.
                    </p>
                    <SplitPillButton
                      label="Send Another"
                      onClick={() => setSubmitted(false)}
                    />
                  </div>
                ) : (
                  <form onSubmit={handleContactSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <input
                        type="text"
                        required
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
                        placeholder="Phone Number"
                        value={form.phone}
                        onChange={(e) =>
                          setForm({ ...form, phone: e.target.value })
                        }
                        className="mystory-input px-4 py-3.5 text-sm"
                      />
                      <select
                        value={form.projectType}
                        onChange={(e) =>
                          setForm({ ...form, projectType: e.target.value })
                        }
                        className="mystory-input px-4 py-3.5 text-sm"
                      >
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
                      placeholder="Write your message or project requirements... *"
                      value={form.message}
                      onChange={(e) =>
                        setForm({ ...form, message: e.target.value })
                      }
                      className="mystory-input px-4 py-3.5 text-sm resize-none"
                    />

                    {errorMsg && (
                      <div className="p-3.5 rounded-xl bg-[#e40a2d]/15 border border-[#e40a2d]/40 text-xs text-white flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 text-[#e40a2d] shrink-0" />
                        <span>{errorMsg}</span>
                      </div>
                    )}

                    <div className="pt-2">
                      <SplitPillButton
                        type="submit"
                        disabled={sending}
                        label={sending ? "Sending..." : "Send Message"}
                        size="lg"
                      />
                      {sending && (
                        <Loader2 className="inline-block ml-3 w-4 h-4 text-[#e40a2d] animate-spin" />
                      )}
                    </div>
                  </form>
                )}
              </div>
            </Reveal>
          </div>
        </div>
      </section>
    </div>
  );
}
