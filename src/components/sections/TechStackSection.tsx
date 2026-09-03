import React from "react";
import { skillGroups } from "@/data/skills";
import { SectionHeader } from "@/components/ui/SectionHeader";
import {
  Code2,
  FileCode,
  Palette,
  Sparkles,
  Globe,
  Layers,
  Gauge,
  Server,
  Cpu,
  Network,
  ShieldCheck,
  Boxes,
  Terminal,
  Database,
  Workflow,
  Zap,
  HardDrive,
  Cloud,
  CloudLightning,
  Container,
  GitBranch,
  CloudFog,
  CheckCircle2,
  Layout,
  LucideIcon,
} from "lucide-react";

// Icon mapping dictionary
const iconMap: Record<string, LucideIcon> = {
  Code2,
  FileCode,
  Palette,
  Sparkles,
  Globe,
  Layers,
  Gauge,
  Server,
  Cpu,
  Network,
  ShieldCheck,
  Boxes,
  Terminal,
  Database,
  Workflow,
  Zap,
  HardDrive,
  Cloud,
  CloudLightning,
  Container,
  GitBranch,
  CloudFog,
  CheckCircle2,
  Layout,
};

export function TechStackSection() {
  return (
    <section id="skills" className="py-24 relative overflow-hidden bg-slate-950/40 border-y border-white/[0.05]">
      {/* Background glow spots */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[300px] bg-blue-500/5 blur-[140px] pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <SectionHeader
          badgeText="Capabilities & Toolkit"
          badgeVariant="purple"
          title="Modern Engineering"
          titleGradient="Stack"
          description="A comprehensive toolkit engineered for reliability, developer experience, and exceptional end-user performance."
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {skillGroups.map((group) => (
            <div
              key={group.category}
              className="rounded-2xl border border-white/10 bg-[#0b1120]/80 backdrop-blur-xl p-6 sm:p-8 relative overflow-hidden hover:border-white/20 transition-all"
            >
              {/* Header */}
              <div className="mb-6">
                <h3 className="text-xl font-bold text-white mb-1.5 flex items-center gap-2">
                  <span>{group.category}</span>
                </h3>
                <p className="text-xs sm:text-sm text-slate-400">
                  {group.description}
                </p>
              </div>

              {/* Skills Pill Grid */}
              <div className="flex flex-wrap gap-2.5">
                {group.skills.map((skill) => {
                  const Icon = iconMap[skill.iconName] || Code2;
                  return (
                    <div
                      key={skill.name}
                      className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all ${
                        skill.highlight
                          ? "bg-slate-900/90 border border-cyan-500/40 text-slate-100 shadow-sm shadow-cyan-500/10 hover:border-cyan-400 hover:shadow-cyan-500/20"
                          : "bg-white/[0.03] border border-white/[0.08] text-slate-300 hover:bg-white/[0.08] hover:text-white"
                      }`}
                    >
                      <Icon className="w-4 h-4 text-cyan-400 shrink-0" />
                      <span>{skill.name}</span>
                      {skill.level === "Advanced" && (
                        <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" title="Advanced Proficiency" />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
