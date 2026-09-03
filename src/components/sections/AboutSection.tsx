import React from "react";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Zap, Shield, Sparkles, HeartHandshake } from "lucide-react";

export function AboutSection() {
  const principles = [
    {
      icon: Zap,
      title: "Performance First",
      desc: "Zero-bloat mindset. Optimizing bundle weights, server rendering, edge caching, and Core Web Vitals to deliver sub-second responses.",
    },
    {
      icon: Shield,
      title: "Resilient Architecture",
      desc: "Strict type safety with TypeScript, clean folder boundaries, robust API contracts, and defensive database modeling.",
    },
    {
      icon: Sparkles,
      title: "Obsessive Craftsmanship",
      desc: "Smooth micro-interactions, WCAG accessibility compliance, crisp typography, and pixel-precise design translation.",
    },
    {
      icon: HeartHandshake,
      title: "Clear Communication",
      desc: "Proactive status updates, transparent scope management, and high-velocity iteration from wireframe to deployment.",
    },
  ];

  return (
    <section id="about" className="py-24 relative overflow-hidden bg-slate-950/40 border-t border-white/[0.05]">
      {/* Background glow */}
      <div className="absolute top-1/3 right-1/4 w-80 h-80 bg-violet-600/10 blur-[130px] pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <SectionHeader
          badgeText="Behind The Code"
          badgeVariant="amber"
          title="About"
          titleGradient="HeyJohnry"
          description="A passionate full-stack web developer focused on transforming complex challenges into elegant, high-impact digital experiences."
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Bio Story */}
          <div className="lg:col-span-6 space-y-5 text-slate-300 text-base sm:text-lg leading-relaxed">
            <p>
              Hi, I&apos;m <span className="text-white font-semibold">Johnry Fibra</span>. I specialize in building full-stack web applications, custom SaaS platforms, and modern marketing hubs that stand out in crowded markets.
            </p>
            <p className="text-slate-400 text-sm sm:text-base">
              With a deep foundation across modern JavaScript/TypeScript ecosystems, cloud-native deployments, and intuitive UI/UX design, I bridge the gap between creative aesthetic vision and bulletproof engineering.
            </p>
            <p className="text-slate-400 text-sm sm:text-base">
              Whether bootstrapping a brand-new MVP from scratch, modernizing an existing legacy codebase, or optimizing page speed for conversion, I take pride in crafting clean, maintainable software that delivers measurable value.
            </p>

            <div className="pt-4 flex items-center gap-6">
              <div>
                <div className="text-2xl font-bold text-white">Full-Stack</div>
                <div className="text-xs text-slate-500 uppercase tracking-wider">Engineering</div>
              </div>
              <div className="w-px h-10 bg-white/10" />
              <div>
                <div className="text-2xl font-bold text-white">Design Systems</div>
                <div className="text-xs text-slate-500 uppercase tracking-wider">&amp; UI Architecture</div>
              </div>
              <div className="w-px h-10 bg-white/10" />
              <div>
                <div className="text-2xl font-bold text-white">Cloud Native</div>
                <div className="text-xs text-slate-500 uppercase tracking-wider">Scalable Delivery</div>
              </div>
            </div>
          </div>

          {/* Core Principles Grid */}
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {principles.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-white/10 bg-[#0b1120]/80 p-5 backdrop-blur-xl hover:border-cyan-500/30 transition-all"
                >
                  <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400 mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h4 className="text-base font-bold text-white mb-2">{item.title}</h4>
                  <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
