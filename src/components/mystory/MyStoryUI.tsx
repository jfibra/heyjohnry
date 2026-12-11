"use client";

import React from "react";
import { siteConfig } from "@/data/siteConfig";
import { GithubIcon, LinkedinIcon } from "@/components/ui/Icons";
import { Mail, Phone, Globe, ArrowUpRight, Wrench } from "lucide-react";
import Link from "next/link";

export { SplitPillButton } from "@/components/ui/SplitPillButton";
export { SectionTitle } from "@/components/ui/SectionTitle";
export { PageBanner } from "@/components/ui/PageBanner";

export function FollowUsStrip() {
  const channels = [
    {
      name: "GITHUB",
      href: siteConfig.links.github,
      external: true,
      icon: <GithubIcon className="w-6 h-6" />,
    },
    {
      name: "LINKEDIN",
      href: siteConfig.links.linkedin,
      external: true,
      icon: <LinkedinIcon className="w-6 h-6" />,
    },
    {
      name: "EMAIL",
      href: siteConfig.links.email,
      external: false,
      icon: <Mail className="w-6 h-6" />,
    },
    {
      name: "PHONE",
      href: siteConfig.links.phone,
      external: false,
      icon: <Phone className="w-6 h-6" />,
    },
    {
      name: "PROJECTS",
      href: "/projects",
      external: false,
      icon: <Globe className="w-6 h-6" />,
    },
    {
      name: "FREE TOOLS",
      href: "/tools",
      external: false,
      icon: <Wrench className="w-6 h-6" />,
    },
  ];

  return (
    <section className="relative bg-[#0d0d0d] border-t border-white/10 py-14 sm:py-16 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center gap-2.5 mb-2">
            <span className="w-8 h-[2px] bg-[#e40a2d]" />
            <span className="font-display text-xs font-semibold uppercase tracking-[0.22em] text-[#f52b47]">
              CONNECT WITH ME
            </span>
            <span className="w-8 h-[2px] bg-[#e40a2d]" />
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-tight text-white">
            FOLLOW &amp; REACH OUT
          </h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 sm:gap-6">
          {channels.map((ch) => {
            const inner = (
              <div className="group flex flex-col items-center justify-center gap-3 p-6 rounded-full aspect-square max-w-[160px] mx-auto w-full bg-[#141414] border border-white/10 hover:border-[#e40a2d] hover:bg-[#191919] transition-all duration-300 hover:-translate-y-1.5 shadow-lg">
                <span className="text-white/80 group-hover:text-[#e40a2d] transition-colors">
                  {ch.icon}
                </span>
                <span className="font-display text-xs sm:text-sm font-semibold uppercase tracking-[0.14em] text-white flex items-center gap-1">
                  {ch.name}
                  <ArrowUpRight className="w-3 h-3 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 text-[#e40a2d] transition-all" />
                </span>
              </div>
            );

            if (ch.external) {
              return (
                <a
                  key={ch.name}
                  href={ch.href}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {inner}
                </a>
              );
            }
            if (ch.href.startsWith("mailto:") || ch.href.startsWith("tel:")) {
              return (
                <a key={ch.name} href={ch.href}>
                  {inner}
                </a>
              );
            }
            return (
              <Link key={ch.name} href={ch.href}>
                {inner}
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
