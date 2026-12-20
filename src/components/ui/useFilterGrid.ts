"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

/** Bottom edge of the sticky site header, or 0 when it doesn't cover the page. */
function headerBottom(): number {
  const header = document.querySelector("header");
  if (!header) return 0;
  const { position } = getComputedStyle(header);
  return position === "sticky" || position === "fixed" ? Math.max(0, header.getBoundingClientRect().bottom) : 0;
}

/**
 * For a grid that visitors filter with category chips and a search box
 * (/tools, /projects).
 *
 * - Cards render without any entrance on the first render. After the first
 *   change, cards fade in as they mount (.card-in in globals.css), so every
 *   visible card is at full opacity within half a second, wherever it is on
 *   the page.
 * - A category picked while the filter bar is above the viewport (or under
 *   the sticky header) scrolls the bar and the first row of results back
 *   into view.
 */
export function useFilterGrid() {
  const barRef = useRef<HTMLDivElement | null>(null);
  const [changed, setChanged] = useState(false);
  const scrollPending = useRef(false);

  /** Call from a category chip's click handler, before updating the filter. */
  const onCategoryClick = () => {
    setChanged(true);
    const bar = barRef.current;
    if (bar && bar.getBoundingClientRect().top < headerBottom()) scrollPending.current = true;
  };

  /** Call when the search text changes. */
  const onSearchChange = () => setChanged(true);

  // After the new results have rendered.
  useEffect(() => {
    if (!scrollPending.current) return;
    scrollPending.current = false;
    const bar = barRef.current;
    if (!bar) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({
      top: Math.max(0, window.scrollY + bar.getBoundingClientRect().top - headerBottom() - 16),
      behavior: reduced ? "auto" : "smooth",
    });
  });

  /** Class and style for the card at `index` in the filtered list. */
  const cardProps = (index: number): { className?: string; style?: CSSProperties } =>
    changed ? { className: "card-in", style: { "--i": index } as CSSProperties } : {};

  return { barRef, onCategoryClick, onSearchChange, cardProps };
}
