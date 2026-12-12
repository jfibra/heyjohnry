"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/studio/cn";
import { StudioIcon } from "../icons";

type ToastKind = "success" | "error" | "info";
interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

const EVENT = "studio-toast";
let counter = 0;

function emit(kind: ToastKind, message: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<ToastItem>(EVENT, { detail: { id: ++counter, kind, message } }));
}

export const toast = {
  success: (message: string) => emit("success", message),
  error: (message: string) => emit("error", message),
  info: (message: string) => emit("info", message),
};

/** Renders toasts raised anywhere in the Studio. Mounted once by the shell. */
export function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => {
    const onToast = (e: Event) => {
      const item = (e as CustomEvent<ToastItem>).detail;
      setItems((list) => [...list.slice(-3), item]);
      setTimeout(() => setItems((list) => list.filter((t) => t.id !== item.id)), item.kind === "error" ? 7000 : 3500);
    };
    window.addEventListener(EVENT, onToast);
    return () => window.removeEventListener(EVENT, onToast);
  }, []);

  return (
    <div aria-live="polite" className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2">
      {items.map((item) => (
        <div
          key={item.id}
          role={item.kind === "error" ? "alert" : "status"}
          className={cn(
            "pointer-events-auto flex items-start gap-2.5 rounded-2xl border bg-white/95 px-4 py-3 text-sm text-zinc-800 shadow-[0_18px_44px_-18px_rgba(16,22,40,0.35),0_2px_8px_rgba(16,22,40,0.08)] backdrop-blur",
            item.kind === "error" ? "border-red-100" : item.kind === "success" ? "border-studio-soft" : "border-zinc-200"
          )}
        >
          <StudioIcon
            name={item.kind === "error" ? "XCircle" : item.kind === "success" ? "CheckCircle2" : "Info"}
            className={cn("mt-0.5 h-4 w-4 shrink-0", item.kind === "error" ? "text-red-600" : item.kind === "success" ? "text-studio" : "text-zinc-500")}
          />
          <span className="min-w-0 flex-1">{item.message}</span>
          <button
            type="button"
            aria-label="Dismiss"
            className="cursor-pointer text-zinc-400 hover:text-zinc-700"
            onClick={() => setItems((list) => list.filter((t) => t.id !== item.id))}
          >
            <StudioIcon name="X" className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
