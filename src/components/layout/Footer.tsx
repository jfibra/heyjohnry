import React from "react";
import Link from "next/link";
import { siteConfig } from "@/data/siteConfig";
import { GithubIcon, LinkedinIcon } from "@/components/ui/Icons";
import { Mail, Phone, MapPin, ArrowUpRight, Sparkles, Wrench, Layers } from "lucide-react";

export function Footer() {
  const currentYear = new Date().getFullYear();

  const toolLinks = [
    { label: "QR Code Generator", href: "/tools/qr-code-generator" },
    { label: "Link Shortener", href: "/tools/link-shortener" },
    { label: "JSON Formatter", href: "/tools/json-formatter" },
    { label: "Image Compressor", href: "/tools/image-compressor" },
    { label: "Color Palette Generator", href: "/tools/color-palette-generator" },
    { label: "Password Generator", href: "/tools/password-generator" },
  ];

  const exploreLinks = [
    { label: "All Projects", href: "/projects" },
    { label: "Free Web Tools", href: "/tools" },
    { label: "Services", href: "/services" },
    { label: "About Johnry", href: "/about" },
    { label: "Technical Insights", href: "/news" },
    { label: "Start a Project", href: "/contact" },
  ];

  return (
    <footer className="relative bg-[#060910] border-t border-slate-800 text-slate-400 text-sm overflow-hidden">
      {/* Subtle top glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-3/4 h-[1px] bg-gradient-to-r from-transparent via-blue-500/50 to-transparent" />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-12 mb-16">
          {/* Brand Col */}
          <div className="lg:col-span-2 space-y-4">
            <Link href="/" className="inline-flex items-center gap-2 group">
              <span className="text-xl font-extrabold tracking-tight text-white group-hover:text-blue-400 transition-colors">
                HeyJohnry
              </span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-blue-950 text-blue-300 border border-blue-800 font-mono">
                studio
              </span>
            </Link>

            <p className="text-slate-400 text-sm leading-relaxed max-w-sm">
              <strong className="text-slate-200">I build things for the web.</strong> From modern SaaS platforms and high-speed web apps to free utilities for builders.
            </p>

            <div className="flex items-center gap-3 pt-2">
              <a
                href={siteConfig.links.github}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white hover:border-slate-700 transition-all"
                aria-label="GitHub"
              >
                <GithubIcon className="w-4 h-4" />
              </a>
              <a
                href={siteConfig.links.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-blue-400 hover:border-slate-700 transition-all"
                aria-label="LinkedIn"
              >
                <LinkedinIcon className="w-4 h-4" />
              </a>
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-950/60 border border-emerald-800/80 text-[11px] text-emerald-300 font-medium">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>Available for projects</span>
              </div>
            </div>
          </div>

          {/* Quick Tools Links */}
          <div>
            <div className="text-xs font-bold text-white uppercase tracking-wider mb-4 flex items-center gap-1.5">
              <Wrench className="w-3.5 h-3.5 text-blue-400" />
              <span>Popular Free Tools</span>
            </div>
            <ul className="space-y-2.5 text-xs">
              {toolLinks.map((t) => (
                <li key={t.href}>
                  <Link
                    href={t.href}
                    className="text-slate-400 hover:text-blue-400 transition-colors"
                  >
                    {t.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Studio Navigation */}
          <div>
            <div className="text-xs font-bold text-white uppercase tracking-wider mb-4 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-purple-400" />
              <span>Navigation</span>
            </div>
            <ul className="space-y-2.5 text-xs">
              {exploreLinks.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="text-slate-400 hover:text-white transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Direct Contact */}
          <div>
            <div className="text-xs font-bold text-white uppercase tracking-wider mb-4 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>Direct Contact</span>
            </div>
            <div className="space-y-3 text-xs">
              <a
                href={`mailto:${siteConfig.email}`}
                className="flex items-center gap-2 text-slate-300 hover:text-blue-400 transition-colors font-mono"
              >
                <Mail className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                <span>{siteConfig.email}</span>
              </a>
              <a
                href={`tel:${siteConfig.phoneRaw}`}
                className="flex items-center gap-2 text-slate-300 hover:text-blue-400 transition-colors font-mono"
              >
                <Phone className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                <span>{siteConfig.phone}</span>
              </a>
              <div className="flex items-center gap-2 text-slate-400">
                <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span>{siteConfig.location}</span>
              </div>
              <div className="pt-2">
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-1 text-xs font-bold text-blue-400 hover:text-blue-300"
                >
                  <span>Start a project inquiry</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 border-t border-slate-900 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            &copy; {currentYear} HeyJohnry. Engineered by Johnry Fibra.
          </div>
          <div className="flex items-center gap-4">
            <span className="font-mono text-[11px] text-slate-600">
              Next.js 16 • React 19 • Supabase
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
