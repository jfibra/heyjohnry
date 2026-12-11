"use client";

import React from "react";
import { motion } from "framer-motion";
import { usePathname } from "next/navigation";

export {
  Reveal,
  StaggerGroup,
  StaggerItem,
  CountUp,
  AnimatedSkillBar,
} from "@/components/ui/Reveal";

// False during server render and the first client render, so the first page
// is painted from the server HTML instead of waiting for JavaScript to fade
// it in. Later route changes still get the fade.
let hasMountedOnce = false;

export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  React.useEffect(() => {
    hasMountedOnce = true;
  }, []);
  return (
    <motion.div
      key={pathname}
      initial={hasMountedOnce ? { opacity: 0, y: 12 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
}
