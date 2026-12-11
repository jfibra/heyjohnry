import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cn } from "@/lib/studio/cn";
import { computeSeoChecklist, type ChecklistSeverity } from "@/lib/studio/queries/cms-site";
import { StudioIcon } from "@/components/studio/icons";
import { Badge, Card, CardHeader, Notice } from "@/components/studio/ui/primitives";

const SEVERITY: Record<ChecklistSeverity, { label: string; icon: string; className: string; tone: "red" | "amber" | "neutral" }> = {
  critical: { label: "Fix now", icon: "XCircle", className: "text-red-600", tone: "red" },
  warning: { label: "Improve", icon: "AlertTriangle", className: "text-amber-600", tone: "amber" },
  info: { label: "Review", icon: "Info", className: "text-zinc-500", tone: "neutral" },
};

export async function ChecklistView({ supabase }: { supabase: SupabaseClient }) {
  const { groups, checkedPages } = await computeSeoChecklist(supabase);
  const all = groups.flatMap((g) => g.issues);
  const counts = { critical: 0, warning: 0, info: 0 } as Record<ChecklistSeverity, number>;
  for (const issue of all) counts[issue.severity]++;

  return (
    <>
      <div className="mb-4 grid gap-3 sm:grid-cols-4">
        <Card className="px-4 py-3">
          <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">Indexable pages checked</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-zinc-900">{checkedPages}</p>
        </Card>
        {(Object.keys(SEVERITY) as ChecklistSeverity[]).map((sev) => (
          <Card key={sev} className="px-4 py-3">
            <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-zinc-500">
              <StudioIcon name={SEVERITY[sev].icon} className={cn("h-3.5 w-3.5", SEVERITY[sev].className)} /> {SEVERITY[sev].label}
            </p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-zinc-900">{counts[sev]}</p>
          </Card>
        ))}
      </div>

      <Notice tone="info" className="mb-4">
        Computed from your content, Studio SEO overrides and the built-in route metadata. When MyDailyKit is configured it can serve different titles
        at request time. No search rankings or traffic figures are used here.
      </Notice>

      <div className="space-y-4">
        {groups.map((group) => (
          <Card key={group.id}>
            <CardHeader
              title={
                <span className="flex items-center gap-2">
                  {group.issues.length === 0 ? (
                    <StudioIcon name="CheckCircle2" className="h-4 w-4 text-[#0aac23]" />
                  ) : (
                    <StudioIcon name={SEVERITY[group.issues[0]!.severity].icon} className={cn("h-4 w-4", SEVERITY[group.issues[0]!.severity].className)} />
                  )}
                  {group.title}
                  <Badge tone={group.issues.length ? SEVERITY[group.issues[0]!.severity].tone : "green"}>{group.issues.length || "OK"}</Badge>
                </span>
              }
              description={group.description}
            />
            {group.issues.length > 0 && (
              <ul className="divide-y divide-zinc-100">
                {group.issues.map((issue) => (
                  <li key={issue.key} className="flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 text-sm text-zinc-900">
                        <StudioIcon name={SEVERITY[issue.severity].icon} className={cn("h-3.5 w-3.5 shrink-0", SEVERITY[issue.severity].className)} />
                        <span className="truncate">{issue.label}</span>
                        <code className="hidden truncate text-[11px] text-zinc-400 sm:inline">{issue.path}</code>
                      </p>
                      <p className="mt-0.5 pl-5 text-xs text-zinc-500">{issue.detail}</p>
                    </div>
                    <Link href={issue.fixHref} className="shrink-0 pl-5 text-xs font-medium text-[#e40a2d] hover:underline sm:pl-0">
                      {issue.fixLabel} →
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        ))}
      </div>
    </>
  );
}
