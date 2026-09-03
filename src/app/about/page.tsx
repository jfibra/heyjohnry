import React from "react";
import Link from "next/link";
import Image from "next/image";
import { siteConfig } from "@/data/siteConfig";
import { skillGroups } from "@/data/skills";
import { experiences } from "@/data/experience";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { GithubIcon, LinkedinIcon } from "@/components/ui/Icons";
import {
  MapPin,
  Mail,
  Phone,
  ArrowRight,
  Code2,
  CheckCircle2,
  Terminal,
  Layers,
  Database,
  Compass,
} from "lucide-react";

export const metadata = {
  title: "About Me",
  description:
    "Learn more about Johnry Fibra, full-stack software engineer based in Cebu, Philippines.",
};

export default function AboutPage() {
  const corePrinciples = [
    {
      icon: Terminal,
      title: "Clean Architecture & Scalability",
      description:
        "Structuring modular, maintainable codebases with Next.js, TypeScript, and clean database schemas that scale effortlessly.",
    },
    {
      icon: Layers,
      title: "Pixel-Perfect UI/UX",
      description:
        "Obsessed with responsive precision, rapid load times, smooth micro-interactions, and accessible typography.",
    },
    {
      icon: Database,
      title: "Robust Data & Infrastructure",
      description:
        "Designing relational databases (PostgreSQL/Supabase), efficient caching layers, and resilient cloud storage pipelines (S3).",
    },
    {
      icon: Compass,
      title: "Business-Driven Engineering",
      description:
        "Focusing directly on user conversion, client revenue growth, and building features that solve real commercial problems.",
    },
  ];

  return (
    <div className="py-12 sm:py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Top Header */}
        <div className="max-w-3xl mb-16">
          <Badge variant="blue" size="sm" className="mb-3">
            About Johnry Fibra
          </Badge>
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 mb-4">
            Full-Stack Engineer &amp; <span className="text-blue-600">Digital Solutions Craftsman</span>
          </h1>
          <p className="text-lg text-slate-600 leading-relaxed">
            Based in <strong className="text-slate-900 font-semibold">{siteConfig.location}</strong>, I help founders, businesses, and enterprises design and build high-performance web products that deliver lasting commercial value.
          </p>
        </div>

        {/* Bio Section + Real Profile Photo */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start mb-20">
          {/* Photo & Quick Info Card */}
          <div className="lg:col-span-5">
            <div className="p-4 bg-slate-50 rounded-3xl border border-slate-200 shadow-sm space-y-6">
              <div className="relative aspect-square w-full rounded-2xl overflow-hidden bg-slate-200">
                <Image
                  src="/images/johnry-fibra.jpg"
                  alt="Johnry Fibra"
                  fill
                  className="object-cover object-top"
                  sizes="(max-width: 768px) 100vw, 400px"
                />
              </div>

              <div className="p-2 space-y-4">
                <div className="border-b border-slate-200 pb-4">
                  <h3 className="text-xl font-bold text-slate-900">{siteConfig.author}</h3>
                  <p className="text-xs text-blue-600 font-semibold">Full-Stack Web Developer</p>
                </div>

                {/* Direct details */}
                <div className="space-y-3 text-xs text-slate-600">
                  <div className="flex items-center gap-2.5">
                    <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>{siteConfig.location}</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Mail className="w-4 h-4 text-blue-600 shrink-0" />
                    <a href={`mailto:${siteConfig.email}`} className="text-slate-900 hover:text-blue-600 font-medium">
                      {siteConfig.email}
                    </a>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Phone className="w-4 h-4 text-blue-600 shrink-0" />
                    <a href={`tel:${siteConfig.phoneRaw}`} className="text-slate-900 hover:text-blue-600 font-medium">
                      {siteConfig.phone} ({siteConfig.phoneRaw})
                    </a>
                  </div>
                </div>

                {/* Socials */}
                <div className="pt-2 flex items-center gap-2">
                  <a
                    href={siteConfig.links.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-2 px-3 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:text-blue-600 flex items-center justify-center gap-1.5 transition-all"
                  >
                    <LinkedinIcon className="w-3.5 h-3.5" /> LinkedIn
                  </a>
                  <a
                    href={siteConfig.links.github}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-2 px-3 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:text-slate-900 flex items-center justify-center gap-1.5 transition-all"
                  >
                    <GithubIcon className="w-3.5 h-3.5" /> GitHub
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* Detailed Biography Text */}
          <div className="lg:col-span-7 space-y-6 text-slate-700 leading-relaxed text-base sm:text-lg">
            <h2 className="text-2xl font-bold text-slate-900">
              Crafting scalable software with precision &amp; care.
            </h2>
            <p>
              I am a software engineer with years of hands-on experience taking ideas from initial architecture to full-scale production. Over the years, I have engineered diverse web applications — ranging from high-traffic property platforms like <strong className="text-slate-900 font-semibold">Homes.ph</strong> and logistics calculators like <strong className="text-slate-900 font-semibold">AlienShipper</strong>, to international conference platforms like <strong className="text-slate-900 font-semibold">ARES 2025</strong> and bookkeeping SaaS tools like <strong className="text-slate-900 font-semibold">MyTallyBee</strong>.
            </p>
            <p>
              My engineering philosophy revolves around simplicity, performance, and reliability. I prefer robust, well-structured codebases that provide delightful user experiences, fast page loads, and long-term maintainability.
            </p>

            {/* Workspace Banner */}
            <div className="relative aspect-video w-full rounded-2xl overflow-hidden border border-slate-200 shadow-sm mt-6">
              <Image
                src="/images/workspace-banner.jpg"
                alt="Johnry Fibra Workspace"
                fill
                className="object-cover"
                sizes="(max-width: 768px) 100vw, 700px"
              />
            </div>

            <div className="pt-4 flex flex-wrap items-center gap-4">
              <Link href="/projects">
                <Button variant="primary" size="md" icon={<ArrowRight className="w-4 h-4" />} iconPosition="right">
                  Browse My 8 Projects
                </Button>
              </Link>
              <Link href="/contact">
                <Button variant="outline" size="md">
                  Let&apos;s Talk
                </Button>
              </Link>
            </div>
          </div>
        </div>

        {/* Engineering Principles */}
        <div className="mb-20">
          <div className="max-w-2xl mb-10">
            <Badge variant="emerald" size="sm" className="mb-3">
              How I Build
            </Badge>
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 mb-2">
              Engineering Principles
            </h2>
            <p className="text-slate-600">
              The core standards that guide every codebase, architecture decision, and user interface.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {corePrinciples.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="p-6 rounded-2xl bg-slate-50 border border-slate-200/80 shadow-xs"
                >
                  <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 mb-2">
                    {item.title}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Technical Stack */}
        <div className="mb-20">
          <div className="max-w-2xl mb-10">
            <Badge variant="purple" size="sm" className="mb-3">
              Tools &amp; Frameworks
            </Badge>
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 mb-2">
              Technical Skillset
            </h2>
            <p className="text-slate-600">
              Technologies and platforms I use daily to build resilient digital systems.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {skillGroups.map((group) => (
              <div
                key={group.category}
                className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm"
              >
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
                    <Code2 className="w-4 h-4" />
                  </div>
                  <h3 className="font-bold text-slate-900 text-sm">
                    {group.category}
                  </h3>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {group.skills.map((skill) => (
                    <span
                      key={skill.name}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium"
                    >
                      {skill.name}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Experience Timeline */}
        <div>
          <div className="max-w-2xl mb-10">
            <Badge variant="blue" size="sm" className="mb-3">
              Career History
            </Badge>
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 mb-2">
              Experience &amp; Leadership
            </h2>
            <p className="text-slate-600">
              My professional journey building software for startups, scaleups, and real estate enterprises.
            </p>
          </div>

          <div className="space-y-6">
            {experiences.map((exp) => (
              <div
                key={exp.id}
                className="p-6 sm:p-8 rounded-2xl bg-white border border-slate-200 shadow-sm"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                  <div>
                    <h3 className="text-xl font-bold text-slate-900">
                      {exp.role}
                    </h3>
                    <div className="text-sm font-semibold text-blue-600">
                      {exp.organization} • {exp.location}
                    </div>
                  </div>
                  <span className="text-xs px-3 py-1 rounded-full bg-slate-100 text-slate-700 font-medium self-start sm:self-auto">
                    {exp.period}
                  </span>
                </div>

                <p className="text-sm text-slate-600 leading-relaxed mb-4">
                  {exp.description}
                </p>

                <div className="space-y-2 mb-4">
                  {exp.achievements.map((item, idx) => (
                    <div key={idx} className="flex items-start gap-2 text-xs text-slate-700">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap gap-1.5 pt-3 border-t border-slate-100">
                  {exp.skills.map((skill) => (
                    <span
                      key={skill}
                      className="text-[11px] px-2 py-0.5 rounded bg-slate-50 text-slate-600 border border-slate-200"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
