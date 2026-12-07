"use client";

import React, { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { MessageSquare, X, Send, Mail, Phone, ArrowUpRight } from "lucide-react";
import { siteConfig } from "@/data/siteConfig";

export function CustomCursorAndUtils() {
  const [scrollProgress, setScrollProgress] = useState(0);
  const [showBackTop, setShowBackTop] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);

  // Desktop custom dual-ring cursor refs
  const ringRef = useRef<HTMLDivElement | null>(null);
  const dotRef = useRef<HTMLDivElement | null>(null);
  const [isPointerFine, setIsPointerFine] = useState(false);
  const [isHoveringLink, setIsHoveringLink] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(pointer: fine)");
    setIsPointerFine(mq.matches);

    const handleScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? Math.min((scrollTop / docHeight) * 100, 100) : 0;
      setScrollProgress(pct);
      setShowBackTop(scrollTop > 260);
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (!isPointerFine) return;

    const onMove = (e: MouseEvent) => {
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0) translate(-50%, -50%)`;
      }
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0) translate(-50%, -50%)`;
      }
    };

    const onOver = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("a, button, input, textarea, select, [role='button']")) {
        setIsHoveringLink(true);
      } else {
        setIsHoveringLink(false);
      }
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("mouseover", onOver, { passive: true });
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseover", onOver);
    };
  }, [isPointerFine]);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <>
      {/* Desktop Dual-Ring Crimson Custom Cursor */}
      {isPointerFine && (
        <>
          <div
            ref={ringRef}
            aria-hidden="true"
            className={`fixed top-0 left-0 z-[9999] pointer-events-none rounded-full border border-[#e40a2d]/80 transition-[width,height,background-color,opacity] duration-200 hidden lg:block ${
              isHoveringLink
                ? "w-11 h-11 bg-[#e40a2d]/15 border-[#e40a2d]"
                : "w-7 h-7 bg-transparent"
            }`}
            style={{ transform: "translate3d(-100px, -100px, 0)" }}
          />
          <div
            ref={dotRef}
            aria-hidden="true"
            className={`fixed top-0 left-0 z-[9999] pointer-events-none rounded-full bg-[#e40a2d] transition-[width,height] duration-150 hidden lg:block ${
              isHoveringLink ? "w-1.5 h-1.5" : "w-2 h-2"
            }`}
            style={{ transform: "translate3d(-100px, -100px, 0)" }}
          />
        </>
      )}

      {/* Right-Edge Vertical Rotated GO BACK TOP Button with Crimson Progress Bar */}
      <AnimatePresence>
        {showBackTop && (
          <motion.button
            type="button"
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            transition={{ duration: 0.3 }}
            onClick={scrollToTop}
            aria-label="Go back to top"
            className="fixed right-3 sm:right-5 bottom-8 z-40 hidden sm:flex flex-col items-center gap-3 cursor-pointer group"
          >
            <span
              className="font-display text-[11px] font-semibold uppercase tracking-[0.22em] text-white/80 group-hover:text-[#e40a2d] transition-colors"
              style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
            >
              GO BACK TOP
            </span>
            <span className="w-[2px] h-16 bg-white/15 rounded-full overflow-hidden relative">
              <span
                className="absolute bottom-0 left-0 w-full bg-[#e40a2d] rounded-full transition-all duration-150"
                style={{ height: `${Math.max(10, scrollProgress)}%` }}
              />
            </span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Bottom-Left Fixed Crimson Quick-Contact Button & Slide-Up Popup */}
      <div className="fixed left-4 sm:left-6 bottom-5 z-40">
        <AnimatePresence>
          {chatOpen && (
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.94 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="mb-3 w-72 sm:w-80 rounded-2xl bg-[#141414] border border-white/12 shadow-2xl overflow-hidden"
            >
              <div className="bg-[#e40a2d] px-4 py-3 flex items-center justify-between">
                <div>
                  <div className="font-display text-sm font-bold uppercase tracking-wider text-white">
                    Let&apos;s Talk
                  </div>
                  <div className="text-[11px] text-white/85">
                    {siteConfig.author} • {siteConfig.location}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setChatOpen(false)}
                  aria-label="Close quick contact"
                  className="w-7 h-7 rounded-full bg-black/20 hover:bg-black/35 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 space-y-3">
                <p className="text-xs text-[#b8bdc0] leading-relaxed">
                  Have a web app, SaaS, or custom tool in mind? Reach out directly or open the full project brief.
                </p>

                <a
                  href={`mailto:${siteConfig.email}`}
                  className="flex items-center gap-3 p-2.5 rounded-xl bg-[#191919] border border-white/8 hover:border-[#e40a2d]/60 transition-colors"
                >
                  <span className="w-8 h-8 rounded-full bg-[#e40a2d] text-white flex items-center justify-center shrink-0">
                    <Mail className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase tracking-wider text-[#878c8f]">
                      Email
                    </div>
                    <div className="text-xs font-semibold text-white truncate">
                      {siteConfig.email}
                    </div>
                  </div>
                </a>

                <a
                  href={`tel:${siteConfig.phoneRaw}`}
                  className="flex items-center gap-3 p-2.5 rounded-xl bg-[#191919] border border-white/8 hover:border-[#e40a2d]/60 transition-colors"
                >
                  <span className="w-8 h-8 rounded-full bg-[#e40a2d] text-white flex items-center justify-center shrink-0">
                    <Phone className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase tracking-wider text-[#878c8f]">
                      Phone / WhatsApp
                    </div>
                    <div className="text-xs font-semibold text-white truncate">
                      {siteConfig.phone}
                    </div>
                  </div>
                </a>

                <Link
                  href="/contact"
                  onClick={() => setChatOpen(false)}
                  className="w-full mt-1 py-2.5 px-4 rounded-xl bg-[#e40a2d] hover:bg-white hover:text-[#0d0d0d] text-white font-display text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Start Project Inquiry</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <button
          type="button"
          onClick={() => setChatOpen((prev) => !prev)}
          aria-label="Toggle quick contact"
          className="w-11 h-11 rounded-[6px] bg-[#e40a2d] text-white flex items-center justify-center shadow-[0_0_0_6px_rgba(228,10,45,0.22)] hover:scale-105 transition-transform cursor-pointer animate-crimson-ripple"
        >
          {chatOpen ? (
            <X className="w-5 h-5" />
          ) : (
            <MessageSquare className="w-5 h-5" />
          )}
        </button>
      </div>
    </>
  );
}
