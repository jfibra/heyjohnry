import Link from "next/link";
import { StudioIcon, type StudioIconName } from "@/components/studio/icons";

const FEATURES: { icon: StudioIconName; title: string; text: string }[] = [
  { icon: "Inbox", title: "Leads to projects", text: "Inquiries, clients, proposals and follow-ups in one pipeline." },
  { icon: "LineChart", title: "First-party analytics", text: "Privacy-friendly traffic, sources and conversions for heyjohnry.com." },
  { icon: "PenSquare", title: "Website content", text: "Edit pages, portfolio, services and SEO without a redeploy." },
  { icon: "HeartPulse", title: "Site health", text: "Uptime checks, error logs and integrations at a glance." },
];

function BrandMark({ size = 40 }: { size?: number }) {
  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2fb592] to-studio font-studio-display font-bold text-white shadow-[var(--studio-shadow-accent)]"
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
      H
    </span>
  );
}

export default function StudioAuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen flex-1 bg-[#f6f8fc] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <aside className="relative hidden overflow-hidden border-r border-[var(--studio-stroke)] bg-gradient-to-br from-[#eef6f3] via-[#f3f6fa] to-[#f1f2fb] p-12 lg:flex lg:flex-col lg:justify-between">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 -top-24 h-[420px] w-[420px] rounded-full opacity-70 blur-3xl"
          style={{ background: "radial-gradient(circle, rgba(30,133,108,0.28), transparent 65%)" }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-32 -left-24 h-[380px] w-[380px] rounded-full opacity-60 blur-3xl"
          style={{ background: "radial-gradient(circle, rgba(30,133,108,0.18), transparent 65%)" }}
        />

        <Link href="/" className="relative flex w-fit items-center gap-3">
          <BrandMark />
          <span className="font-studio-display text-lg font-semibold tracking-[-0.01em] text-zinc-900">HeyJohnry Studio</span>
        </Link>

        <div className="relative max-w-md">
          <p className="studio-eyebrow text-studio-ink">Private workspace</p>
          <p className="mt-4 font-studio-display text-[34px] font-medium leading-[1.15] tracking-[-0.02em] text-zinc-900">
            Everything behind heyjohnry.com, in one calm place.
          </p>
          <ul className="mt-9 space-y-5">
            {FEATURES.map((f) => (
              <li key={f.title} className="flex items-start gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/80 bg-white/70 text-studio-ink shadow-[0_6px_16px_-10px_rgba(16,22,40,0.35)] backdrop-blur">
                  <StudioIcon name={f.icon} className="h-[18px] w-[18px]" />
                </span>
                <span>
                  <span className="block text-sm font-semibold text-zinc-900">{f.title}</span>
                  <span className="block text-[13px] text-zinc-600">{f.text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative flex items-center gap-2 text-xs text-zinc-600">
          <StudioIcon name="ShieldCheck" className="h-4 w-4 text-studio-ink" />
          Authorized administrators only. Sign-ins are logged.
        </p>
      </aside>

      <main className="relative flex flex-col overflow-hidden px-5 py-8 sm:px-10">
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-40 -right-40 h-[460px] w-[460px] rounded-full opacity-60 blur-3xl"
          style={{ background: "radial-gradient(circle, rgba(124,92,252,0.14), transparent 65%)" }}
        />
        <div className="relative flex justify-end">
          <Link href="/" className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-zinc-600 transition-colors hover:bg-white hover:text-zinc-900">
            <StudioIcon name="ArrowLeft" className="h-4 w-4" />
            heyjohnry.com
          </Link>
        </div>
        <div className="relative flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[420px]">
            <div className="mb-8 flex items-center gap-3">
              <BrandMark size={38} />
              <span className="font-studio-display text-lg font-semibold tracking-[-0.01em] text-zinc-900">HeyJohnry Studio</span>
            </div>
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
