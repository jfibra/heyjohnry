import Link from "next/link";

export default function StudioAuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <aside className="relative hidden overflow-hidden bg-[#0f0f12] p-10 text-white lg:flex lg:flex-col lg:justify-between">
        <div
          aria-hidden
          className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full opacity-40 blur-3xl"
          style={{ background: "radial-gradient(circle, rgba(228,10,45,0.55), transparent 70%)" }}
        />
        <Link href="/" className="relative flex items-center gap-2.5 text-sm font-semibold tracking-tight">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#e40a2d] font-[family-name:var(--font-outfit)] text-base font-bold">H</span>
          HeyJohnry Studio
        </Link>
        <div className="relative max-w-md space-y-4">
          <h1 className="font-[family-name:var(--font-outfit)] text-3xl font-semibold leading-tight">
            Your website, leads, clients and projects in one private command center.
          </h1>
          <p className="text-sm text-zinc-400">
            First-party analytics, CRM, content management and site health for heyjohnry.com.
          </p>
        </div>
        <p className="relative text-xs text-zinc-500">Authorized administrators only. Access is logged.</p>
      </aside>
      <main className="flex items-center justify-center px-4 py-12 sm:px-8">
        <div className="w-full max-w-sm">{children}</div>
      </main>
    </div>
  );
}
