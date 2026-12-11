/** Instant skeleton while a Studio screen streams in (shared by every screen without its own loading UI). */
export default function StudioLoading() {
  return (
    <div role="status" aria-live="polite" className="animate-pulse">
      <span className="sr-only">Loading…</span>
      <div className="mb-6 space-y-3">
        <div className="h-7 w-56 rounded-md bg-zinc-200/80" />
        <div className="h-4 w-80 max-w-full rounded bg-zinc-200/60" />
      </div>
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-[104px] rounded-xl border border-zinc-200 bg-white p-4">
            <div className="h-3 w-20 rounded bg-zinc-200/70" />
            <div className="mt-3 h-6 w-16 rounded bg-zinc-200/80" />
            <div className="mt-2 h-3 w-24 rounded bg-zinc-100" />
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="h-72 rounded-xl border border-zinc-200 bg-white lg:col-span-2" />
        <div className="h-72 rounded-xl border border-zinc-200 bg-white" />
      </div>
    </div>
  );
}
