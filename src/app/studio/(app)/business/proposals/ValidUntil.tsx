import { formatDate } from "@/lib/studio/format";
import { StudioIcon } from "@/components/studio/icons";

/** Validity date; lapsed open proposals get a warning icon + "Expired" label (never colour alone). */
export function ValidUntil({ date, past }: { date: string | null; past: boolean }) {
  if (!date) return <span className="text-zinc-400">—</span>;
  if (!past) return <span className="text-zinc-600">{formatDate(date)}</span>;
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-red-50 px-1.5 py-0.5 font-medium text-red-700">
      <StudioIcon name="AlertTriangle" className="h-3.5 w-3.5" />
      Expired · {formatDate(date)}
    </span>
  );
}
