import Link from "next/link";

export default function StudioNotFound() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-24 text-center">
      <p className="text-xs font-semibold uppercase tracking-widest text-[#e40a2d]">404</p>
      <h1 className="text-xl font-semibold text-zinc-900">Not found</h1>
      <p className="max-w-sm text-sm text-zinc-500">This record may have been deleted, or the link is out of date.</p>
      <Link href="/studio" className="mt-2 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800">
        Back to dashboard
      </Link>
    </div>
  );
}
