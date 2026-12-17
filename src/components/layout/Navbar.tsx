"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { siteConfig } from "@/data/siteConfig";
import { toolsList } from "@/data/tools";
import { specializedServices } from "@/data/specializedServices";
import { SplitPillButton } from "@/components/ui/SplitPillButton";
import { SocialIcons } from "@/components/social/SocialIcons";
import {
  X,
  ChevronRight,
  ChevronDown,
  Mail,
  Phone,
  MapPin,
  Wrench,
  Sparkles,
} from "lucide-react";

const navLinks = [
  { label: "Home", href: "/" },
  { label: "About", href: "/about" },
  { label: "Projects", href: "/projects" },
  { label: "Services", href: "/services", hasServicesMenu: true },
  { label: "Tools", href: "/tools", hasToolsMenu: true },
  { label: "Insights", href: "/news" },
  { label: "Contact", href: "/contact" },
];

export function Navbar() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [infoDrawerOpen, setInfoDrawerOpen] = useState(false);
  const [mobileToolsExpanded, setMobileToolsExpanded] = useState(false);
  const [mobileServicesExpanded, setMobileServicesExpanded] = useState(false);
  // Closes the CSS-opened Services menu after a click or Escape, until the
  // pointer or keyboard focus leaves it.
  const [servicesMenuClosed, setServicesMenuClosed] = useState(false);
  const [desktopToolsOpen, setDesktopToolsOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Lock body scroll & handle Escape key when any drawer is open
  useEffect(() => {
    const isAnyOpen = mobileDrawerOpen || infoDrawerOpen;
    document.body.style.overflow = isAnyOpen ? "hidden" : "";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileDrawerOpen(false);
        setInfoDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileDrawerOpen, infoDrawerOpen]);

  // Close drawers on route change (state reset during render, not in an effect)
  const [lastPathname, setLastPathname] = useState(pathname);
  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    setMobileDrawerOpen(false);
    setInfoDrawerOpen(false);
    setDesktopToolsOpen(false);
  }

  const isRouteActive = (href: string) =>
    href === "/"
      ? pathname === "/"
      : pathname.startsWith(href) ||
        // /web-developer-cebu and /hire-filipino-web-developer are services too
        (href === "/services" && specializedServices.some((s) => s.route === pathname));

  return (
    <>
      <header
        className={`sticky top-0 z-50 transition-all duration-300 border-b ${scrolled
          ? "bg-[#0d0d0d]/95 backdrop-blur-xl border-white/10 shadow-[0_12px_35px_rgba(0,0,0,0.65)]"
          : "bg-[#111111]/90 backdrop-blur-md border-white/8"
          }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-20">
            {/* Brand Logo */}
            <Link href="/" className="flex items-center shrink-0 hover:opacity-90 transition-opacity">
              <Image
                src="/heyjohnry-logo.svg"
                alt="HeyJohnry"
                width={184}
                height={40}
                loading="eager"
                className="h-9 sm:h-10 w-auto"
              />
            </Link>

            {/* Desktop Center Nav (xl+) */}
            <nav
              aria-label="Main Navigation"
              className="hidden xl:flex items-center gap-1"
            >
              {navLinks.map((link) => {
                const active = isRouteActive(link.href);

                if (link.hasServicesMenu) {
                  // Opened with CSS (hover or keyboard focus), so the links are
                  // in the page's HTML for search engines as well.
                  return (
                    <div
                      key={link.href}
                      className="relative group/services"
                      onMouseLeave={() => setServicesMenuClosed(false)}
                      onBlur={(e) => {
                        if (!e.currentTarget.contains(e.relatedTarget)) setServicesMenuClosed(false);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") setServicesMenuClosed(true);
                      }}
                      onClick={() => setServicesMenuClosed(true)}
                    >
                      <Link
                        href={link.href}
                        className={`font-display text-[13px] font-semibold uppercase tracking-[0.12em] px-4 py-2 rounded-full transition-all duration-250 inline-flex items-center gap-1 ${active
                          ? "bg-[#e40a2d] text-white shadow-[0_6px_18px_rgba(228,10,45,0.35)]"
                          : "text-white/85 hover:text-[#e40a2d]"
                          }`}
                      >
                        <span>{link.label}</span>
                        <ChevronDown
                          aria-hidden="true"
                          className="w-3.5 h-3.5 transition-transform duration-200 group-hover/services:rotate-180 group-focus-within/services:rotate-180"
                        />
                      </Link>
                      <div
                        className={`absolute left-0 top-full pt-3 w-72 z-50 invisible opacity-0 translate-y-2 transition-all duration-200 ${servicesMenuClosed
                          ? ""
                          : "group-hover/services:visible group-hover/services:opacity-100 group-hover/services:translate-y-0 group-focus-within/services:visible group-focus-within/services:opacity-100 group-focus-within/services:translate-y-0"
                          }`}
                      >
                        <div className="rounded-2xl bg-[#141414] border border-white/12 shadow-2xl overflow-hidden py-2 divide-y divide-white/6">
                          {specializedServices.map((s) => (
                            <Link
                              key={s.route}
                              href={s.route}
                              className="block px-4 py-2.5 text-xs text-white/80 hover:text-white hover:bg-[#e40a2d]/15 hover:pl-5 transition-all"
                            >
                              {s.label}
                            </Link>
                          ))}
                          <Link
                            href="/services"
                            className="px-4 pt-3 pb-1.5 font-display text-xs font-semibold uppercase tracking-wider text-[#f52b47] hover:text-white transition-colors flex items-center gap-1"
                          >
                            <span>All Services</span>
                            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </Link>
                        </div>
                      </div>
                    </div>
                  );
                }

                if (link.hasToolsMenu) {
                  return (
                    <div
                      key={link.href}
                      className="relative"
                      onMouseEnter={() => setDesktopToolsOpen(true)}
                      onMouseLeave={() => setDesktopToolsOpen(false)}
                    >
                      <Link
                        href={link.href}
                        className={`font-display text-[13px] font-semibold uppercase tracking-[0.12em] px-4 py-2 rounded-full transition-all duration-250 inline-flex items-center gap-1 ${active
                          ? "bg-[#e40a2d] text-white shadow-[0_6px_18px_rgba(228,10,45,0.35)]"
                          : "text-white/85 hover:text-[#e40a2d]"
                          }`}
                      >
                        <span>{link.label}</span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform duration-200 ${desktopToolsOpen ? "rotate-180" : ""
                            }`}
                        />
                      </Link>

                      {/* Floating Dark Dropdown Menu */}
                      <AnimatePresence>
                        {desktopToolsOpen && (
                          <motion.div
                            initial={{ opacity: 0, y: 12 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: 8 }}
                            transition={{ duration: 0.2 }}
                            className="absolute left-0 top-full pt-3 w-72 z-50"
                          >
                            <div className="rounded-2xl bg-[#141414] border border-white/12 shadow-2xl overflow-hidden py-2">
                              <div className="px-4 py-2 border-b border-white/8 flex items-center justify-between">
                                <span className="font-display text-[11px] uppercase tracking-[0.18em] text-[#f52b47]">
                                  10 Free Web Tools
                                </span>
                                <Wrench className="w-3.5 h-3.5 text-[#e40a2d]" />
                              </div>
                              <div className="max-h-72 overflow-y-auto divide-y divide-white/6">
                                {toolsList.slice(0, 6).map((tool) => (
                                  <Link
                                    key={tool.id}
                                    href={`/tools/${tool.slug}`}
                                    className="block px-4 py-2.5 text-xs text-white/80 hover:text-white hover:bg-[#e40a2d]/15 hover:pl-5 transition-all"
                                  >
                                    {tool.name}
                                  </Link>
                                ))}
                              </div>
                              <div className="px-4 pt-2 pb-1 border-t border-white/8">
                                <Link
                                  href="/tools"
                                  className="font-display text-xs font-semibold uppercase tracking-wider text-[#f52b47] hover:text-white transition-colors inline-flex items-center gap-1"
                                >
                                  <span>View All 10 Tools</span>
                                  <ChevronRight className="w-3.5 h-3.5" />
                                </Link>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                }

                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`font-display text-[13px] font-semibold uppercase tracking-[0.12em] px-4 py-2 rounded-full transition-all duration-250 ${active
                      ? "bg-[#e40a2d] text-white shadow-[0_6px_18px_rgba(228,10,45,0.35)]"
                      : "text-white/85 hover:text-[#e40a2d]"
                      }`}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </nav>

            {/* Right Actions */}
            <div className="flex items-center gap-3">
              {/* Desktop Off-Canvas Info Drawer Button */}
              <button
                type="button"
                onClick={() => setInfoDrawerOpen(true)}
                aria-label="Open Studio Info Drawer"
                className="hidden md:flex w-11 h-11 rounded-full bg-[#191919] border border-white/12 hover:border-[#e40a2d] items-center justify-center flex-col gap-1.5 group transition-colors cursor-pointer"
              >
                <span className="w-4 h-[2px] bg-white group-hover:bg-[#e40a2d] transition-colors" />
                <span className="w-5 h-[2px] bg-white group-hover:bg-[#e40a2d] transition-colors" />
                <span className="w-3 h-[2px] bg-white group-hover:bg-[#e40a2d] transition-colors" />
              </button>

              {/* Tablet & Desktop Split-Pill CTA */}
              <div className="hidden md:block">
                <SplitPillButton label="Let's Start" href="/contact" size="sm" />
              </div>

              {/* Tablet & Mobile Crimson Square Hamburger Button (< xl) */}
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="Open navigation menu"
                aria-expanded={mobileDrawerOpen}
                className="xl:hidden w-11 h-11 rounded-[6px] bg-[#e40a2d] hover:bg-[#c90827] text-white flex flex-col items-center justify-center gap-1.5 shadow-[0_6px_18px_rgba(228,10,45,0.4)] transition-transform active:scale-95 cursor-pointer"
              >
                <span className="w-5 h-[2px] bg-white rounded-full" />
                <span className="w-5 h-[2px] bg-white rounded-full" />
                <span className="w-3.5 h-[2px] bg-white rounded-full self-end mr-3" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* ===================================================================== */}
      {/* TABLET & MOBILE LEFT-SLIDING BURGER SIDE-NAVIGATION DRAWER            */}
      {/* ===================================================================== */}
      <AnimatePresence>
        {mobileDrawerOpen && (
          <div className="fixed inset-0 z-[100] xl:hidden">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35 }}
              onClick={() => setMobileDrawerOpen(false)}
              className="absolute inset-0 bg-black/75 backdrop-blur-sm"
            />

            {/* Left Sliding Obsidian Drawer */}
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              aria-label="Mobile Side Navigation"
              className="relative z-10 h-full w-[300px] sm:w-[340px] max-w-[85vw] bg-[#0d0d0d] border-r border-white/10 shadow-2xl flex flex-col overflow-y-auto"
            >
              {/* Top Crimson Accent Line */}
              <div className="h-1 w-full bg-[#e40a2d] shrink-0" />

              {/* Drawer Header */}
              <div className="px-6 py-5 flex items-center justify-between border-b border-white/10">
                <Link
                  href="/"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="flex items-center"
                >
                  <Image
                    src="/heyjohnry-logo.svg"
                    alt="HeyJohnry"
                    width={184}
                    height={40}
                    className="h-8 w-auto"
                  />
                </Link>

                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Close navigation menu"
                  className="w-9 h-9 rounded-full bg-[#191919] border border-white/10 text-white hover:bg-[#e40a2d] hover:border-[#e40a2d] hover:rotate-90 flex items-center justify-center transition-all duration-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Navigation Links */}
              <nav className="px-6 py-4 flex-1 divide-y divide-white/10">
                {navLinks.map((link, idx) => {
                  const active = isRouteActive(link.href);

                  return (
                    <motion.div
                      key={link.href}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{
                        delay: 0.08 + idx * 0.045,
                        duration: 0.35,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      className="py-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Link
                          href={link.href}
                          onClick={() => setMobileDrawerOpen(false)}
                          className={`font-display text-base font-semibold uppercase tracking-[0.12em] flex items-center gap-2.5 transition-colors ${active
                            ? "text-[#e40a2d]"
                            : "text-white hover:text-[#e40a2d]"
                            }`}
                        >
                          {active && (
                            <span className="w-1.5 h-1.5 rounded-full bg-[#e40a2d]" />
                          )}
                          <span>{link.label}</span>
                        </Link>

                        {link.hasServicesMenu && (
                          <button
                            type="button"
                            onClick={() => setMobileServicesExpanded((prev) => !prev)}
                            aria-label="Toggle services submenu"
                            aria-expanded={mobileServicesExpanded}
                            className="w-7 h-7 rounded-[4px] bg-[#e40a2d] text-white flex items-center justify-center cursor-pointer transition-transform"
                          >
                            <ChevronRight
                              className={`w-4 h-4 transition-transform duration-300 ${mobileServicesExpanded ? "rotate-90" : ""}`}
                            />
                          </button>
                        )}

                        {link.hasToolsMenu && (
                          <button
                            type="button"
                            onClick={() =>
                              setMobileToolsExpanded((prev) => !prev)
                            }
                            aria-label="Toggle tools submenu"
                            className="w-7 h-7 rounded-[4px] bg-[#e40a2d] text-white flex items-center justify-center cursor-pointer transition-transform"
                          >
                            <ChevronRight
                              className={`w-4 h-4 transition-transform duration-300 ${mobileToolsExpanded ? "rotate-90" : ""
                                }`}
                            />
                          </button>
                        )}
                      </div>

                      {/* Expandable Services Submenu */}
                      {link.hasServicesMenu && mobileServicesExpanded && (
                        <div className="mt-2.5 pl-4 border-l border-[#e40a2d]/50 space-y-2 pb-1">
                          {specializedServices.map((s) => (
                            <Link
                              key={s.route}
                              href={s.route}
                              onClick={() => setMobileDrawerOpen(false)}
                              className="block text-xs text-[#b8bdc0] hover:text-[#e40a2d] transition-colors py-0.5"
                            >
                              {s.label}
                            </Link>
                          ))}
                        </div>
                      )}

                      {/* Expandable Tools Submenu */}
                      <AnimatePresence initial={false}>
                        {link.hasToolsMenu && mobileToolsExpanded && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.3 }}
                            className="overflow-hidden"
                          >
                            <div className="mt-2.5 pl-4 border-l border-[#e40a2d]/50 space-y-2 pb-1">
                              {toolsList.map((tool) => (
                                <Link
                                  key={tool.id}
                                  href={`/tools/${tool.slug}`}
                                  onClick={() => setMobileDrawerOpen(false)}
                                  className="block text-xs text-[#b8bdc0] hover:text-[#e40a2d] transition-colors py-0.5"
                                >
                                  {tool.name}
                                </Link>
                              ))}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  );
                })}
              </nav>

              {/* Drawer Contact Info & Socials */}
              <div className="px-6 py-6 border-t border-white/10 space-y-4 bg-[#111111]">
                <div className="space-y-3">
                  <a
                    href={`mailto:${siteConfig.email}`}
                    className="flex items-center gap-3 text-xs text-white/85 hover:text-[#e40a2d] transition-colors"
                  >
                    <span className="w-8 h-8 rounded-full bg-[#e40a2d] text-white flex items-center justify-center shrink-0">
                      <Mail className="w-3.5 h-3.5" />
                    </span>
                    <span className="truncate">{siteConfig.email}</span>
                  </a>
                  <a
                    href={siteConfig.links.phone}
                    className="flex items-center gap-3 text-xs text-white/85 hover:text-[#e40a2d] transition-colors"
                  >
                    <span className="w-8 h-8 rounded-full bg-[#e40a2d] text-white flex items-center justify-center shrink-0">
                      <Phone className="w-3.5 h-3.5" />
                    </span>
                    <span>{siteConfig.phone}</span>
                  </a>
                </div>

                {/* Social profiles (src/config/social.ts) */}
                <SocialIcons variant="compact" className="pt-2" />

                <div className="pt-2">
                  <SplitPillButton
                    label="Hire Me Now"
                    href="/contact"
                    size="sm"
                    onClick={() => setMobileDrawerOpen(false)}
                  />
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* ===================================================================== */}
      {/* DESKTOP OFF-CANVAS STUDIO INFO DRAWER (RIGHT SLIDE-OVER)              */}
      {/* ===================================================================== */}
      <AnimatePresence>
        {infoDrawerOpen && (
          <div className="fixed inset-0 z-[100]">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              onClick={() => setInfoDrawerOpen(false)}
              className="absolute inset-0 bg-black/75 backdrop-blur-sm"
            />

            <motion.aside
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              aria-label="Studio Information Drawer"
              className="fixed right-0 top-0 bottom-0 z-10 w-[360px] max-w-[90vw] bg-[#0d0d0d] border-l border-white/10 shadow-2xl flex flex-col overflow-y-auto"
            >
              <div className="h-1 w-full bg-[#e40a2d] shrink-0" />
              <div className="p-7 flex-1 space-y-7">
                <div className="flex items-center justify-between">
                  <span className="font-display text-2xl font-bold uppercase tracking-wider text-white">
                    HEY<span className="text-[#e40a2d]">JOHNRY</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setInfoDrawerOpen(false)}
                    aria-label="Close studio info"
                    className="w-9 h-9 rounded-full bg-[#191919] border border-white/10 text-white hover:bg-[#e40a2d] hover:rotate-90 flex items-center justify-center transition-all duration-300 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Portrait & Bio */}
                <div className="flex items-center gap-4 p-4 rounded-2xl bg-[#141414] border border-white/8">
                  <div className="relative w-16 h-16 rounded-full overflow-hidden border-2 border-[#e40a2d] shrink-0">
                    <Image
                      src="/images/johnry-fibra-avatar.jpg"
                      alt={siteConfig.author}
                      fill
                      className="object-cover"
                      sizes="64px"
                    />
                  </div>
                  <div>
                    <div className="font-display text-lg font-bold uppercase text-white">
                      {siteConfig.author}
                    </div>
                    <div className="text-xs text-[#f52b47] font-semibold uppercase tracking-wider">
                      Full-Stack Developer
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className="font-display text-sm font-bold uppercase tracking-[0.16em] text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#e40a2d]" />
                    <span>About Studio</span>
                  </h3>
                  <p className="text-sm text-[#878c8f] leading-relaxed">
                    {siteConfig.description}
                  </p>
                </div>

                <div className="space-y-3 pt-2 border-t border-white/10">
                  <h3 className="font-display text-sm font-bold uppercase tracking-[0.16em] text-white">
                    Contact Info
                  </h3>
                  <a
                    href={`mailto:${siteConfig.email}`}
                    className="flex items-center gap-3 text-sm text-white/85 hover:text-[#e40a2d] transition-colors"
                  >
                    <span className="w-9 h-9 rounded-full bg-[#191919] border border-white/10 text-[#e40a2d] flex items-center justify-center shrink-0">
                      <Mail className="w-4 h-4" />
                    </span>
                    <span>{siteConfig.email}</span>
                  </a>
                  <a
                    href={siteConfig.links.phone}
                    className="flex items-center gap-3 text-sm text-white/85 hover:text-[#e40a2d] transition-colors"
                  >
                    <span className="w-9 h-9 rounded-full bg-[#191919] border border-white/10 text-[#e40a2d] flex items-center justify-center shrink-0">
                      <Phone className="w-4 h-4" />
                    </span>
                    <span>{siteConfig.phone}</span>
                  </a>
                  <div className="flex items-center gap-3 text-sm text-[#878c8f]">
                    <span className="w-9 h-9 rounded-full bg-[#191919] border border-white/10 text-[#e40a2d] flex items-center justify-center shrink-0">
                      <MapPin className="w-4 h-4" />
                    </span>
                    <span>{siteConfig.location}</span>
                  </div>
                </div>

                <div className="space-y-3 pt-2 border-t border-white/10">
                  <h3 className="font-display text-sm font-bold uppercase tracking-[0.16em] text-white">
                    Follow HeyJohnry
                  </h3>
                  <SocialIcons variant="compact" />
                </div>

                <div className="pt-4 border-t border-white/10">
                  <SplitPillButton
                    label="Start a Project"
                    href="/contact"
                    onClick={() => setInfoDrawerOpen(false)}
                  />
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
