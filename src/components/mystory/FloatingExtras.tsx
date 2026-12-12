"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { MessageSquare, X } from "lucide-react";

/*
 * Site-wide floating extras. Only the Quick Message button is part of the
 * first load; everything else arrives in separate chunks after hydration:
 * - CustomCursor and ScrollToTopBar render nothing at first paint (fine
 *   pointers only / after scrolling), so they are client-only and are only
 *   requested once the page has loaded and the browser is idle: fetched
 *   during hydration, they would compete with the page's own content.
 * - The quick inquiry form loads when the button is first hovered, focused
 *   or clicked.
 */
const LazyCustomCursor = dynamic(() => import("./floating/CustomCursor"), { ssr: false });
const LazyScrollToTopBar = dynamic(() => import("./floating/ScrollToTopBar"), { ssr: false });

/** True once the window has loaded and the browser has had an idle moment. */
function useAfterLoad(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let idleId: number | undefined;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const start = () => {
      if ("requestIdleCallback" in window) idleId = window.requestIdleCallback(() => setReady(true), { timeout: 2000 });
      else timeoutId = setTimeout(() => setReady(true), 200);
    };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => {
      window.removeEventListener("load", start);
      if (idleId !== undefined) window.cancelIdleCallback(idleId);
      if (timeoutId !== undefined) clearTimeout(timeoutId);
    };
  }, []);
  return ready;
}

export function CustomCursor() {
  return useAfterLoad() ? <LazyCustomCursor /> : null;
}

export function ScrollToTopBar() {
  return useAfterLoad() ? <LazyScrollToTopBar /> : null;
}

const loadPanel = () => import("./floating/QuickChatPanel");
const QuickChatPanel = dynamic(loadPanel, { ssr: false });
const preloadPanel = () => {
  void loadPanel();
};

/**
 * Bottom-left fixed crimson square quick-chat button + slide-up quick inquiry popup
 */
export function QuickChatWidget() {
  const [open, setOpen] = useState(false);
  const [panelMounted, setPanelMounted] = useState(false);

  return (
    <div className="fixed bottom-5 left-5 z-50">
      {panelMounted && <QuickChatPanel open={open} onClose={() => setOpen(false)} />}

      <button
        type="button"
        onPointerEnter={preloadPanel}
        onFocus={preloadPanel}
        onClick={() => {
          setPanelMounted(true);
          setOpen((v) => !v);
        }}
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
