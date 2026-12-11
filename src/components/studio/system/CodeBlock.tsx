import { cn } from "@/lib/studio/cn";

/** Monospace block for stack traces and JSON metadata (already scrubbed server-side). */
export function CodeBlock({ children, className, label }: { children: string; className?: string; label?: string }) {
  return (
    <pre
      aria-label={label}
      tabIndex={0}
      className={cn(
        "max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-zinc-200 bg-zinc-950 px-4 py-3 font-mono text-[12px] leading-5 text-zinc-100",
        className
      )}
    >
      {children}
    </pre>
  );
}
