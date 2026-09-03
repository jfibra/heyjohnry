import React from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { initialProjects } from "@/data/projects";
import {
  ArrowLeft,
  ExternalLink,
  Globe,
  Lock,
  Layers,
  BarChart3,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  Building,
  MapPin,
  ArrowUpRight,
} from "lucide-react";

export async function generateStaticParams() {
  return initialProjects.map((p) => ({
    slug: p.slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const project = initialProjects.find((p) => p.slug === slug);
  if (!project) {
    return { title: "Project Not Found" };
  }
  return {
    title: `${project.title} — Case Study`,
    description: project.description,
  };
}

export default async function ProjectCaseStudyPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const project = initialProjects.find((p) => p.slug === slug);

  if (!project) {
    notFound();
  }

  const domainName = project.liveUrl
    ? project.liveUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")
    : `${project.slug}.com`;

  const relatedProjects = initialProjects
    .filter((p) => p.slug !== slug)
    .slice(0, 2);

  return (
    <div className="relative py-12 sm:py-20 bg-[#080c14] min-h-screen overflow-hidden">
      {/* Dynamic Ambient Glows */}
      <div className="ambient-glow-mesh" />
      <div className="ambient-orb-blue" />
      <div className="ambient-orb-purple" />
      <div className="absolute inset-0 bg-grid-dark opacity-40 pointer-events-none" />

      <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Back Link */}
        <Link
          href="/projects"
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-blue-400 mb-8 transition-colors group"
        >
          <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-1 transition-transform" />
          <span>Back to All Projects</span>
        </Link>

        {/* Project Header */}
        <div className="mb-10 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-blue-950 text-blue-300 border border-blue-800">
              {project.category}
            </span>
            {project.badge && (
              <span className="text-xs font-bold px-3 py-1 rounded-full bg-purple-950 text-purple-300 border border-purple-800">
                {project.badge}
              </span>
            )}
          </div>

          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
            {project.title}
          </h1>

          <p className="text-xl text-slate-300 font-medium leading-relaxed">
            {project.tagline}
          </p>

          {/* Quick Meta Row */}
          <div className="flex flex-wrap items-center gap-6 pt-2 text-xs text-slate-400 font-mono border-y border-slate-800 py-3">
            {project.clientName && (
              <div className="flex items-center gap-1.5">
                <Building className="w-3.5 h-3.5 text-blue-400" />
                <span>Client: {project.clientName}</span>
              </div>
            )}
            {project.clientLocation && (
              <div className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                <span>Location: {project.clientLocation}</span>
              </div>
            )}
            {project.liveUrl && (
              <div className="flex items-center gap-1.5 text-blue-400">
                <Globe className="w-3.5 h-3.5" />
                <a
                  href={project.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline flex items-center gap-1"
                >
                  <span>{domainName}</span>
                  <ArrowUpRight className="w-3 h-3" />
                </a>
              </div>
            )}
          </div>
        </div>

        {/* Browser Mockup Hero Visual */}
        <div className="browser-frame-dark mb-12 shadow-2xl border border-slate-700/60">
          <div className="browser-header-dark">
            <div className="browser-dot bg-rose-500" />
            <div className="browser-dot bg-amber-500" />
            <div className="browser-dot bg-emerald-500" />
            <div className="browser-address-dark">
              <Lock className="w-2.5 h-2.5 text-slate-500 mr-1 shrink-0" />
              <span>{domainName}</span>
            </div>
            {project.liveUrl && (
              <a
                href={project.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-400 hover:text-white transition-colors"
                title="Open Live Website"
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            )}
          </div>

          <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-950">
            <Image
              src={project.image || `/images/projects/${project.slug}.jpg`}
              alt={`${project.title} Full Mockup`}
              fill
              className="object-cover object-top"
              sizes="(max-width: 1200px) 100vw, 1000px"
              priority
            />
          </div>
        </div>

        {/* Case Study Deep Dive Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start mb-16">
          {/* Main Narrative */}
          <div className="lg:col-span-8 space-y-8">
            {/* Overview */}
            <div className="workshop-panel p-6 sm:p-8 rounded-2xl border border-slate-800 space-y-3">
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-blue-400" />
                <span>Project Overview</span>
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                {project.longDescription || project.description}
              </p>
            </div>

            {/* Challenges & Solution */}
            {(project.challenges || project.solutions) && (
              <div className="space-y-4">
                {project.challenges && (
                  <div className="workshop-panel p-6 rounded-2xl border border-slate-800 space-y-2">
                    <h3 className="text-sm font-bold text-rose-400 uppercase tracking-wider">
                      The Engineering Challenge
                    </h3>
                    <p className="text-sm text-slate-300 leading-relaxed">
                      {project.challenges}
                    </p>
                  </div>
                )}

                {project.solutions && (
                  <div className="workshop-panel p-6 rounded-2xl border border-blue-800/60 bg-blue-950/20 space-y-2">
                    <h3 className="text-sm font-bold text-blue-400 uppercase tracking-wider">
                      The Technical Solution &amp; Architecture
                    </h3>
                    <p className="text-sm text-blue-100 leading-relaxed">
                      {project.solutions}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Key Deliverables & Highlights */}
            {project.metrics && project.metrics.length > 0 && (
              <div className="workshop-panel p-6 sm:p-8 rounded-2xl border border-slate-800 space-y-4">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-emerald-400" />
                  <span>Key Project Highlights &amp; Metrics</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {project.metrics.map((metric, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-200 font-medium flex items-center gap-2.5"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>{metric}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Sidebar Info */}
          <div className="lg:col-span-4 space-y-6">
            {/* Tech Stack Card */}
            <div className="workshop-panel p-6 rounded-2xl border border-slate-800 space-y-4">
              <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                <Layers className="w-4 h-4 text-blue-400" />
                <span>Technologies &amp; Tools</span>
              </h3>
              <div className="flex flex-wrap gap-2">
                {project.tags.map((tag) => (
                  <span
                    key={tag}
                    className="text-xs px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 font-mono"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            {/* Visit Live Website CTA */}
            {project.liveUrl && (
              <div className="p-6 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-xl space-y-4">
                <h3 className="text-base font-bold">Experience Live Platform</h3>
                <p className="text-xs text-blue-100 leading-relaxed">
                  Visit the active production deployment of {project.title} online.
                </p>
                <a
                  href={project.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 px-4 rounded-xl bg-white text-blue-700 text-xs font-bold flex items-center justify-center gap-2 hover:bg-blue-50 transition-colors shadow-md"
                >
                  <span>Visit {domainName}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}

            {/* Start a project callout */}
            <div className="p-6 rounded-2xl workshop-panel border border-slate-800 space-y-3">
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Need a similar platform?
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                I can architect, design, and engineer a custom solution tailored to your business needs.
              </p>
              <Link
                href="/contact"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-400 hover:text-blue-300"
              >
                <span>Start a Project</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* Related Projects */}
        <div className="pt-12 border-t border-slate-800 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-white">More Real Projects</h2>
            <Link
              href="/projects"
              className="text-xs font-bold text-blue-400 hover:text-blue-300 flex items-center gap-1"
            >
              <span>View all 8 projects</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {relatedProjects.map((rel) => (
              <Link
                key={rel.id}
                href={`/projects/${rel.slug}`}
                className="workshop-card p-5 flex items-center gap-4 group"
              >
                <div className="relative w-20 h-14 rounded-lg overflow-hidden border border-slate-800 bg-slate-900 shrink-0">
                  <Image
                    src={rel.image || `/images/projects/${rel.slug}.jpg`}
                    alt={rel.title}
                    fill
                    className="object-cover"
                    sizes="80px"
                  />
                </div>
                <div>
                  <div className="text-[10px] font-bold text-blue-400 uppercase font-mono">
                    {rel.category}
                  </div>
                  <div className="text-sm font-bold text-white group-hover:text-blue-400 transition-colors">
                    {rel.title}
                  </div>
                  <div className="text-xs text-slate-400 line-clamp-1">
                    {rel.tagline}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
