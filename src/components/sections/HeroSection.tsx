"use client";

import React from "react";
import Link from "next/link";
import { siteConfig } from "@/data/siteConfig";
import { Button } from "@/components/ui/Button";
import { ArrowRight, Sparkles, Terminal } from "lucide-react";

export function HeroSection() {
  return (
    <section className="relative pt-12 pb-20 md:pt-20 md:pb-28 bg-gradient-to-b from-slate-50/60 to-white border-b border-slate-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        {/* Availability Pill */}
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 border border-blue-200 text-blue-800 text-xs font-medium mb-6">
          <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
          <span>{siteConfig.status.text} • {siteConfig.location}</span>
        </div>

        {/* Main Headline */}
        <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-slate-900 max-w-4xl mx-auto leading-tight mb-6">
          Building <span className="text-blue-600">Reliable Web Apps</span> &amp; Modern Digital Solutions.
        </h1>

        {/* Subtitle / Description */}
        <p className="text-lg sm:text-xl text-slate-600 max-w-2xl mx-auto mb-8 leading-relaxed font-normal">
          Hello, I&apos;m <strong className="text-slate-900 font-semibold">{siteConfig.author}</strong> — a full-stack engineer and digital creator based in {siteConfig.location}.
        </p>

        {/* Call to Actions */}
        <div className="flex flex-wrap items-center justify-center gap-3 mb-12">
          <Link href="/projects">
            <Button
              variant="primary"
              size="lg"
              icon={<ArrowRight className="w-4 h-4" />}
              iconPosition="right"
            >
              View My Projects
            </Button>
          </Link>
          <Link href="/contact">
            <Button
              variant="outline"
              size="lg"
              icon={<Sparkles className="w-4 h-4 text-blue-600" />}
            >
              Contact Me
            </Button>
          </Link>
        </div>

        {/* Floating Terminal Card */}
        <div className="max-w-2xl mx-auto rounded-2xl border border-slate-200 bg-slate-900 text-white p-5 text-left font-mono text-xs sm:text-sm shadow-xl">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-800 text-slate-400">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-rose-500" />
              <span className="w-3 h-3 rounded-full bg-amber-500" />
              <span className="w-3 h-3 rounded-full bg-emerald-500" />
              <span className="ml-2 text-xs text-slate-400 font-sans flex items-center gap-1">
                <Terminal className="w-3.5 h-3.5 text-blue-400" /> heyjohnry.config.ts
              </span>
            </div>
            <span className="text-[11px] text-blue-400 bg-blue-950 px-2 py-0.5 rounded border border-blue-800">
              {siteConfig.location}
            </span>
          </div>

          <div className="space-y-1 text-slate-300">
            <p>
              <span className="text-purple-400">const</span>{" "}
              <span className="text-blue-300">developer</span> = &#123;
            </p>
            <p className="pl-4">
              <span className="text-slate-400">name:</span>{" "}
              <span className="text-emerald-300">&quot;{siteConfig.author}&quot;</span>,
            </p>
            <p className="pl-4">
              <span className="text-slate-400">role:</span>{" "}
              <span className="text-emerald-300">&quot;Full-Stack Web Developer&quot;</span>,
            </p>
            <p className="pl-4">
              <span className="text-slate-400">email:</span>{" "}
              <span className="text-blue-300">&quot;{siteConfig.email}&quot;</span>,
            </p>
            <p className="pl-4">
              <span className="text-slate-400">phone:</span>{" "}
              <span className="text-blue-300">&quot;{siteConfig.phoneRaw}&quot;</span>,
            </p>
            <p className="pl-4">
              <span className="text-slate-400">location:</span>{" "}
              <span className="text-amber-300">&quot;{siteConfig.location}&quot;</span>
            </p>
            <p>&#125;;</p>
          </div>
        </div>
      </div>
    </section>
  );
}
