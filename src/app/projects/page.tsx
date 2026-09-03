"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { initialProjects } from "@/data/projects";
import {
  Globe,
  Lock,
  ArrowRight,
  Sparkles,
  Search,
  ArrowUpRight,
} from "lucide-react";

export default function ProjectsPage() {
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const categories = [
    "All",
    "Web Application",
    "Real Estate Platform",
    "SaaS Platform",
    "Medical & Rental",
    "Corporate & BPO",
    "Brand & E-Commerce",
  ];

  const filteredProjects = initialProjects.filter((p) => {
    const matchesCat =
      selectedCategory === "All" || p.category === selectedCategory;
    const matchesSearch =
      p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCat && matchesSearch;
  });

  return (
    <div className="relative py-12 sm:py-20 bg-[#080c14] min-h-screen overflow-hidden">
      {/* Ambient Glows */}
      <div className="ambient-glow-mesh" />
      <div className="ambient-orb-blue" />
      <div className="ambient-orb-purple" />
      <div className="absolute inset-0 bg-grid-dark opacity-40 pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="max-w-3xl mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-950/70 border border-blue-800/80 text-blue-400 text-xs font-semibold mb-4 shadow-sm">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Proven Production Track Record</span>
          </div>

          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white mb-4 leading-tight">
            Client Platforms &amp; <span className="text-gradient-neon">Case Studies</span>
          </h1>

          <p className="text-lg text-slate-300 leading-relaxed">
            Real websites, custom web applications, SaaS tools, and business platforms built from scratch for real companies and high-growth organizations.
          </p>
        </div>

        {/* Filter & Search Bar */}
        <div className="workshop-panel p-4 rounded-2xl border border-slate-800 mb-12 flex flex-col md:flex-row items-center justify-between gap-4">
          {/* Category Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-2 md:pb-0 scrollbar-none">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  selectedCategory === cat
                    ? "bg-blue-600 text-white shadow-sm shadow-blue-500/30"
                    : "bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Search Input */}
          <div className="relative w-full md:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              type="text"
              placeholder="Search projects by tech or name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {/* Projects Editorial Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mb-20">
          {filteredProjects.map((project) => {
            const domainName = project.liveUrl
              ? project.liveUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")
              : `${project.slug}.com`;

            return (
              <div
                key={project.id}
                className="workshop-card overflow-hidden flex flex-col justify-between group hover:border-blue-500/60"
              >
                <div>
                  {/* Browser Mockup Header */}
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

                  {/* Project Info */}
                  <div className="px-5 pb-2">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-[10px] font-bold text-blue-400 uppercase tracking-wider font-mono">
                        {project.category}
                      </span>
                      {project.badge && (
                        <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-purple-950 text-purple-300 border border-purple-800 font-mono">
                          {project.badge}
                        </span>
                      )}
                    </div>

                    <h2 className="text-xl font-bold text-white mb-2 group-hover:text-blue-400 transition-colors">
                      <Link href={`/projects/${project.slug}`}>{project.title}</Link>
                    </h2>

                    <p className="text-xs text-slate-300 line-clamp-3 mb-4 leading-relaxed">
                      {project.description}
                    </p>

                    {/* Tags */}
                    <div className="flex flex-wrap gap-1.5 mb-4">
                      {project.tags.slice(0, 3).map((tag) => (
                        <span
                          key={tag}
                          className="text-[10px] px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-slate-400 font-mono"
                        >
                          {tag}
                        </span>
                      ))}
                      {project.tags.length > 3 && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-slate-900 text-slate-500 font-mono">
                          +{project.tags.length - 3}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Card Actions */}
                <div className="px-5 py-3 border-t border-slate-800/80 flex items-center justify-between text-xs">
                  <Link
                    href={`/projects/${project.slug}`}
                    className="font-bold text-blue-400 hover:text-blue-300 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform"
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

        {/* Start a Project Banner */}
        <div className="p-8 sm:p-12 rounded-2xl bg-gradient-to-r from-blue-950/80 via-slate-900 to-indigo-950/80 border border-blue-800/60 flex flex-col md:flex-row items-center justify-between gap-8 shadow-2xl">
          <div className="max-w-xl space-y-2">
            <h3 className="text-2xl font-extrabold text-white">
              Have a project you want to bring to life?
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              From full SaaS architectures to customized business portals, let&apos;s turn your vision into code.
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
