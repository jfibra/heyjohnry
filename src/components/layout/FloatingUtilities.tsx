"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { MessageSquare, X, Mail, Phone, ArrowUpRight, Send } from "lucide-react";
import { siteConfig } from "@/data/siteConfig";

export function FloatingUtilities() {
  const [scrollProgress, setScrollProgress] = useState(0);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [cursorPos, setCursorPos] = useState({ x: -100, y: -100 });
  const [cursorHover, setCursorHover] = useState(false);
  const [cursorPressed, setCursorPressed] = useState(false);
  const [isFinePointer, setIsFinePointer] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(pointer: fine)");
    setIsFinePointer(mq.matches);

    const handleScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? Math.min((scrollTop / docHeight) * 100, 100) : 0;
      setScrollProgress(pct);
      setShowBackToTop(scrollTop > 320);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (!isFinePointer) return;

    const onMove = (e: MouseEvent) => {
      setCursorPos({ x: e.clientX, y: e.clientY });
      const target = e.target as HTMLElement | null;
      const interactive = target?.closest("a, button, input, textarea, select, [role='button']");
      setCursorHover(Boolean(interactive));
    };

    const onDown = () => setCursorPressed(true);
    const onUp = () => setCursorPressed(false);

    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("mousedown", onDown);
    window.addEventListener("mouseup", onUp);

    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("mouseup", onUp);
    };
  }, [isFinePointer]);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <>
      {/* Dual-Ring Crimson Custom Cursor (Desktop Fine-Pointer Only) */}
      {isFinePointer && (
        <div className="pointer-events-none fixed inset-0 z-[9999] hidden lg:block">
          <div
            className="fixed top-0 left-0 rounded-full border border-[#e40a2d] transition-[width,height,background-color,opacity] duration-150 ease-out"
            style={{
              width: cursorHover ? 42 : 28,
              height: cursorHover ? 42 : 28,
              backgroundColor: cursorHover ? "rgba(228, 10, 45, 0.12)" : "transparent",
              transform: `translate3d(${cursorPos.x - (cursorHover ? 21 : 14)}px, ${cursorPos.y - (cursorHover ? 21 : 14)}px, 0) scale(${cursorPressed ? 0.85 : 1})`,
              opacity: cursorPos.x < 0 ? 0 : 0.85,
            }}
          />
          <div
            className="fixed top-0 left-0 w-2 h-2 rounded-full bg-[#e40a2d]"
            style={{
              transform: `translate3d(${cursorPos.x - 4}px, ${cursorPos.y - 4}px, 0)`,
              opacity: cursorPos.x < 0 ? 0 : 1,
            }}
          />
        </div>
      )}

      {/* Right-Edge Vertical "GO BACK TOP" Progress Button */}
      <AnimatePresence>
        {showBackToTop && (
          <motion.button
            type="button"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            transition={{ duration: 0.25 }}
            onClick={scrollToTop}
            aria-label="Scroll back to top"
            className="fixed right-3 sm:right-5 bottom-8 z-40 hidden sm:flex flex-col items-center gap-3 cursor-pointer group"
          >
            <span
              className="font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-white/75 group-hover:text-[#e40a2d] transition-colors"
              style={{ writingMode: "vertical-rl" }}
            >
              GO BACK TOP
            </span>
            <div className="w-[3px] h-16 rounded-full bg-white/15 overflow-hidden relative">
              <div
                className="w-full bg-[#e40a2d] rounded-full transition-all duration-100"
                style={{ height: `${scrollProgress}%` }}
              />
            </div>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Bottom-Left Crimson Quick Contact Widget */}
      <div className="fixed left-4 sm:left-6 bottom-5 z-40">
        <AnimatePresence>
          {chatOpen && (
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 18, scale: 0.95 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="mb-3 w-[290px] sm:w-[320px] rounded-2xl bg-[#141414] border border-white/12 shadow-2xl overflow-hidden"
            >
              <div className="bg-[#e40a2d] px-5 py-4 flex items-center justify-between">
                <div>
                  <div className="font-display text-sm font-bold uppercase tracking-wider text-white">
                    Let&apos;s Talk — HeyJohnry
                  </div>
                  <div className="text-[11px] text-white/85">
                    Typically replies within 2–4 hours
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setChatOpen(false)}
                  className="p-1 rounded-lg text-white/80 hover:text-white hover:bg-black/20 transition-colors cursor-pointer"
                  aria-label="Close quick contact"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-3">
                <p className="text-xs text-[#878c8f] leading-relaxed">
                  Have a web app, SaaS product, or custom tool in mind? Reach out directly or submit a quick inquiry.
                </p>

                <a
                  href={`mailto:${siteConfig.email}`}
                  className="flex items-center gap-3 p-2.5 rounded-xl bg-[#191919] border border-white/[0.07] hover:border-[#e40a2d]/60 transition-colors group"
                >
                  <span className="w-8 h-8 rounded-full bg-[#e40a2d] text-white flex items-center justify-center shrink-0">
                    <Mail className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase tracking-wider text-[#878c8f]">
                      Email
                    </div>
                    <div className="text-xs font-semibold text-white truncate group-hover:text-[#e40a2d] transition-colors">
                      {siteConfig.email}
                    </div>
                  </div>
                </a>

                <a
                  href={`tel:${siteConfig.phoneRaw}`}
                  className="flex items-center gap-3 p-2.5 rounded-xl bg-[#191919] border border-white/[0.07] hover:border-[#e40a2d]/60 transition-colors group"
                >
                  <span className="w-8 h-8 rounded-full bg-[#e40a2d] text-white flex items-center justify-center shrink-0">
                    <Phone className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase tracking-wider text-[#878c8f]">
                      Phone / WhatsApp
                    </div>
                    <div className="text-xs font-semibold text-white truncate group-hover:text-[#e40a2d] transition-colors">
                      {siteConfig.phone}
                    </div>
                  </div>
                </a>

                <Link
                  href="/contact"
                  onClick={() => setChatOpen(false)}
                  className="w-full mt-1 py-2.5 px-4 rounded-full bg-[#e40a2d] hover:bg-white text-white hover:text-[#0d0d0d] font-display text-xs font-bold uppercase tracking-widest transition-colors flex items-center justify-center gap-2"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Open Contact Form</span>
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
          className="w-11 h-11 rounded-[6px] bg-[#e40a2d] text-white flex items-center justify-center shadow-lg animate-ripple-crimson hover:bg-white hover:text-[#0d0d0d] transition-colors cursor-pointer"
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
