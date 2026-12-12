import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/studio/cn";
import { StudioIcon, type StudioIconName } from "../icons";

/* -------------------------------------------------------------------------- */
/* Buttons                                                                    */
/* -------------------------------------------------------------------------- */
export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "outline";
export type ButtonSize = "sm" | "md" | "lg" | "icon";

export function buttonClass(variant: ButtonVariant = "secondary", size: ButtonSize = "md", className?: string) {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-[background-color,border-color,color,box-shadow] cursor-pointer select-none",
    "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-studio/20",
    "disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none",
    {
      primary:
        "bg-gradient-to-b from-[#239a7d] to-studio text-white hover:from-studio hover:to-studio-hover shadow-[0_10px_22px_-12px_rgba(30,133,108,0.8),inset_0_1px_0_rgba(255,255,255,0.18)]",
      secondary:
        "bg-white text-zinc-800 border border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50 shadow-[0_1px_2px_rgba(16,22,40,0.05)]",
      outline: "border border-zinc-200 text-zinc-700 hover:border-zinc-300 hover:bg-white",
      ghost: "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900",
      danger: "bg-red-600 text-white hover:bg-red-700 shadow-[0_10px_22px_-12px_rgba(220,38,38,0.8)]",
    }[variant],
    {
      sm: "h-8 px-3 text-xs",
      md: "h-[38px] px-4 text-sm",
      lg: "h-11 px-5 text-sm",
      icon: "h-[38px] w-[38px] p-0",
    }[size],
    className
  );
}

