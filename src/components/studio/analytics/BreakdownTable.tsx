import type { ReactNode } from "react";
import { formatNumber, formatPercent, safeRatio } from "@/lib/studio/format";
import type { BreakdownRow } from "@/lib/studio/types";
import type { StudioIconName } from "@/components/studio/icons";
import { EmptyState, Table, TBody, TD, TH, THead, TR } from "@/components/studio/ui";

/**
 * Sessions breakdown table (channel, referrer, UTM, country, device…) with
 * engagement and conversion figures per row, exactly as the RPC returns them.
 */
export function BreakdownTable({
  rows,
  dimensionLabel,
  renderKey,
  emptyIcon = "BarChart3",
  emptyTitle = "No data for this period",
  emptyDescription,
  showPageviews = false,
  caption,
}: {
  rows: BreakdownRow[];
  dimensionLabel: string;
  renderKey?: (key: string, row: BreakdownRow) => ReactNode;
  emptyIcon?: StudioIconName;
  emptyTitle?: string;
  emptyDescription?: string;
  showPageviews?: boolean;
  caption?: string;
}) {
  if (rows.length === 0) {
    return <EmptyState icon={emptyIcon} title={emptyTitle} description={emptyDescription} className="py-10" />;
  }
  const total = rows.reduce((sum, r) => sum + r.sessions, 0);
  return (
    <Table>
      {caption && <caption className="sr-only">{caption}</caption>}
      <THead>
        <tr>
          <TH>{dimensionLabel}</TH>
          <TH align="right">Sessions</TH>
          <TH align="right" className="hidden sm:table-cell">
            Visitors
          </TH>
          {showPageviews && (
            <TH align="right" className="hidden md:table-cell">
              Pageviews
            </TH>
          )}
          <TH align="right" title="Engaged sessions ÷ sessions">
            Engaged
          </TH>
          <TH align="right" title="Sessions with a conversion (conversion rate)">
            Conversions
          </TH>
        </tr>
      </THead>
      <TBody>
        {rows.map((row) => {
          const share = safeRatio(row.sessions, total);
          const convRate = safeRatio(row.conversions, row.sessions);
          return (
            <TR key={row.key}>
              <TD className="max-w-[260px] py-2.5 text-[13px] text-zinc-800">{renderKey ? renderKey(row.key, row) : <span className="block truncate">{row.key}</span>}</TD>
              <TD align="right" className="py-2.5">
                <span className="font-medium text-zinc-900">{formatNumber(row.sessions)}</span>
                <span className="ml-1.5 hidden text-[11px] text-zinc-500 sm:inline">{formatPercent(share)}</span>
              </TD>
              <TD align="right" className="hidden py-2.5 sm:table-cell">
                {formatNumber(row.visitors)}
              </TD>
              {showPageviews && (
                <TD align="right" className="hidden py-2.5 md:table-cell">
                  {formatNumber(row.pageviews)}
                </TD>
              )}
              <TD align="right" className="py-2.5">
                {formatPercent(safeRatio(row.engaged_sessions, row.sessions))}
              </TD>
              <TD align="right" className="py-2.5">
                {formatNumber(row.conversions)}
                {row.conversions > 0 && <span className="ml-1.5 text-[11px] text-zinc-500">{formatPercent(convRate)}</span>}
              </TD>
            </TR>
          );
        })}
      </TBody>
    </Table>
  );
}
