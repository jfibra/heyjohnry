"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { MessageSquare, X, Send, CheckCircle2, Loader2 } from "lucide-react";
import { useMediaQuery } from "@/lib/hooks/useMediaQuery";
import { InquiryErrorNotice, useInquiry } from "@/components/contact/useInquiry";
import { CONTACT, socialLink } from "@/config/social";

/**
 * Subtle dual-ring crimson cursor on desktop fine-pointer devices only
 */
export function CustomCursor() {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const fine = useMediaQuery("(pointer: fine)");
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const enabled = fine && !reduced;

  useEffect(() => {
    if (!enabled) return;

    let rafId = 0;
    let mouseX = -100;
    let mouseY = -100;
    let outerX = -100;
    let outerY = -100;

    const onMove = (e: MouseEvent) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      if (innerRef.current) {
        innerRef.current.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0) translate(-50%, -50%)`;
      }
    };

    const onDown = () => {
      outerRef.current?.classList.add("scale-75");
    };
    const onUp = () => {
      outerRef.current?.classList.remove("scale-75");
    };

    const onOver = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("a, button, input, textarea, select")) {
        outerRef.current?.classList.add("scale-150", "bg-[#e40a2d]/15");
      } else {
        outerRef.current?.classList.remove("scale-150", "bg-[#e40a2d]/15");
      }
    };

    const loop = () => {
      outerX += (mouseX - outerX) * 0.18;
      outerY += (mouseY - outerY) * 0.18;
      if (outerRef.current) {
        outerRef.current.style.transform = `translate3d(${outerX}px, ${outerY}px, 0) translate(-50%, -50%)`;
      }
      rafId = requestAnimationFrame(loop);
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("mouseover", onOver, { passive: true });
    window.addEventListener("mousedown", onDown);
    window.addEventListener("mouseup", onUp);
    rafId = requestAnimationFrame(loop);

    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseover", onOver);
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("mouseup", onUp);
      cancelAnimationFrame(rafId);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <>
      <div
        ref={outerRef}
        className="pointer-events-none fixed top-0 left-0 z-[9999] w-8 h-8 rounded-full border border-[#e40a2d]/80 transition-[transform,background-color] duration-150 hidden xl:block"
        style={{ transform: "translate3d(-100px, -100px, 0)" }}
      />
      <div
        ref={innerRef}
        className="pointer-events-none fixed top-0 left-0 z-[9999] w-2 h-2 rounded-full bg-[#e40a2d] hidden xl:block"
        style={{ transform: "translate3d(-100px, -100px, 0)" }}
      />
    </>
  );
}

/**
 * Right-edge vertical rotated "GO BACK TOP" button with crimson scroll progress bar
 */
export function ScrollToTopBar() {
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? Math.min(100, (scrollTop / docHeight) * 100) : 0;
      setProgress(pct);
      setVisible(scrollTop > 320);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.button
          type="button"
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 20 }}
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Scroll back to top"
          className="fixed right-3 sm:right-5 bottom-24 z-40 hidden sm:flex flex-col items-center gap-3 group cursor-pointer"
        >
          <span
            className="font-display text-[11px] font-semibold uppercase tracking-[0.22em] text-white/75 group-hover:text-[#e40a2d] transition-colors"
            style={{ writingMode: "vertical-rl" }}
          >
            GO BACK TOP
          </span>
          <span className="relative w-[3px] h-16 bg-white/15 rounded-full overflow-hidden">
            <span
              className="absolute top-0 left-0 right-0 bg-[#e40a2d] rounded-full transition-all duration-150"
              style={{ height: `${progress}%` }}
            />
          </span>
        </motion.button>
      )}
    </AnimatePresence>
  );
}

/**
 * Bottom-left fixed crimson square quick-chat button + slide-up quick inquiry popup
 */
export function QuickChatWidget() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const { submit, reset, status, sending, error, honeypotField } = useInquiry("quick_chat");
  const sent = status === "success";

  const send = async () => {
    if (!name.trim() || !email.trim() || !message.trim()) return;
    const ok = await submit({ name, email, message });
    // Only clear the fields once the message is delivered.
    if (ok) {
      setName("");
      setEmail("");
      setMessage("");
    }
  };

  const handleQuickSend = (e: React.FormEvent) => {
    e.preventDefault();
    void send();
  };

  return (
    <div className="fixed bottom-5 left-5 z-50">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.96 }}
            transition={{ duration: 0.25 }}
            className="mb-3 w-[300px] sm:w-[330px] rounded-2xl bg-[#141414] border border-white/12 shadow-[0_24px_60px_rgba(0,0,0,0.85)] overflow-hidden"
          >
            <div className="bg-[#e40a2d] px-5 py-3.5 flex items-center justify-between text-white">
              <div>
                <div className="font-display text-sm font-bold uppercase tracking-wider">
                  Quick Message
                </div>
                <div className="text-[11px] text-white/85">
                  Direct to Johnry Fibra
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close quick chat"
                className="w-7 h-7 rounded-full bg-black/20 hover:bg-black/35 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5">
              {sent ? (
                <div className="py-6 text-center space-y-2">
                  <CheckCircle2 className="w-10 h-10 text-[#e40a2d] mx-auto" />
                  <div className="font-display text-lg uppercase text-white">
                    Message Sent!
                  </div>
                  <p className="text-xs text-[#878c8f]">
                    Thanks for reaching out. I&apos;ll reply within 2–4 hours on business days.
                  </p>
                  <button
                    type="button"
                    onClick={reset}
                    className="mt-2 text-xs font-display uppercase tracking-wider text-[#f52b47] hover:underline cursor-pointer"
                  >
                    Send Another
                  </button>
                </div>
              ) : (
                <form onSubmit={handleQuickSend} className="relative space-y-3" data-track-form="quick_chat" aria-busy={sending}>
                  {honeypotField}
                  <input
                    type="text"
                    required
                    aria-label="Your name"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your Name"
                    className="mystory-input px-3.5 py-2.5 text-xs"
                  />
                  <input
                    type="email"
                    required
                    aria-label="Your email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Your Email"
                    className="mystory-input px-3.5 py-2.5 text-xs"
                  />
                  <textarea
                    required
                    rows={3}
                    aria-label="Your message"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tell me about your project..."
                    className="mystory-input px-3.5 py-2.5 text-xs resize-none"
                  />
                  {status === "error" && error && (
                    <InquiryErrorNotice compact error={error} onRetry={() => void send()} fields={{ name, email, message }} />
                  )}
                  <button
                    type="submit"
                    disabled={sending}
                    className="w-full py-2.5 rounded-full bg-[#e40a2d] hover:bg-[#c50826] text-white font-display text-xs font-semibold uppercase tracking-widest flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {sending ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>{sending ? "Sending..." : "Send Message"}</span>
                  </button>
                </form>
              )}
              <p className="mt-3 pt-3 border-t border-white/10 text-[11px] leading-relaxed text-[#b4b8bb]">
                Prefer DMs? Message me on{" "}
                <a href={socialLink("instagram").url} target="_blank" rel="noopener noreferrer me" className="text-white underline underline-offset-2 hover:text-[#e40a2d]">
                  Instagram
                </a>
                ,{" "}
                <a href={socialLink("facebook").url} target="_blank" rel="noopener noreferrer me" className="text-white underline underline-offset-2 hover:text-[#e40a2d]">
                  Facebook
                </a>{" "}
                or{" "}
                <a href={CONTACT.whatsapp} target="_blank" rel="noopener noreferrer" className="text-white underline underline-offset-2 hover:text-[#e40a2d]">
                  WhatsApp
                </a>
                .
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Toggle quick contact chat"
        className="w-[46px] h-[46px] rounded-[6px] bg-[#e40a2d] hover:bg-[#c50826] text-white flex items-center justify-center shadow-[0_0_0_6px_rgba(228,10,45,0.22)] transition-all cursor-pointer"
      >
        {open ? (
          <X className="w-5 h-5" />
        ) : (
          <MessageSquare className="w-5 h-5" />
        )}
      </button>
    </div>
  );
}