export function Button({
  variant = "secondary",
  size = "md",
  className,
  type = "button",
  ...props
}: ComponentProps<"button"> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <button type={type} className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({
  variant = "secondary",
  size = "md",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}

/* -------------------------------------------------------------------------- */
/* Layout                                                                     */
/* -------------------------------------------------------------------------- */
export function PageHeader({
  title,
  description,
  actions,
  breadcrumbs,
  children,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  breadcrumbs?: { label: string; href?: string }[];
  children?: ReactNode;
}) {
  return (
    <div className="mb-7 space-y-4">
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-500">
          <Link href="/studio" aria-label="Dashboard" className="flex h-6 w-6 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-white hover:text-studio-ink">
            <StudioIcon name="Home" className="h-3.5 w-3.5" />
          </Link>
          {breadcrumbs.map((crumb, i) => (
            <span key={`${crumb.label}-${i}`} className="flex items-center gap-1.5">
              <StudioIcon name="ChevronRight" className="h-3 w-3 text-zinc-300" />
              {crumb.href ? (
                <Link href={crumb.href} className="font-medium transition-colors hover:text-studio-ink">
                  {crumb.label}
                </Link>
              ) : (
                <span className="font-medium text-zinc-800">{crumb.label}</span>
              )}
            </span>
          ))}
        </nav>
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="truncate font-studio-display text-[26px] font-semibold leading-tight tracking-[-0.02em] text-zinc-900 sm:text-[28px]">{title}</h1>
          {description && <p className="mt-1.5 max-w-3xl text-sm text-zinc-500">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

export function Card({ className, children, ...props }: ComponentProps<"div">) {
  return (
    <div className={cn("studio-card", className)} {...props}>
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  description,
  actions,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-start justify-between gap-3 border-b border-zinc-100/80 px-5 pb-3.5 pt-[18px]", className)}>
      <div className="min-w-0">
        <h2 className="font-studio-display text-[15px] font-semibold tracking-[-0.01em] text-zinc-900">{title}</h2>
        {description && <p className="mt-0.5 text-xs text-zinc-500">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function CardBody({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("px-5 py-4", className)} {...props} />;
}

export function Grid({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("grid gap-4", className)} {...props} />;
}

/* -------------------------------------------------------------------------- */
/* Badges                                                                     */
/* -------------------------------------------------------------------------- */
export type Tone = "neutral" | "blue" | "green" | "amber" | "red" | "violet" | "crimson" | "aqua" | "orange";

// Soft tinted pills. "crimson" is kept as a key for existing callers and now
// means the Studio accent.
const TONES: Record<Tone, string> = {
  neutral: "bg-zinc-100 text-zinc-700 ring-zinc-200/70",
  blue: "bg-blue-50 text-blue-700 ring-blue-100",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  amber: "bg-amber-50 text-amber-800 ring-amber-100",
  red: "bg-red-50 text-red-700 ring-red-100",
  violet: "bg-violet-50 text-violet-700 ring-violet-100",
  crimson: "bg-studio-wash text-studio-ink ring-studio-soft/70",
  aqua: "bg-teal-50 text-teal-700 ring-teal-100",
  orange: "bg-orange-50 text-orange-700 ring-orange-100",
};

export function Badge({ tone = "neutral", className, children }: { tone?: Tone; className?: string; children: ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset", TONES[tone], className)}>
      {children}
    </span>
  );
}

const STATUS_TONES: Record<string, Tone> = {
  // leads
  new: "blue",
  contacted: "violet",
  qualified: "aqua",
  proposal_sent: "orange",
  negotiation: "amber",
  won: "green",
  lost: "red",
  archived: "neutral",
  // projects
  planning: "blue",
  in_progress: "violet",
  on_hold: "amber",
  completed: "green",
  cancelled: "neutral",
  // payments
  unpaid: "amber",
  partial: "orange",
  partially_paid: "orange",
  not_applicable: "neutral",
  paid: "green",
  pending: "amber",
  overdue: "red",
  refunded: "neutral",
  // opportunities / proposals
  discovery: "violet",
  proposal: "orange",
  draft: "neutral",
  sent: "blue",
  viewed: "violet",
  accepted: "green",
  declined: "red",
  expired: "neutral",
  // content
  published: "green",
  scheduled: "blue",
  // clients
  active: "green",
  inactive: "neutral",
  prospect: "blue",
  // monitoring
  up: "green",
  degraded: "amber",
  down: "red",
  open: "red",
  resolved: "green",
  ignored: "neutral",
  failed: "red",
  skipped: "neutral",
};

export function StatusBadge({ status, label, className }: { status: string | null | undefined; label?: string; className?: string }) {
  const value = status ?? "unknown";
  return (
    <Badge tone={STATUS_TONES[value] ?? "neutral"} className={className}>
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />
      {label ?? value.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase())}
    </Badge>
  );
}

/* -------------------------------------------------------------------------- */
/* Empty / notices                                                            */
/* -------------------------------------------------------------------------- */
export function EmptyState({
  icon = "Inbox",
  title,
  description,
  action,
  className,
}: {
  icon?: StudioIconName;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-12 text-center", className)}>
      <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-2xl bg-studio-wash text-studio-ink ring-1 ring-inset ring-studio-soft/60">
        <StudioIcon name={icon} className="h-5 w-5" />
      </div>
      <p className="text-sm font-medium text-zinc-900">{title}</p>
      {description && <p className="mt-1 max-w-sm text-xs text-zinc-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Notice({
  tone = "info",
  title,
  children,
  className,
}: {
  tone?: "info" | "success" | "warning" | "critical";
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const styles = {
    info: { box: "border-blue-100 bg-blue-50/80 text-blue-900", icon: "Info" as const },
    success: { box: "border-emerald-100 bg-emerald-50/80 text-emerald-900", icon: "CheckCircle2" as const },
    warning: { box: "border-amber-100 bg-amber-50/80 text-amber-900", icon: "AlertTriangle" as const },
    critical: { box: "border-red-100 bg-red-50/80 text-red-900", icon: "XCircle" as const },
  }[tone];
  return (
    <div role={tone === "critical" ? "alert" : "status"} className={cn("flex gap-3 rounded-2xl border px-4 py-3 text-sm", styles.box, className)}>
      <StudioIcon name={styles.icon} className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 space-y-1">
        {title && <p className="font-medium">{title}</p>}
        {children && <div className="text-[13px] opacity-90">{children}</div>}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Tables                                                                     */
/* -------------------------------------------------------------------------- */
export function Table({ className, children, ...props }: ComponentProps<"table">) {
  return (
    <div className="overflow-x-auto">
      <table className={cn("w-full min-w-full text-left text-sm", className)} {...props}>
        {children}
      </table>
    </div>
  );
}

export function THead({ className, ...props }: ComponentProps<"thead">) {
  return <thead className={cn("border-b border-zinc-100 bg-zinc-50/90 text-[11px] uppercase tracking-[0.08em] text-zinc-500", className)} {...props} />;
}

export function TH({ className, align, ...props }: ComponentProps<"th"> & { align?: "left" | "right" | "center" }) {
  return (
    <th
      scope="col"
      className={cn("whitespace-nowrap px-4 py-3 font-semibold", align === "right" && "text-right", align === "center" && "text-center", className)}
      {...props}
    />
  );
}

export function TBody({ className, ...props }: ComponentProps<"tbody">) {
  return <tbody className={cn("divide-y divide-zinc-100", className)} {...props} />;
}

export function TR({ className, ...props }: ComponentProps<"tr">) {
  return <tr className={cn("transition-colors hover:bg-studio-wash/40", className)} {...props} />;
}

export function TD({ className, align, ...props }: ComponentProps<"td"> & { align?: "left" | "right" | "center" }) {
  return (
    <td
      className={cn("px-4 py-3.5 align-middle text-zinc-700", align === "right" && "text-right font-studio-mono text-[13px] tabular-nums", align === "center" && "text-center", className)}
      {...props}
    />
  );
}

/* -------------------------------------------------------------------------- */
/* Data display                                                               */
/* -------------------------------------------------------------------------- */
export function KeyValue({ items, className }: { items: { label: string; value: ReactNode }[]; className?: string }) {
  return (
    <dl className={cn("grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2", className)}>
      {items.map((item) => (
        <div key={item.label} className="min-w-0">
          <dt className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">{item.label}</dt>
          <dd className="mt-0.5 break-words text-sm text-zinc-900">{item.value ?? <span className="text-zinc-400">—</span>}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Avatar({ name, src, size = 32, className }: { name: string; src?: string | null; size?: number; className?: string }) {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" width={size} height={size} className={cn("shrink-0 rounded-full object-cover", className)} style={{ width: size, height: size }} />;
  }
  return (
    <span
      aria-hidden
      className={cn("inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-studio-wash to-studio-soft font-semibold text-studio-ink ring-1 ring-inset ring-studio-soft", className)}
      style={{ width: size, height: size, fontSize: Math.max(10, size * 0.38) }}
    >
      {letters || "?"}
    </span>
  );
}

/** Single-value meter (e.g. budget paid, proficiency). */
export function Meter({
  value,
  max = 100,
  className,
  tone = "blue",
  label,
}: {
  value: number;
  max?: number;
  className?: string;
  tone?: "blue" | "green" | "crimson" | "amber";
  /** Accessible name, e.g. "Budget paid". */
  label?: string;
}) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  const color = { blue: "bg-[#257de0]", green: "bg-[#0aac23]", crimson: "bg-studio", amber: "bg-[#fbb315]" }[tone];
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-zinc-100", className)} role="meter" aria-label={label} aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn("h-full rounded-full", color)} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Section({ title, description, children, className }: { title: ReactNode; description?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("grid gap-6 border-b border-zinc-100 py-6 last:border-0 lg:grid-cols-[240px_1fr]", className)}>
      <div>
        <h3 className="text-sm font-semibold text-zinc-900">{title}</h3>
        {description && <p className="mt-1 text-xs text-zinc-500">{description}</p>}
      </div>
      <div className="min-w-0 space-y-4">{children}</div>
    </section>
  );
}
