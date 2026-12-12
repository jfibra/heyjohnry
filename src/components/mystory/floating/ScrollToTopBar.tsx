"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

/**
 * Right-edge vertical rotated "GO BACK TOP" button with crimson scroll progress bar
 */
export default function ScrollToTopBar() {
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
