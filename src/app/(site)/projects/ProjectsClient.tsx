"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import type { Project } from "@/data/projects";
import {
  PageBanner,
  SplitPillButton,
} from "@/components/mystory/MyStoryUI";
import { Reveal } from "@/components/mystory/MotionPrimitives";
import { useFilterGrid } from "@/components/ui/useFilterGrid";
import { Globe, Search, ArrowUpRight } from "lucide-react";
import { isOptimizableImage } from "./image-src";
import { TrustStrip } from "@/components/conversion/TrustStrip";

/** Fields the projects grid needs (keeps the client payload small). */
export type ProjectCardData = Pick<
  Project,
  "id" | "slug" | "title" | "description" | "category" | "tags" | "image" | "imageAlt" | "liveUrl" | "badge"
> & {
  /** First measurable result from src/data/caseStudies.ts, once one is filled in. */
  result?: { label: string; value: string };
};

export default function ProjectsClient({
  projects,
  categories,
  heading,
  intro,
}: {
  /** H1 and lead paragraph from src/data/seoKeywords.ts. */
  heading: string;
  intro: string;
  projects: ProjectCardData[];
  /** Filter chips, starting with "All". */
  categories: string[];
}) {
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const { barRef, onCategoryClick, onSearchChange, cardProps } = useFilterGrid();

  const filteredProjects = projects.filter((p) => {
    const matchesCat =
      selectedCategory === "All" || p.category === selectedCategory;
    const matchesSearch =
      p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCat && matchesSearch;
  });

  return (
    <div className="bg-[#0d0d0d] min-h-screen overflow-hidden">
      <PageBanner
        title={heading}
        subtitle={intro}
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "Projects" }]}
        backgroundImage="/images/workspace-banner.jpg"
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-12">
        {/* Filter & Search Bar */}
        <Reveal>
          <div ref={barRef} data-filter-bar className="p-4 sm:p-5 rounded-[20px] bg-[#141414] border border-white/10 flex flex-col lg:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 overflow-x-auto w-full lg:w-auto pb-1 lg:pb-0 scrollbar-none" role="group" aria-label="Filter projects by category">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={selectedCategory === cat}
                  onClick={() => {
                    onCategoryClick();
                    setSelectedCategory(cat);
                  }}
                  className={`px-4 py-2 rounded-full font-display text-xs font-semibold uppercase tracking-wider whitespace-nowrap transition-all cursor-pointer ${
                    selectedCategory === cat
                      ? "bg-[#e40a2d] text-white"
                      : "bg-[#191919] text-[#b4b8bb] hover:text-white border border-white/10 hover:border-[#e40a2d]/50"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="relative w-full lg:w-72 shrink-0">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#e40a2d]" />
              <input
                type="text"
                placeholder="Search projects or tech..."
                value={searchQuery}
                onChange={(e) => {
                  onSearchChange();
                  setSearchQuery(e.target.value);
                }}
                aria-label="Search projects"
                className="mystory-input pl-10 pr-4 py-2.5 text-xs"
              />
            </div>
          </div>
        </Reveal>

        {/* Projects Grid (MyStory Portfolio Card Style) */}
        {/* No scroll reveal here: cards change with the filter (see useFilterGrid). */}
        <div key={selectedCategory} data-filter-grid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {filteredProjects.map((project, index) => {
            const imageSrc =
              project.image || `/images/projects/${project.slug}.jpg`;
            return (
              <div key={project.id} data-card {...cardProps(index)}>
                <div className="mystory-card overflow-hidden flex flex-col justify-between h-full group">
                  <div>
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#191919] border-b border-white/8">
                      <Image
                        src={imageSrc}
                        unoptimized={!isOptimizableImage(imageSrc)}
                        alt={project.imageAlt || `${project.title} homepage preview`}
                        fill
                        quality={75}
                        className="object-cover object-top group-hover:scale-105 transition-transform duration-500"
                        sizes="(max-width: 767px) 100vw, (max-width: 1023px) 50vw, (max-width: 1279px) 33vw, 390px"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0d0d0d]/85 via-transparent to-transparent" />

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
                          <span>Details</span>
                          <ArrowUpRight className="w-3 h-3 text-[#e40a2d]" />
                        </Link>
                      </div>
                    </div>

                    <div className="p-6 space-y-4">
                      <div>
                        <h2 className="font-display text-2xl font-bold uppercase text-white group-hover:text-[#e40a2d] transition-colors">
                          <Link href={`/projects/${project.slug}`}>
                            {project.title}
                          </Link>
                        </h2>
                        <p className="text-xs text-[#878c8f] mt-1.5 line-clamp-2 leading-relaxed">
                          {project.description}
                        </p>
                      </div>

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
                              {project.badge || "Live Platform"}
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
                </div>
              </div>
            );
          })}
        </div>

        {filteredProjects.length === 0 && (
          <div className="text-center py-16 rounded-[20px] bg-[#141414] border border-white/10">
            <p className="font-display text-xl uppercase text-white mb-2">
              No Matching Projects Found
            </p>
            <p className="text-sm text-[#878c8f]">
              Try clearing the search query or selecting &ldquo;All&rdquo;.
            </p>
          </div>
        )}

        {/* Start a Project CTA */}
        <Reveal>
          <div className="mystory-bracket-left p-8 sm:p-12 flex flex-col md:flex-row items-center justify-between gap-8">
            <div className="max-w-xl space-y-2">
              <div className="font-display text-xs uppercase tracking-[0.2em] text-[#f52b47]">
                START A PROJECT
              </div>
              <h3 className="font-display text-2xl sm:text-3xl font-bold uppercase text-white">
                HAVE A PROJECT YOU WANT TO BRING TO LIFE?
              </h3>
              <p className="text-sm text-[#878c8f]">
                From full SaaS architectures to custom business portals,
                let&apos;s turn your vision into fast production code.
              </p>
            </div>
            <SplitPillButton label="Start a Project" href="/contact" size="lg" />
          </div>
          <TrustStrip className="mt-6" />
        </Reveal>
      </div>
    </div>
  );
}
