import React from "react";
import Link from "next/link";
import Image from "next/image";
import { siteConfig } from "@/data/siteConfig";
import { SocialIcons } from "@/components/social/SocialIcons";
import { CONTACT } from "@/config/social";
import { specializedServices } from "@/data/specializedServices";
import { Mail, Phone, MapPin, ArrowUpRight } from "lucide-react";

export function Footer() {
  const currentYear = new Date().getFullYear();

  const navLinks = [
    { label: "Home", href: "/" },
    { label: "About", href: "/about" },
    { label: "Projects", href: "/projects" },
    { label: "Free Tools", href: "/tools" },
    { label: "Services", href: "/services" },
    { label: "Blog", href: "/news" },
    { label: "Contact", href: "/contact" },
  ];

  const popularTools = [
    { label: "QR Code Generator", href: "/tools/qr-code-generator" },
    { label: "Link Shortener", href: "/tools/link-shortener" },
    { label: "JSON Formatter", href: "/tools/json-formatter" },
    { label: "Image Compressor", href: "/tools/image-compressor" },
    { label: "Color Palette Generator", href: "/tools/color-palette-generator" },
    { label: "Password Generator", href: "/tools/password-generator" },
  ];

  return (
    <>
      <footer className="relative bg-[#0d0d0d] mystory-grain border-t border-white/10 text-[#878c8f] overflow-hidden">
        {/* Branded backdrop (pure CSS, no image request): a faint grid that
            fades out from the top, like the blog covers, under the red glows. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 select-none footer-grid" />

        {/* Corner Crimson Radial Glows */}
        <div className="mystory-glow-tl opacity-65" />
        <div className="mystory-glow-tr opacity-65" />

        {/* Subtle Concentric Arc Motif */}
        <div className="pointer-events-none absolute -top-48 left-1/2 -translate-x-1/2 w-[700px] h-[700px] rounded-full border border-white/[0.04]" />
        <div className="pointer-events-none absolute -top-64 left-1/2 -translate-x-1/2 w-[920px] h-[920px] rounded-full border border-white/[0.025]" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-10">
          {/* Centered Brand Logo Flanked by Hairline Dividers */}
          <div className="flex items-center gap-6 mb-8">
            <div className="flex-1 h-px bg-white/12" />
            <Link
              href="/"
              className="shrink-0 hover:opacity-90 transition-opacity"
            >
              <Image
                src="/heyjohnry-logo.svg"
                alt="HeyJohnry"
                width={184}
                height={40}
                className="h-10 sm:h-12 w-auto"
              />
            </Link>
            <div className="flex-1 h-px bg-white/12" />
          </div>

          {/* Primary Footer Navigation Bar (Always Prominent & Visible) */}
          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center justify-center gap-x-6 sm:gap-x-9 gap-y-3 py-5 mb-10 border-y border-white/10 bg-[#141414]/60 rounded-2xl px-4"
          >
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="font-display text-sm sm:text-base font-semibold uppercase tracking-[0.14em] text-white hover:text-[#e40a2d] transition-colors flex items-center gap-1.5 group"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#e40a2d] opacity-75 group-hover:opacity-100" />
                <span>{link.label}</span>
              </Link>
            ))}
          </nav>

          {/* 3-Column Footer Grid: Contact Cards + Popular Tools */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
            <a
              href={`mailto:${CONTACT.email}`}
              className="mystory-bracket-left p-4 flex items-center gap-4 group"
            >
              <span className="w-11 h-11 rounded-full bg-[#e40a2d] text-white flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <Mail className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <div className="font-display text-[11px] uppercase tracking-[0.15em] text-[#f52b47]">
                  Write Email
                </div>
                <div className="text-sm font-bold text-white group-hover:text-[#e40a2d] transition-colors truncate">
                  {CONTACT.email}
                </div>
              </div>
            </a>

            <div className="mystory-bracket-left p-4 flex items-center gap-4">
              <span className="w-11 h-11 rounded-full bg-[#e40a2d] text-white flex items-center justify-center shrink-0">
                <Phone className="w-4 h-4" />
              </span>
              <div>
                <div className="font-display text-[11px] uppercase tracking-[0.15em] text-[#f52b47]">
                  Call / WhatsApp
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <a href={CONTACT.phoneHref} className="text-sm font-bold text-white hover:text-[#e40a2d] transition-colors">
                    {CONTACT.phoneDisplay}
                  </a>
                  <a
                    href={CONTACT.whatsapp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-display text-[11px] uppercase tracking-wider text-white/70 hover:text-[#e40a2d] underline underline-offset-2 transition-colors"
                  >
                    WhatsApp
                  </a>
                </div>
              </div>
            </div>

            <div className="mystory-bracket-left p-4 flex items-center gap-4">
              <span className="w-11 h-11 rounded-full bg-[#e40a2d] text-white flex items-center justify-center shrink-0">
                <MapPin className="w-4 h-4" />
              </span>
              <div>
                <div className="font-display text-[11px] uppercase tracking-[0.15em] text-[#f52b47]">
                  Studio Base
                </div>
                <div className="text-sm font-bold text-white">
                  {siteConfig.location}
                </div>
              </div>
            </div>
          </div>

          {/* Follow HeyJohnry: every profile from src/config/social.ts */}
          <div className="mb-10 flex flex-col items-center gap-4">
            <h2 className="font-display text-sm font-semibold uppercase tracking-[0.2em] text-white">
              Follow <span className="text-[#f52b47]">HeyJohnry</span>
            </h2>
            <SocialIcons variant="footer" className="justify-center" />
            <p className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-[#b4b8bb]">
              <a href={`mailto:${CONTACT.email}`} className="hover:text-[#e40a2d] transition-colors">
                {CONTACT.email}
              </a>
              <span aria-hidden="true" className="text-white/20">·</span>
              <a href={CONTACT.phoneHref} className="hover:text-[#e40a2d] transition-colors">
                {CONTACT.phoneDisplay}
              </a>
              <span aria-hidden="true" className="text-white/20">·</span>
              <a href={CONTACT.whatsapp} target="_blank" rel="noopener noreferrer" className="hover:text-[#e40a2d] transition-colors">
                WhatsApp
              </a>
            </p>
          </div>

          {/* Specialized Services Row */}
          <nav aria-label="Specialized services" className="mb-4 flex flex-wrap items-center justify-center gap-2.5">
            <span className="font-display text-xs uppercase tracking-[0.18em] text-[#f52b47] mr-2">
              Services:
            </span>
            {specializedServices.map((s) => (
              <Link
                key={s.route}
                href={s.route}
                className="px-3.5 py-1.5 rounded-full bg-[#141414] border border-white/10 hover:border-[#e40a2d] text-xs text-white/85 hover:text-white transition-colors inline-flex items-center gap-1"
              >
                <span>{s.label}</span>
                <ArrowUpRight className="w-3 h-3 text-[#e40a2d]" />
              </Link>
            ))}
          </nav>

          {/* Popular Free Tools Row */}
          <div className="mb-8 flex flex-wrap items-center justify-center gap-2.5">
            <span className="font-display text-xs uppercase tracking-[0.18em] text-[#f52b47] mr-2">
              Free Tools:
            </span>
            {popularTools.map((tool) => (
              <Link
                key={tool.href}
                href={tool.href}
                className="px-3.5 py-1.5 rounded-full bg-[#141414] border border-white/10 hover:border-[#e40a2d] text-xs text-white/85 hover:text-white transition-colors inline-flex items-center gap-1"
              >
                <span>{tool.label}</span>
                <ArrowUpRight className="w-3 h-3 text-[#e40a2d]" />
              </Link>
            ))}
          </div>

          {/* Bottom Copyright Bar */}
          <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#b4b8bb]">
            <p>
              &copy; {currentYear}{" "}
              <span className="text-white font-semibold">HeyJohnry</span> —{" "}
              {siteConfig.author}. All Rights Reserved.
            </p>
            <div className="flex items-center gap-6 font-display uppercase tracking-wider">
              <Link
                href="/tools"
                className="text-white/80 hover:text-[#e40a2d] transition-colors"
              >
                Tools Directory
              </Link>
              <Link
                href="/projects"
                className="text-white/80 hover:text-[#e40a2d] transition-colors"
              >
                Projects
              </Link>
              <Link
                href="/privacy"
                className="text-white/80 hover:text-[#e40a2d] transition-colors"
              >
                Privacy
              </Link>
              <Link
                href="/contact"
                data-track="hire_me_click"
                className="text-[#e40a2d] hover:text-white transition-colors"
              >
                Hire Me
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
