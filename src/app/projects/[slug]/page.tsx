import React from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { initialProjects } from "@/data/projects";
import { PageBanner, SplitPillButton } from "@/components/mystory/MyStoryUI";
import { Reveal } from "@/components/mystory/MotionPrimitives";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Layers,
} from "lucide-react";

export async function generateStaticParams() {
  return initialProjects.map((p) => ({
    slug: p.slug,
  }));
}

import {
  buildNextMetadata,
  getPageStructuredData,
  resolveSeo,
} from "@/lib/mydailykit";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const project = initialProjects.find((p) => p.slug === slug);
  if (!project) return { title: "Project Not Found" };
  return buildNextMetadata(`/projects/${slug}`, {
    context: {
      title: project.title,
      tagline: project.tagline,
      category: project.category,
      description: project.description,
    },
    fallback: {
      title: `${project.title} — Case Study | HeyJohnry`,
      description: project.description,
    },
  });
}

export default async function ProjectCaseStudyPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const currentIdx = initialProjects.findIndex((p) => p.slug === slug);
  const project = initialProjects[currentIdx];

  if (!project) notFound();

  const seo = await resolveSeo(`/projects/${slug}`, {
    context: {
      title: project.title,
      tagline: project.tagline,
      category: project.category,
      description: project.description,
    },
  });

  const prevProject =
    currentIdx > 0
      ? initialProjects[currentIdx - 1]
      : initialProjects[initialProjects.length - 1];
  const nextProject =
    currentIdx < initialProjects.length - 1
      ? initialProjects[currentIdx + 1]
      : initialProjects[0];

  const domainName = project.liveUrl
    ? project.liveUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")
    : `${project.slug}.com`;

  const schemas = getPageStructuredData(`/projects/${slug}`, seo, {
    title: project.title,
    category: project.category,
  });

  return (
    <div className="bg-[#0d0d0d] min-h-screen overflow-hidden">
      {schemas.map((schema, idx) => (
        <script
          key={idx}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}
      <PageBanner
        title="PROJECT DETAILS"
        subtitle={project.tagline}
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Projects", href: "/projects" },
          { label: project.title },
        ]}
      />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-12">
        {/* Top 2-Column Layout: Metadata Sidebar Card + Narrative (MyStory exact layout) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <Reveal direction="right" className="lg:col-span-4">
            <div className="mystory-bracket-left p-6 sm:p-7 space-y-5">
              <div className="font-display text-sm font-bold uppercase tracking-[0.2em] text-[#e40a2d] pb-3 border-b border-white/10">
                PROJECT INFO
              </div>

              <div className="space-y-4 text-sm">
                <div>
                  <div className="text-xs uppercase font-display tracking-wider text-[#878c8f]">
                    Project Name
                  </div>
                  <div className="font-display text-lg font-bold text-white">
                    {project.title}
                  </div>
                </div>
                <div>
                  <div className="text-xs uppercase font-display tracking-wider text-[#878c8f]">
                    Category
                  </div>
                  <div className="text-white font-semibold">
                    {project.category}
                  </div>
                </div>
                <div>
                  <div className="text-xs uppercase font-display tracking-wider text-[#878c8f]">
                    Role in Project
                  </div>
                  <div className="text-white font-semibold">
                    Lead Full-Stack Engineer
                  </div>
                </div>
                {project.badge && (
                  <div>
                    <div className="text-xs uppercase font-display tracking-wider text-[#878c8f]">
                      Status
                    </div>
                    <div className="text-[#e40a2d] font-semibold">
                      {project.badge}
                    </div>
                  </div>
                )}
              </div>

              {project.liveUrl && (
                <div className="pt-3 border-t border-white/10">
                  <a
                    href={project.liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-3 px-4 rounded-full bg-[#e40a2d] hover:bg-white hover:text-[#0d0d0d] text-white font-display text-xs font-semibold uppercase tracking-widest flex items-center justify-center gap-2 transition-colors"
                  >
                    <span>Visit {domainName}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </div>
          </Reveal>

          <Reveal direction="left" className="lg:col-span-8 space-y-6">
            <h2 className="font-display text-3xl sm:text-4xl font-bold uppercase text-white leading-tight">
              {project.title}
            </h2>
            <p className="text-base text-[#b4b8bb] leading-relaxed">
              {project.longDescription || project.description}
            </p>

            {/* Tech Stack Chips */}
            <div className="space-y-2 pt-2">
              <div className="font-display text-xs uppercase tracking-[0.18em] text-[#e40a2d] flex items-center gap-2">
                <Layers className="w-3.5 h-3.5" />
                <span>Technologies Used</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {project.tags.map((tag) => (
                  <span
                    key={tag}
                    className="font-display text-xs uppercase tracking-wider px-3 py-1 rounded-full bg-[#141414] border border-white/10 text-white"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </Reveal>
        </div>

        {/* Full-Width Showcase Visual */}
        <Reveal>
          <div className="rounded-[24px] overflow-hidden border border-white/12 bg-[#141414] shadow-2xl">
            <div className="relative aspect-[16/9] w-full">
              <Image
                src={project.image || `/images/projects/${project.slug}.jpg`}
                alt={`${project.title} Showcase`}
                fill
                priority
                quality={95}
                className="object-cover object-top"
                sizes="(max-width: 1200px) 100vw, 1200px"
              />
            </div>
          </div>
        </Reveal>

        {/* Challenges, Solutions & Crimson Checkmark Highlights */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {project.challenges && (
            <Reveal direction="right">
              <div className="mystory-bracket-left p-7 space-y-3 h-full">
                <h3 className="font-display text-xl font-bold uppercase text-[#e40a2d]">
                  The Engineering Challenge
                </h3>
                <p className="text-sm text-[#b4b8bb] leading-relaxed">
                  {project.challenges}
                </p>
              </div>
            </Reveal>
          )}
          {project.solutions && (
            <Reveal direction="left">
              <div className="mystory-bracket-left p-7 space-y-3 h-full">
                <h3 className="font-display text-xl font-bold uppercase text-white">
                  The Technical Solution
                </h3>
                <p className="text-sm text-[#b4b8bb] leading-relaxed">
                  {project.solutions}
                </p>
              </div>
            </Reveal>
          )}
        </div>

        {project.metrics && project.metrics.length > 0 && (
          <Reveal>
            <div className="rounded-[20px] bg-[#141414] border border-white/10 p-7 sm:p-8 space-y-5">
              <h3 className="font-display text-2xl font-bold uppercase text-white">
                Key Project Highlights
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {project.metrics.map((metric, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-3 p-4 rounded-xl bg-[#191919] border border-white/8 text-sm text-white"
                  >
                    <CheckCircle2 className="w-5 h-5 text-[#e40a2d] shrink-0 mt-0.5" />
                    <span>{metric}</span>
                  </div>
                ))}
              </div>
            </div>
          </Reveal>
        )}

        {/* Previous / Next Project Navigation */}
        <div className="pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
          <Link
            href={`/projects/${prevProject.slug}`}
            className="w-full sm:w-auto flex items-center gap-3 px-6 py-4 rounded-2xl bg-[#141414] border border-white/10 hover:border-[#e40a2d] transition-colors group"
          >
            <ArrowLeft className="w-4 h-4 text-[#e40a2d] group-hover:-translate-x-1 transition-transform" />
            <div>
              <div className="font-display text-[10px] uppercase tracking-widest text-[#878c8f]">
                Previous Project
              </div>
              <div className="font-display text-base font-bold uppercase text-white group-hover:text-[#e40a2d] transition-colors">
                {prevProject.title}
              </div>
            </div>
          </Link>

          <SplitPillButton label="Start Similar Project" href="/contact" size="sm" />

          <Link
            href={`/projects/${nextProject.slug}`}
            className="w-full sm:w-auto flex items-center justify-end gap-3 px-6 py-4 rounded-2xl bg-[#141414] border border-white/10 hover:border-[#e40a2d] transition-colors group text-right"
          >
            <div>
              <div className="font-display text-[10px] uppercase tracking-widest text-[#878c8f]">
                Next Project
              </div>
              <div className="font-display text-base font-bold uppercase text-white group-hover:text-[#e40a2d] transition-colors">
                {nextProject.title}
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-[#e40a2d] group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>
      </div>
    </div>
  );
}
