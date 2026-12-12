import { cn } from "@/lib/studio/cn";

function Bar({ className }: { className?: string }) {
  return <div className={cn("rounded-full bg-zinc-200/70", className)} />;
}

/**
 * Route-level loading UI for every Studio screen. Each route folder has a
 * `loading.tsx` that renders this, so a click swaps to the new screen at once
 * (layout + skeleton) while its data streams in.
 */
export function StudioPageSkeleton() {
  return (
    <div role="status" aria-live="polite" className="studio-skeleton">
      <span className="sr-only">Loading…</span>
      <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-3">
          <Bar className="h-8 w-60 rounded-xl" />
          <Bar className="h-4 w-80 max-w-full" />
        </div>
        <div className="flex gap-2">
          <Bar className="h-10 w-32 rounded-xl" />
          <Bar className="h-10 w-28 rounded-xl bg-studio/15" />
        </div>
      </div>
      <div className="studio-card mb-5 grid grid-cols-2 gap-px overflow-hidden p-0 sm:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex items-center gap-3 bg-white/60 p-5">
            <Bar className="h-10 w-10 shrink-0 rounded-xl" />
            <div className="w-full space-y-2">
              <Bar className="h-3 w-20" />
              <Bar className="h-6 w-16 rounded-lg" />
            </div>
          </div>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="studio-card h-80 p-6 lg:col-span-2">
          <Bar className="h-3 w-24" />
          <Bar className="mt-3 h-6 w-48 rounded-lg" />
          <div className="mt-8 space-y-4">
            {Array.from({ length: 5 }, (_, i) => (
              <Bar key={i} className="h-3" />
            ))}
          </div>
        </div>
        <div className="studio-card h-80 p-6">
          <Bar className="h-3 w-20" />
          <Bar className="mt-3 h-6 w-36 rounded-lg" />
          <div className="mt-8 space-y-4">
            {Array.from({ length: 4 }, (_, i) => (
              <Bar key={i} className="h-3" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
