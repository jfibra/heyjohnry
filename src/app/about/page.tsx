import React from "react";
import Image from "next/image";
import Link from "next/link";
import { siteConfig } from "@/data/siteConfig";
import { skillGroups } from "@/data/skills";
import { experienceTimeline } from "@/data/experience";
import { GithubIcon, LinkedinIcon } from "@/components/ui/Icons";
import {
  Sparkles,
  MapPin,
  ArrowUpRight,
  Heart,
  Compass,
  Zap,
} from "lucide-react";

export const metadata = {
  title: "About Johnry Fibra",
  description:
    "I'm Johnry. I like turning ideas into things people can actually use. Full-stack developer, software architect, and web tools creator based in Cebu, Philippines.",
};

export default function AboutPage() {
  return (
    <div className="relative py-12 sm:py-20 bg-[#080c14] min-h-screen overflow-hidden">
      {/* Ambient Glows */}
      <div className="ambient-glow-mesh" />
      <div className="ambient-orb-blue" />
      <div className="ambient-orb-purple" />
      <div className="absolute inset-0 bg-grid-dark opacity-40 pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Hero Narrative Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center mb-20">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-950/70 border border-blue-800/80 text-blue-400 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Full-Stack Web Architect &amp; Builder</span>
            </div>

            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
              I&apos;m Johnry. I like turning ideas into{" "}
              <span className="text-gradient-neon">
                things people actually use.
              </span>
            </h1>

            <div className="text-base sm:text-lg text-slate-300 space-y-4 leading-relaxed">
              <p>
                Based in <strong className="text-white">Cebu, Philippines</strong>, I build high-performance web applications, specialized SaaS platforms, enterprise systems, and free browser utilities for creators.
              </p>
              <p className="text-sm text-slate-400">
                Over the past 7+ years, I&apos;ve engineered everything from intergalactic discount shipping calculators handling 50K+ shipments to nationwide Philippine property portals and international summit platforms in Bangkok.
              </p>
            </div>

            {/* Quick Badges */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-300 font-mono">
                <MapPin className="w-3.5 h-3.5 text-blue-400" />
                <span>Cebu, Philippines</span>
              </div>
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-950/60 border border-emerald-800 text-xs text-emerald-300 font-mono">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>Open for Client Projects</span>
              </div>
            </div>

            {/* Social Channels */}
            <div className="flex items-center gap-3 pt-4 border-t border-slate-800">
              <a
                href={siteConfig.links.github}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs font-semibold text-slate-300 hover:text-white hover:border-slate-700 flex items-center gap-2 transition-colors"
              >
                <GithubIcon className="w-4 h-4" />
                <span>GitHub Profile</span>
              </a>
              <a
                href={siteConfig.links.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs font-semibold text-slate-300 hover:text-blue-400 hover:border-slate-700 flex items-center gap-2 transition-colors"
              >
                <LinkedinIcon className="w-4 h-4" />
                <span>LinkedIn Profile</span>
              </a>
            </div>
          </div>

          {/* Profile Portrait & Studio Frame */}
          <div className="lg:col-span-5">
            <div className="workshop-card p-4 sm:p-5 border border-slate-700/80 shadow-2xl relative">
              <div className="relative aspect-[4/5] w-full rounded-2xl overflow-hidden border border-slate-800 bg-slate-950 shadow-inner">
                <Image
                  src="/images/johnry-fibra.jpg"
                  alt="Johnry Fibra"
                  fill
                  className="object-cover object-top"
                  sizes="(max-width: 768px) 100vw, 450px"
                  priority
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-transparent to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 text-white">
                  <div className="text-base font-extrabold">Johnry Fibra</div>
                  <div className="text-xs text-blue-400 font-mono">
                    Full-Stack Software Engineer
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Builder Philosophy Section */}
        <div className="mb-20">
          <div className="max-w-3xl mb-10">
            <div className="text-xs font-bold text-blue-400 uppercase tracking-wider mb-2 font-mono">
              Core Principles
            </div>
            <h2 className="text-3xl font-extrabold text-white">
              How I think about software &amp; product engineering.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="workshop-card p-6 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-blue-950 border border-blue-800 flex items-center justify-center text-blue-400">
                <Compass className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-white">Utility First</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Pretty interfaces mean nothing if the product doesn&apos;t solve real human or business problems efficiently. Every line of code should deliver measurable utility.
              </p>
            </div>

            <div className="workshop-card p-6 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-purple-950 border border-purple-800 flex items-center justify-center text-purple-400">
                <Zap className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-white">Obsessive Performance</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Speed is a core feature. Sub-second queries, minimal bundle sizes, edge rendering, and zero layout shift make digital products feel effortless.
              </p>
            </div>

            <div className="workshop-card p-6 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-950 border border-emerald-800 flex items-center justify-center text-emerald-400">
                <Heart className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-white">Craft &amp; Reliability</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Clean architecture, thorough validation, and strict typing. Code that is easy to maintain, scale, and hand off to teams long after deployment.
              </p>
            </div>
          </div>
        </div>

        {/* Technical Stack Section */}
        <div className="mb-20">
          <div className="max-w-3xl mb-10">
            <div className="text-xs font-bold text-cyan-400 uppercase tracking-wider mb-2 font-mono">
              Technical Arsenal
            </div>
            <h2 className="text-3xl font-extrabold text-white">
              Technologies &amp; Architecture Tools
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {skillGroups.map((group) => (
              <div key={group.category} className="workshop-card p-6 space-y-4">
                <div className="text-xs font-bold text-blue-400 uppercase tracking-wider font-mono">
                  {group.category}
                </div>
                <div className="space-y-3">
                  {group.skills.map((s) => (
                    <div key={s.name} className="space-y-1">
                      <div className="flex justify-between text-xs text-slate-200 font-medium">
                        <span>{s.name}</span>
                        <span className="text-slate-500 text-[10px] font-mono">{s.level}%</span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-blue-600 to-indigo-500 rounded-full"
                          style={{ width: `${s.level}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Experience Timeline */}
        <div className="mb-20">
          <div className="max-w-3xl mb-10">
            <div className="text-xs font-bold text-purple-400 uppercase tracking-wider mb-2 font-mono">
              Career Journey
            </div>
            <h2 className="text-3xl font-extrabold text-white">
              Professional Milestones
            </h2>
          </div>

          <div className="space-y-6">
            {experienceTimeline.map((item, idx) => (
              <div
                key={idx}
                className="workshop-card p-6 sm:p-8 flex flex-col sm:flex-row gap-6 items-start justify-between"
              >
                <div className="space-y-2 max-w-2xl">
                  <div className="flex items-center gap-2">
                    <span className="text-base font-bold text-white">
                      {item.role}
                    </span>
                    <span className="text-slate-500">•</span>
                    <span className="text-sm font-semibold text-blue-400">
                      {item.company}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {item.description}
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-2">
                    {item.technologies.map((t) => (
                      <span
                        key={t}
                        className="text-[10px] px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-slate-400 font-mono"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="text-xs font-mono text-slate-400 shrink-0 bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-800">
                  {item.period}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom CTA */}
        <div className="p-8 sm:p-12 rounded-2xl bg-gradient-to-r from-blue-950/80 via-slate-900 to-indigo-950/80 border border-blue-800/60 flex flex-col md:flex-row items-center justify-between gap-8 shadow-2xl">
          <div className="max-w-xl space-y-2">
            <h3 className="text-2xl font-extrabold text-white">
              Let&apos;s talk about what you&apos;re building.
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Whether you need full-stack technical leadership, a custom SaaS build, or want to consult on system architecture.
            </p>
          </div>
          <Link
            href="/contact"
            className="inline-flex items-center gap-2 px-8 py-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold shadow-lg shadow-blue-600/30 transition-all shrink-0 cursor-pointer"
          >
            <span>Start a Project</span>
            <ArrowUpRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
