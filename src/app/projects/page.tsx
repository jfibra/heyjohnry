"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { projects as staticProjects, projectCategories, Project } from "@/data/projects";
import { supabase } from "@/lib/supabase";
import { Badge } from "@/components/ui/Badge";
import { ProjectModal } from "@/components/sections/ProjectModal";
import { GithubIcon } from "@/components/ui/Icons";
import { ExternalLink, ArrowUpRight, Search, Globe, Sparkles, Lock } from "lucide-react";

export default function ProjectsPage() {
  const [projectList, setProjectList] = useState<Project[]>(staticProjects);
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [activeProject, setActiveProject] = useState<Project | null>(null);

  useEffect(() => {
    async function fetchDbProjects() {
      try {
        const { data, error } = await supabase
          .from("projects")
          .select("*")
          .order("order_index", { ascending: true });

        if (!error && data && data.length > 0) {
          const formatted: Project[] = data.map((d) => ({
            id: d.id,
            slug: d.slug,
            title: d.title,
            tagline: d.tagline,
            description: d.description,
            longDescription: d.long_description,
            category: d.category,
            tags: d.tags || [],
            image: d.image || `/images/projects/${d.slug}.jpg`,
            liveUrl: d.live_url,
            githubUrl: d.github_url,
            featured: d.featured,
            badge: d.badge,
            metrics: d.metrics,
            challenges: d.challenges,
            solutions: d.solutions,
          }));
          setProjectList(formatted);
        }
      } catch (err) {
        console.warn("Using local fallback projects:", err);
      }
    }
    fetchDbProjects();
  }, []);

  const filteredProjects = projectList.filter((project) => {
    const matchesCategory =
      selectedCategory === "All" || project.category === selectedCategory;
    const matchesSearch =
      project.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      project.tagline.toLowerCase().includes(searchQuery.toLowerCase()) ||
      project.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      project.tags.some((tag) =>
        tag.toLowerCase().includes(searchQuery.toLowerCase())
      );
    return matchesCategory && matchesSearch;
  });

  return (
    <div className="relative py-12 sm:py-20 bg-gradient-to-b from-slate-50/70 via-white to-slate-50/50 min-h-[90vh] overflow-hidden">
      {/* Ambient Aesthetic Backgrounds */}
      <div className="ambient-hero-orb-1" />
      <div className="ambient-hero-orb-2" />
      <div className="absolute inset-0 bg-grid-pattern opacity-40 pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="max-w-3xl mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200/80 text-blue-700 text-xs font-semibold mb-4 shadow-xs">
            <Sparkles className="w-3.5 h-3.5 text-blue-600" />
            <span>Verified Client Platforms &amp; Live Systems</span>
          </div>

          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 mb-4 leading-tight">
            My <span className="text-gradient-blue">Web Projects</span>
          </h1>

          <p className="text-lg text-slate-600 leading-relaxed">
            Explore live production websites, enterprise platforms, rate calculators, and SaaS products I have designed and engineered for real clients worldwide.
          </p>
        </div>

        {/* Search & Category Filter Controls */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-4 mb-10 pb-6 border-b border-slate-200/80">
          {/* Categories */}
          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            {projectCategories.map((category) => {
              const isActive = selectedCategory === category;
              return (
                <button
                  key={category}
                  onClick={() => setSelectedCategory(category)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                    isActive
                      ? "bg-blue-600 text-white font-semibold shadow-sm shadow-blue-500/20"
                      : "bg-white text-slate-700 hover:bg-slate-100 border border-slate-200/80"
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>

          {/* Search Input */}
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by keyword, tech..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 shadow-xs"
            />
          </div>
        </div>

        {/* Projects Grid with Rich Browser Mockups */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {filteredProjects.map((project) => {
            const domainName = project.liveUrl
              ? project.liveUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")
              : `${project.slug}.com`;

            return (
              <div
                key={project.id}
                className="flex flex-col justify-between bg-white rounded-2xl border border-slate-200/90 shadow-sm hover:border-blue-300 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 overflow-hidden group"
              >
                <div>
                  {/* Browser Mockup Header & Image Preview */}
                  <div className="browser-frame border-0 rounded-b-none border-b border-slate-200">
                    <div className="browser-header">
                      <div className="browser-dot bg-rose-400" />
                      <div className="browser-dot bg-amber-400" />
                      <div className="browser-dot bg-emerald-400" />
                      <div className="browser-address">
                        <Lock className="w-2.5 h-2.5 text-slate-400 mr-1 shrink-0" />
                        <span className="truncate">{domainName}</span>
                      </div>
                      {project.liveUrl && (
                        <a
                          href={project.liveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[10px] text-blue-600 font-semibold hover:underline flex items-center gap-0.5 ml-1"
                          title="Open live site in new tab"
                        >
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      )}
                    </div>

                    {/* Screenshot / Preview Image */}
                    <div
                      onClick={() => setActiveProject(project)}
                      className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100 cursor-pointer"
                    >
                      <Image
                        src={project.image || `/images/projects/${project.slug}.jpg`}
                        alt={`${project.title} Preview Mockup`}
                        fill
                        className="object-cover object-top group-hover:scale-105 transition-transform duration-500 ease-out"
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                      />
                      {/* Hover Overlay */}
                      <div className="absolute inset-0 bg-blue-900/10 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <span className="px-3 py-1.5 rounded-full bg-white/95 text-blue-600 text-xs font-bold shadow-md transform translate-y-2 group-hover:translate-y-0 transition-transform">
                          View Details &amp; Case Study
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Card Content */}
                  <div className="p-6">
                    {/* Category & Badge */}
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <Badge variant="blue" size="sm">
                        {project.category}
                      </Badge>
                      {project.badge && (
                        <Badge variant="purple" size="sm" dot>
                          {project.badge}
                        </Badge>
                      )}
                    </div>

                    {/* Title */}
                    <h3
                      onClick={() => setActiveProject(project)}
                      className="text-xl font-bold text-slate-900 mb-1 group-hover:text-blue-600 transition-colors cursor-pointer"
                    >
                      {project.title}
                    </h3>

                    {/* Tagline */}
                    <p className="text-xs font-semibold text-blue-600 mb-3">
                      {project.tagline}
                    </p>

                    {/* Description */}
                    <p className="text-sm text-slate-600 mb-4 leading-relaxed line-clamp-2">
                      {project.description}
                    </p>

                    {/* Key Metrics / Highlights */}
                    {project.metrics && project.metrics.length > 0 && (
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 mb-4 space-y-1">
                        <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                          Key Highlight
                        </div>
                        <div className="text-xs text-slate-700 font-medium flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                          <span className="truncate">{project.metrics[0]}</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="px-6 pb-6 pt-0">
                  {/* Tech Tags */}
                  <div className="flex flex-wrap gap-1.5 mb-4">
                    {project.tags.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium"
                      >
                        {tag}
                      </span>
                    ))}
                    {project.tags.length > 3 && (
                      <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-slate-50 text-slate-500">
                        +{project.tags.length - 3}
                      </span>
                    )}
                  </div>

                  {/* Actions Bar */}
                  <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                    <button
                      onClick={() => setActiveProject(project)}
                      className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
                    >
                      <span>Case Study</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>

                    <div className="flex items-center gap-2">
                      {project.githubUrl && (
                        <a
                          href={project.githubUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                          aria-label="View source code"
                        >
                          <GithubIcon className="w-4 h-4" />
                        </a>
                      )}
                      {project.liveUrl && (
                        <a
                          href={project.liveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors flex items-center gap-1 shadow-xs"
                          title="Visit live site"
                        >
                          <Globe className="w-3 h-3" />
                          <span>Visit Site</span>
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Empty Search State */}
        {filteredProjects.length === 0 && (
          <div className="text-center py-16 bg-white rounded-2xl border border-slate-200 shadow-sm">
            <p className="text-slate-600 text-base mb-2 font-medium">
              No projects found matching &quot;{searchQuery}&quot;
            </p>
            <button
              onClick={() => {
                setSearchQuery("");
                setSelectedCategory("All");
              }}
              className="text-xs text-blue-600 font-bold hover:underline cursor-pointer"
            >
              Clear filters &amp; view all
            </button>
          </div>
        )}

        {/* Project Details Modal */}
        <ProjectModal
          project={activeProject}
          isOpen={!!activeProject}
          onClose={() => setActiveProject(null)}
        />
      </div>
    </div>
  );
}
