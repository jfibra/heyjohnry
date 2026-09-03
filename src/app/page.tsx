"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { initialProjects } from "@/data/projects";
import { toolsList } from "@/data/tools";
import {
  ArrowRight,
  ArrowUpRight,
  Sparkles,
  Wrench,
  Globe,
  Lock,
  QrCode,
  Link2,
  FileJson,
  Minimize2,
  Zap,
} from "lucide-react";

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<"preview" | "code">("preview");

  const featuredProjects = initialProjects.slice(0, 3);
  const featuredTools = toolsList.slice(0, 4);

  return (
    <div className="relative bg-[#080c14] overflow-hidden min-h-screen">
      {/* Dynamic Ambient Background System */}
      <div className="ambient-glow-mesh" />
      <div className="ambient-orb-blue" />
      <div className="ambient-orb-purple" />
      <div className="absolute inset-0 bg-grid-dark opacity-40 pointer-events-none" />

      {/* =================================================================== */}
      {/* 1. HERO SECTION */}
      {/* =================================================================== */}
      <section className="relative pt-12 pb-20 sm:pt-20 sm:pb-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Hero Narrative */}
            <div className="lg:col-span-7 space-y-6">
              {/* Eyebrow */}
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-950/70 border border-blue-800/80 text-blue-400 text-xs font-semibold shadow-sm backdrop-blur-md">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>HEY, I&apos;M JOHNRY 👋</span>
              </div>

              {/* Main Headline */}
              <h1 className="text-4xl sm:text-6xl font-black tracking-tight text-white leading-[1.08]">
                I BUILD THINGS <br />
                <span className="text-gradient-neon">FOR THE WEB.</span>
              </h1>

              {/* Supporting Copy */}
              <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
                Full-stack developer turning ideas, business problems, and ambitious concepts into fast, useful digital experiences — from high-scale web platforms to free tools for creators.
              </p>

              {/* Three Strategic CTAs */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  href="/contact"
                  className="px-6 py-3.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs sm:text-sm font-bold shadow-lg shadow-blue-600/30 hover:shadow-[0_0_25px_rgba(59,130,246,0.5)] transition-all flex items-center gap-2 cursor-pointer"
                >
                  <span>Start a Project</span>
                  <ArrowUpRight className="w-4 h-4" />
                </Link>

                <Link
                  href="/projects"
                  className="px-6 py-3.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold border border-slate-700 hover:border-slate-600 transition-all flex items-center gap-2 cursor-pointer"
                >
                  <span>Explore My Work</span>
                  <ArrowRight className="w-4 h-4 text-slate-400" />
                </Link>

                <Link
                  href="/tools"
                  className="px-4 py-3.5 rounded-xl text-xs sm:text-sm font-semibold text-blue-400 hover:text-blue-300 flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Wrench className="w-3.5 h-3.5 text-blue-400" />
                  <span>Try Free Tools (10)</span>
                </Link>
              </div>

              {/* Verified Trust Strip */}
              <div className="pt-6 border-t border-slate-800/80 grid grid-cols-3 gap-4 max-w-lg">
                <div>
                  <div className="text-2xl font-black text-white font-mono">7+</div>
                  <div className="text-[11px] text-slate-400">Years Experience</div>
                </div>
                <div>
                  <div className="text-2xl font-black text-blue-400 font-mono">8+</div>
                  <div className="text-[11px] text-slate-400">Live Client Systems</div>
                </div>
                <div>
                  <div className="text-2xl font-black text-emerald-400 font-mono">10</div>
                  <div className="text-[11px] text-slate-400">Free Web Tools</div>
                </div>
              </div>
            </div>

            {/* Right Hero: Interactive Digital Workshop Visual */}
            <div className="lg:col-span-5">
              <div className="workshop-card p-4 sm:p-5 border border-slate-700/80 shadow-2xl relative overflow-hidden group">
                {/* Visual Top Bar Tabs */}
                <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-800">
                  <div className="flex items-center gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                    <div className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                    <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                    <span className="text-[10px] text-slate-400 font-mono ml-2">
                      heyjohnry://workshop
                    </span>
                  </div>

                  <div className="flex items-center gap-1 bg-slate-950 p-0.5 rounded-lg border border-slate-800 text-[10px]">
                    <button
                      type="button"
                      onClick={() => setActiveTab("preview")}
                      className={`px-2 py-0.5 rounded cursor-pointer ${
                        activeTab === "preview"
                          ? "bg-blue-600 text-white font-bold"
                          : "text-slate-400"
                      }`}
                    >
                      Workshop
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab("code")}
                      className={`px-2 py-0.5 rounded cursor-pointer ${
                        activeTab === "code"
                          ? "bg-blue-600 text-white font-bold"
                          : "text-slate-400"
                      }`}
                    >
                      Architecture
                    </button>
                  </div>
                </div>

                {/* Tab 1: Workshop Illustration Visual */}
                {activeTab === "preview" && (
                  <div className="space-y-3">
                    <div className="relative aspect-[16/10] w-full rounded-xl overflow-hidden border border-slate-800 bg-slate-950">
                      <Image
                        src="/images/digital-workshop-hero.jpg"
                        alt="HeyJohnry Digital Workshop"
                        fill
                        className="object-cover"
                        sizes="(max-width: 768px) 100vw, 500px"
                        priority
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent" />
                      <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs text-white">
                        <span className="px-2 py-0.5 rounded bg-black/60 backdrop-blur-md font-mono text-[10px] border border-white/10">
                          Digital Studio Active
                        </span>
                        <span className="text-[10px] text-emerald-400 font-mono">
                          99.9% Uptime
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                        <div className="text-[10px] text-slate-500 font-mono">Core Stack</div>
                        <div className="font-bold text-slate-200">Next.js 16 + React 19</div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                        <div className="text-[10px] text-slate-500 font-mono">Storage &amp; DB</div>
                        <div className="font-bold text-blue-400">PostgreSQL + AWS S3</div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Tab 2: Architecture Code Visual */}
                {activeTab === "code" && (
                  <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px] font-mono text-slate-300 leading-relaxed overflow-x-auto space-y-1">
                    <div className="text-slate-500">{"// HeyJohnry Engineering Blueprint"}</div>
                    <div>
                      <span className="text-purple-400">const</span> studio = &#123;
                    </div>
                    <div className="pl-4">
                      builder: <span className="text-emerald-300">&quot;Johnry Fibra&quot;</span>,
                    </div>
                    <div className="pl-4">
                      base: <span className="text-emerald-300">&quot;Cebu, Philippines&quot;</span>,
                    </div>
                    <div className="pl-4">
                      capabilities: [
                      <span className="text-amber-300">&quot;Web Apps&quot;</span>,{" "}
                      <span className="text-amber-300">&quot;SaaS&quot;</span>,{" "}
                      <span className="text-amber-300">&quot;Tools&quot;</span>],
                    </div>
                    <div className="pl-4">
                      architecture: <span className="text-blue-400">&#123;</span>
                    </div>
                    <div className="pl-8">
                      frontend: <span className="text-emerald-300">&quot;Next.js 16 Turbopack&quot;</span>,
                    </div>
                    <div className="pl-8">
                      backend: <span className="text-emerald-300">&quot;Supabase PostgreSQL&quot;</span>,
                    </div>
                    <div className="pl-8">
                      speed: <span className="text-purple-400">&quot;Sub-second Edge&quot;</span>
                    </div>
                    <div className="pl-4">&#125;,</div>
                    <div>&#125;;</div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* 2. FREE WEB TOOLS SPOTLIGHT */}
      {/* =================================================================== */}
      <section className="relative py-16 border-t border-slate-800/80 bg-slate-950/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-400 uppercase tracking-wider mb-2 font-mono">
                <Wrench className="w-3.5 h-3.5" />
                <span>HeyJohnry Tools Directory</span>
              </div>
              <h2 className="text-3xl font-extrabold text-white">
                Free little tools for getting things done on the web.
              </h2>
            </div>
            <Link
              href="/tools"
              className="text-xs font-bold text-blue-400 hover:text-blue-300 flex items-center gap-1 shrink-0"
            >
              <span>Explore all 10 free tools</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {featuredTools.map((tool) => (
              <Link
                key={tool.id}
                href={`/tools/${tool.slug}`}
                className="workshop-card p-5 flex flex-col justify-between group hover:border-blue-500/50"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-9 h-9 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-blue-400 group-hover:scale-105 transition-transform">
                      {tool.iconName === "QrCode" && <QrCode className="w-4 h-4 text-blue-400" />}
                      {tool.iconName === "Link2" && <Link2 className="w-4 h-4 text-indigo-400" />}
                      {tool.iconName === "FileJson" && <FileJson className="w-4 h-4 text-amber-400" />}
                      {tool.iconName === "Minimize2" && <Minimize2 className="w-4 h-4 text-emerald-400" />}
                    </div>
                    {tool.badge && (
                      <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-blue-950 text-blue-300 border border-blue-800">
                        {tool.badge}
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm font-bold text-white mb-1 group-hover:text-blue-400 transition-colors">
                    {tool.name}
                  </h3>
                  <p className="text-xs text-slate-400 line-clamp-2">
                    {tool.description}
                  </p>
                </div>
                <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-blue-400 font-semibold">
                  <span>Open Tool</span>
                  <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* 3. FEATURED CLIENT PROJECTS (EDITORIAL SHOWCASE) */}
      {/* =================================================================== */}
      <section className="relative py-20 border-t border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-purple-400 uppercase tracking-wider mb-2 font-mono">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Featured Work</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
                Real platforms engineered for real clients.
              </h2>
            </div>
            <Link
              href="/projects"
              className="text-xs font-bold text-blue-400 hover:text-blue-300 flex items-center gap-1 shrink-0"
            >
              <span>View all 8 case studies</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {featuredProjects.map((project) => {
              const domainName = project.liveUrl
                ? project.liveUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")
                : `${project.slug}.com`;

              return (
                <div
                  key={project.id}
                  className="workshop-card overflow-hidden flex flex-col justify-between group hover:border-blue-500/50"
                >
                  <div>
                    {/* Browser Mockup */}
                    <div className="browser-frame-dark m-3 mb-4">
                      <div className="browser-header-dark">
                        <div className="browser-dot bg-rose-500" />
                        <div className="browser-dot bg-amber-500" />
                        <div className="browser-dot bg-emerald-500" />
                        <div className="browser-address-dark">
                          <Lock className="w-2.5 h-2.5 text-slate-500 mr-1 shrink-0" />
                          <span>{domainName}</span>
                        </div>
                      </div>
                      <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-950">
                        <Image
                          src={project.image || `/images/projects/${project.slug}.jpg`}
                          alt={project.title}
                          fill
                          className="object-cover object-top group-hover:scale-105 transition-transform duration-500"
                          sizes="(max-width: 768px) 100vw, 33vw"
                        />
                      </div>
                    </div>

                    <div className="px-5 pb-3">
                      <div className="text-[10px] font-bold text-blue-400 uppercase tracking-wider mb-1 font-mono">
                        {project.category}
                      </div>
                      <h3 className="text-lg font-bold text-white mb-2 group-hover:text-blue-400 transition-colors">
                        <Link href={`/projects/${project.slug}`}>{project.title}</Link>
                      </h3>
                      <p className="text-xs text-slate-300 line-clamp-2 mb-4 leading-relaxed">
                        {project.description}
                      </p>
                    </div>
                  </div>

                  <div className="px-5 py-3 border-t border-slate-800/80 flex items-center justify-between text-xs">
                    <Link
                      href={`/projects/${project.slug}`}
                      className="font-bold text-blue-400 hover:text-blue-300 flex items-center gap-1"
                    >
                      <span>Read Case Study</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                    {project.liveUrl && (
                      <a
                        href={project.liveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-slate-400 hover:text-white flex items-center gap-1 font-medium"
                      >
                        <Globe className="w-3.5 h-3.5" />
                        <span>Live Site</span>
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* 4. SERVICES BREAKDOWN */}
      {/* =================================================================== */}
      <section className="relative py-20 border-t border-slate-800/80 bg-slate-950/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mb-12">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400 uppercase tracking-wider mb-2 font-mono">
              <Zap className="w-3.5 h-3.5" />
              <span>Engineering Services</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white mb-3">
              What I design, build &amp; scale.
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Outcome-focused engineering from architecture to production launch.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                title: "Web Applications",
                desc: "Full-stack portals, client dashboards, and interactive platforms engineered with Next.js and Supabase.",
                tag: "High Scale",
              },
              {
                title: "SaaS & Subscription",
                desc: "End-to-end software products with user auth, stripe billing, database security, and API endpoints.",
                tag: "Product Ready",
              },
              {
                title: "Business Systems",
                desc: "Internal workflow calculators, CRM integrations, quote generators, and automated enterprise tools.",
                tag: "Automation",
              },
              {
                title: "Custom Tools & APIs",
                desc: "Specialized utilities, image processors, QR systems, and data pipelines built for high throughput.",
                tag: "Custom Engine",
              },
            ].map((srv, idx) => (
              <div key={idx} className="workshop-card p-6 space-y-3">
                <div className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-blue-400 inline-block font-mono">
                  {srv.tag}
                </div>
                <h3 className="text-base font-bold text-white">{srv.title}</h3>
                <p className="text-xs text-slate-400 leading-relaxed">{srv.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* 5. START A PROJECT CTA BANNER */}
      {/* =================================================================== */}
      <section className="relative py-20 border-t border-slate-800/80">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-950/70 border border-blue-800/80 text-blue-400 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Let&apos;s Build Something Real</span>
          </div>

          <h2 className="text-4xl sm:text-5xl font-black text-white leading-tight">
            Got an ambitious idea or project in mind? <br />
            <span className="text-gradient-neon">Let&apos;s build it.</span>
          </h2>

          <p className="text-base text-slate-300 max-w-xl mx-auto leading-relaxed">
            Tell me about your product, requirements, or vision. I&apos;ll help architect and deliver a high-quality solution.
          </p>

          <div className="pt-2">
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 px-8 py-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-sm font-bold shadow-xl shadow-blue-600/30 hover:shadow-[0_0_30px_rgba(59,130,246,0.6)] transition-all cursor-pointer"
            >
              <span>Start a Project Inquiry</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
