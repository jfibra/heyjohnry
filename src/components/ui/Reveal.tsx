"use client";

import React, { createContext, useContext, useEffect, useRef, useState } from "react";

/*
 * Scroll reveals that never hide server-rendered content.
 *
 * The HTML is sent fully visible, so the page reads the same without
 * JavaScript, with slow JavaScript and with reduced motion. After hydration,
 * only elements that are still entirely below the viewport are hidden
 * (data-reveal="hidden"; nobody has seen them yet), and each one fades in as
 * soon as any part of it scrolls into view (data-reveal="shown"). Elements
 * that are in view, above it or not laid out (display: none) are left alone.
 * Content that mounts later (a tab, a new page of results) follows the same
 * rule, so it is never left at opacity 0. Styles are in globals.css.
 *
 * Grids whose items change with a filter or search don't use these: see
 * the .card-in class in globals.css.
 */

type RevealDirection = "up" | "down" | "left" | "right" | "scale" | "none";

/** Longest wait before a revealed element starts to fade in, in seconds. */
const MAX_DELAY = 0.25;
/** Delay between items of a StaggerGroup that come into view together. */
const DEFAULT_STAGGER = 0.06;

let observer: IntersectionObserver | null = null;
const settings = new WeakMap<Element, { delay: number; stagger: number | null }>();

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function revealObserver(): IntersectionObserver {
  if (observer) return observer;
  observer = new IntersectionObserver((entries) => {
    const visible = entries
      .filter((e) => e.isIntersecting)
      .map((e) => e.target as HTMLElement)
      .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    let step = 0;
    for (const el of visible) {
      observer?.unobserve(el);
      const s = settings.get(el) ?? { delay: 0, stagger: null };
      const extra = s.stagger === null ? 0 : step++ * s.stagger;
      el.style.transitionDelay = `${Math.min(s.delay + extra, MAX_DELAY)}s`;
      el.dataset.reveal = "shown";
    }
  });
  return observer;
}

/** Hides the element only if it is still below the fold, then reveals it on scroll. */
function useScrollReveal(ref: React.RefObject<HTMLElement | null>, delay: number, stagger: number | null) {
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined" || prefersReducedMotion()) return;
    if (el.dataset.reveal === "shown") return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    settings.set(el, { delay, stagger });
    el.dataset.reveal = "hidden";
    const io = revealObserver();
    io.observe(el);
    return () => io.unobserve(el);
  }, [ref, delay, stagger]);
}

interface RevealProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  direction?: RevealDirection;
  /** Seconds before the fade starts once in view (capped at 0.25). */
  delay?: number;
}

export function Reveal({ children, direction = "up", delay = 0, className = "", ...rest }: RevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  useScrollReveal(ref, delay, null);
  return (
    <div ref={ref} data-reveal-dir={direction} className={className} {...rest}>
      {children}
    </div>
  );
}

const StaggerContext = createContext<number>(DEFAULT_STAGGER);

/** A wrapper whose StaggerItems fade in one after another when they come into view together. */
export function StaggerGroup({
  children,
  className = "",
  stagger = DEFAULT_STAGGER,
}: {
  children: React.ReactNode;
  className?: string;
  stagger?: number;
}) {
  return (
    <StaggerContext.Provider value={stagger}>
      <div className={className}>{children}</div>
    </StaggerContext.Provider>
  );
}

export function StaggerItem({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement | null>(null);
  useScrollReveal(ref, 0, useContext(StaggerContext));
  return (
    <div ref={ref} data-reveal-dir="up" className={className}>
      {children}
    </div>
  );
}

/**
 * A number that counts up when it scrolls into view. The real number is in
 * the HTML; it only drops to 0 (while still off screen) when there is a
 * count to show, and never for reduced motion.
 */
export function CountUp({ target, suffix = "", duration = 1600 }: { target: number; suffix?: string; duration?: number }) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [value, setValue] = useState(target);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined" || prefersReducedMotion()) return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    let reset = false;
    let raf = 0;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) {
        if (!reset) {
          reset = true;
          setValue(0);
        }
        return;
      }
      io.disconnect();
      if (!reset) return;
      const start = performance.now();
      const tick = (now: number) => {
        const p = Math.min((now - start) / duration, 1);
        setValue(Math.round((1 - Math.pow(1 - p, 3)) * target));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [target, duration]);

  return (
    <span ref={ref}>
      {value}
      {suffix}
    </span>
  );
}
