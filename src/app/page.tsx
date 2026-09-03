import React from "react";
import Link from "next/link";
import Image from "next/image";
import { siteConfig } from "@/data/siteConfig";
import { projects } from "@/data/projects";
import { initialNewsPosts } from "@/data/news";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import {
  ArrowRight,
  Code2,
  Cpu,
  Layers,
  Sparkles,
  MapPin,
  Mail,
  Phone,
  Calendar,
  Clock,
  Globe,
  Lock,
  ExternalLink,
} from "lucide-react";

export default function HomePage() {
  const featuredProjects = projects.filter((p) => p.featured).slice(0, 3);
  const latestNews = initialNewsPosts.slice(0, 2);

  const capabilities = [
    {
      icon: Code2,
      title: "Full-Stack Web Engineering",
      description:
        "Building responsive, high-speed platforms with Next.js, React, TypeScript, PostgreSQL, and scalable cloud architectures.",
    },
    {
      icon: Cpu,
      title: "SaaS & Business Systems",
      description:
        "Architecting rate calculators, real estate portals, booking engines, authentication, and custom enterprise workflows.",
    },
    {
      icon: Layers,
      title: "Modern UI/UX & Design Systems",
      description:
        "Crafting accessible, clean interfaces with Tailwind CSS, micro-interactions, and optimized mobile-first experiences.",
    },
    {
      icon: Sparkles,
      title: "SEO & Core Web Vitals Optimization",
      description:
        "Structuring JSON-LD metadata, edge caching, and semantic HTML for fast rendering and organic search prominence.",
    },
  ];

  return (
    <div className="flex flex-col w-full">
      {/* Hero Section with Ambient Glows */}
      <section className="relative pt-12 pb-20 md:pt-16 md:pb-28 border-b border-slate-200/70 bg-gradient-to-b from-slate-50/80 via-white to-slate-50/40 overflow-hidden">
        {/* Ambient Glowing Orbs & Background Grid */}
        <div className="ambient-hero-orb-1" />
        <div className="ambient-hero-orb-2" />
        <div className="absolute inset-0 bg-grid-pattern opacity-45 pointer-events-none" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Content */}
            <div className="lg:col-span-7">
              {/* Location & Status Badge */}
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50/90 border border-blue-200/90 text-blue-800 text-xs font-semibold mb-6 shadow-xs backdrop-blur-xs">
                <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
                <span>{siteConfig.status.text} • {siteConfig.location}</span>
              </div>

              {/* Headline */}
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-slate-900 leading-[1.12] mb-6">
                Building <span className="text-gradient-blue">Reliable Web Apps</span> &amp; Modern Digital Solutions.
              </h1>

              {/* Bio */}
              <p className="text-lg sm:text-xl text-slate-600 leading-relaxed mb-8">
                Hello, I&apos;m <strong className="text-slate-900 font-semibold">{siteConfig.author}</strong> — a full-stack engineer and digital craftsman based in <strong className="text-slate-900 font-semibold">{siteConfig.location}</strong>. I turn complex business requirements into fast, scalable, and high-converting web applications.
              </p>

              {/* CTAs */}
              <div className="flex flex-wrap items-center gap-3 mb-10">
                <Link href="/projects">
                  <Button
                    variant="primary"
                    size="lg"
                    className="shadow-md shadow-blue-500/20"
                    icon={<ArrowRight className="w-4 h-4" />}
                    iconPosition="right"
                  >
                    View 8 Live Client Projects
                  </Button>
                </Link>
                <Link href="/contact">
                  <Button variant="outline" size="lg" className="bg-white hover:bg-slate-50">
                    Get in Touch
                  </Button>
                </Link>
              </div>

              {/* Direct Quick Contact Pill */}
              <div className="flex flex-wrap items-center gap-6 pt-6 border-t border-slate-200/80 text-xs sm:text-sm text-slate-600">
                <a
                  href={`mailto:${siteConfig.email}`}
                  className="flex items-center gap-2 hover:text-blue-600 transition-colors font-medium"
                >
                  <Mail className="w-4 h-4 text-blue-600" />
                  <span>{siteConfig.email}</span>
                </a>
                <a
                  href={`tel:${siteConfig.phoneRaw}`}
                  className="flex items-center gap-2 hover:text-blue-600 transition-colors font-medium"
                >
                  <Phone className="w-4 h-4 text-blue-600" />
                  <span>{siteConfig.phone}</span>
                </a>
                <span className="flex items-center gap-1.5 text-slate-500">
                  <MapPin className="w-4 h-4 text-slate-400" />
                  <span>{siteConfig.location}</span>
                </span>
              </div>
            </div>

            {/* Right: Real Profile Photo Card */}
            <div className="lg:col-span-5 flex justify-center lg:justify-end">
              <div className="relative w-full max-w-sm sm:max-w-md">
                {/* Decorative glowing backdrops */}
                <div className="absolute -inset-2 bg-gradient-to-tr from-blue-200 via-indigo-100 to-sky-200 rounded-3xl transform rotate-2 -z-10 opacity-70 blur-xs" />
                
                <div className="p-3.5 bg-white/95 backdrop-blur-md rounded-3xl border border-slate-200/90 shadow-2xl overflow-hidden">
                  <div className="relative aspect-square w-full rounded-2xl overflow-hidden bg-slate-100 shadow-inner">
                    <Image
                      src="/images/johnry-fibra.jpg"
                      alt="Johnry Fibra - Full-Stack Web Developer"
                      fill
                      priority
                      className="object-cover object-top hover:scale-105 transition-transform duration-500"
                      sizes="(max-width: 768px) 100vw, 400px"
                    />
                  </div>

                  {/* Micro Info Card Under Photo */}
                  <div className="p-4 bg-slate-50 rounded-xl mt-3 border border-slate-100 flex items-center justify-between">
                    <div>
                      <div className="text-sm font-bold text-slate-900">Johnry Fibra</div>
                      <div className="text-xs text-slate-500">Full-Stack Engineer • Cebu, PH</div>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200 font-semibold">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      <span>Available</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Section with subtle dots */}
      <section className="relative py-12 border-b border-slate-200/70 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {siteConfig.stats.map((stat) => (
              <div key={stat.label} className="p-5 rounded-2xl bg-gradient-to-br from-slate-50 to-white border border-slate-200/80 shadow-xs hover:border-blue-200 transition-colors">
                <div className="text-3xl sm:text-4xl font-extrabold text-blue-600 mb-1">
                  {stat.value}
                </div>
                <div className="text-sm font-bold text-slate-900">
                  {stat.label}
                </div>
                {stat.sublabel && (
                  <div className="text-xs text-slate-500 mt-0.5">
                    {stat.sublabel}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Capabilities Section with Ambient Glow */}
      <section className="relative py-20 bg-gradient-to-b from-slate-50/50 via-white to-slate-50/50 border-b border-slate-200/70 overflow-hidden">
        <div className="absolute inset-0 bg-dots-pattern opacity-40 pointer-events-none" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <Badge variant="blue" size="sm" className="mb-3">
              Core Capabilities
            </Badge>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 mb-3">
              What I Deliver For Clients
            </h2>
            <p className="text-slate-600 text-base">
              End-to-end full stack development focused on reliability, lightning-fast performance, and intuitive user experiences.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {capabilities.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="p-7 rounded-2xl bg-white border border-slate-200/90 shadow-sm hover:border-blue-300 hover:shadow-lg hover:-translate-y-0.5 transition-all"
                >
                  <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 mb-4 shadow-xs">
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
      </section>

      {/* Featured Projects with Rich Browser Mockups */}
      <section className="relative py-20 bg-white border-b border-slate-200/70 overflow-hidden">
        <div className="ambient-hero-orb-1" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold mb-3">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>Live Client Websites &amp; Platforms</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 mb-2">
                Featured Real-World Projects
              </h2>
              <p className="text-slate-600">
                A selection of high-impact platforms, SaaS tools, and real estate marketplaces I have built.
              </p>
            </div>
            <Link href="/projects">
              <Button
                variant="outline"
                size="sm"
                className="bg-white hover:bg-slate-50 border-slate-200"
                icon={<ArrowRight className="w-4 h-4" />}
                iconPosition="right"
              >
                View All 8 Projects
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {featuredProjects.map((project) => {
              const domainName = project.liveUrl
                ? project.liveUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")
                : `${project.slug}.com`;

              return (
                <div
                  key={project.id}
                  className="flex flex-col justify-between bg-white rounded-2xl border border-slate-200/90 shadow-sm hover:border-blue-300 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 overflow-hidden group"
                >
                  <div>
                    {/* Browser Mockup Window Header */}
                    <div className="browser-frame border-0 rounded-b-none border-b border-slate-200">
                      <div className="browser-header">
                        <div className="browser-dot bg-rose-400" />
                        <div className="browser-dot bg-amber-400" />
                        <div className="browser-dot bg-emerald-400" />
                        <div className="browser-address">
                          <Lock className="w-2.5 h-2.5 text-slate-400 mr-1 shrink-0" />
                          <span className="truncate">{domainName}</span>
                        </div>
                      </div>

                      {/* Mockup Preview Image */}
                      <Link
                        href="/projects"
                        className="block relative aspect-[16/10] w-full overflow-hidden bg-slate-100"
                      >
                        <Image
                          src={project.image || `/images/projects/${project.slug}.jpg`}
                          alt={`${project.title} Preview`}
                          fill
                          className="object-cover object-top group-hover:scale-105 transition-transform duration-500 ease-out"
                          sizes="(max-width: 768px) 100vw, 33vw"
                        />
                      </Link>
                    </div>

                    <div className="p-6">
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

                      <h3 className="text-xl font-bold text-slate-900 mb-1 group-hover:text-blue-600 transition-colors">
                        <Link href="/projects">{project.title}</Link>
                      </h3>
                      <p className="text-xs text-blue-600 font-semibold mb-3">
                        {project.tagline}
                      </p>
                      <p className="text-sm text-slate-600 mb-4 line-clamp-2 leading-relaxed">
                        {project.description}
                      </p>
                    </div>
                  </div>

                  <div className="px-6 pb-6 pt-0">
                    <div className="flex flex-wrap gap-1.5 mb-4">
                      {project.tags.slice(0, 3).map((tag) => (
                        <span
                          key={tag}
                          className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                      <Link
                        href="/projects"
                        className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700"
                      >
                        <span>Case Study</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>

                      {project.liveUrl && (
                        <a
                          href={project.liveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors flex items-center gap-1 shadow-xs"
                        >
                          <Globe className="w-3 h-3" />
                          <span>Visit Site</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Latest News & Articles Preview */}
      <section className="relative py-20 bg-gradient-to-b from-slate-50/50 via-white to-slate-50/50 border-b border-slate-200/70 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
            <div>
              <Badge variant="purple" size="sm" className="mb-3">
                News &amp; Articles
              </Badge>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 mb-2">
                Latest Technical Insights
              </h2>
              <p className="text-slate-600">
                Articles on software architecture, Next.js, and web performance.
              </p>
            </div>
            <Link href="/news">
              <Button
                variant="outline"
                size="sm"
                className="bg-white hover:bg-slate-50 border-slate-200"
                icon={<ArrowRight className="w-4 h-4" />}
                iconPosition="right"
              >
                Read All News
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {latestNews.map((post) => (
              <div
                key={post.id}
                className="p-7 rounded-2xl bg-white border border-slate-200/90 shadow-sm hover:border-blue-200 hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center gap-3 text-xs text-slate-500 mb-3">
                    <span className="font-bold text-blue-600">{post.category}</span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" /> {post.publishedAt}
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> {post.readingTime}
                    </span>
                  </div>

                  <h3 className="text-xl font-bold text-slate-900 mb-2 hover:text-blue-600 transition-colors">
                    <Link href={`/news/${post.slug}`}>
                      {post.title}
                    </Link>
                  </h3>

                  <p className="text-sm text-slate-600 leading-relaxed mb-4">
                    {post.excerpt}
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-xs text-slate-500 font-medium">By {post.author}</span>
                  <Link
                    href={`/news/${post.slug}`}
                    className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1"
                  >
                    <span>Read article</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Call to Action Banner */}
      <section className="py-20 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="p-8 sm:p-14 rounded-3xl bg-slate-900 text-white text-center sm:text-left flex flex-col sm:flex-row items-center justify-between gap-8 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-80 h-80 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />
            
            <div className="max-w-xl relative z-10">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 text-blue-300 text-xs font-medium mb-4">
                <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                <span>Ready to start a project?</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white mb-3">
                Let&apos;s build your next web platform together.
              </h2>
              <p className="text-slate-400 text-sm sm:text-base leading-relaxed">
                Whether you need a custom SaaS platform, high-converting marketplace, or full-stack MVP, I am available for new contracts and client collaborations.
              </p>
            </div>
            <Link href="/contact" className="shrink-0 relative z-10">
              <Button
                variant="primary"
                size="lg"
                className="bg-blue-600 hover:bg-blue-500 text-white font-bold shadow-lg shadow-blue-500/30"
                icon={<ArrowRight className="w-4 h-4" />}
                iconPosition="right"
              >
                Contact Me Now
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
