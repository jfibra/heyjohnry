/**
 * Multi-currency totals. Amounts are never converted between currencies:
 * every total is kept per ISO code and shown side by side.
 */
import { cn } from "@/lib/studio/cn";
import { formatCurrency, toNumber } from "@/lib/studio/format";
import type { Numeric, ProjectFinancials, ProjectPaymentStatus } from "@/lib/studio/types";

export type MoneyTotals = Record<string, number>;

const cents = (n: number) => Math.round(n * 100) / 100;

export function addMoney(totals: MoneyTotals, currency: string | null | undefined, amount: Numeric | null | undefined): MoneyTotals {
  const code = currency || "USD";
  totals[code] = cents((totals[code] ?? 0) + toNumber(amount));
  return totals;
}

export function sumMoney<T>(
  rows: readonly T[],
  amount: (row: T) => Numeric | null | undefined,
  currency: (row: T) => string | null | undefined
): MoneyTotals {
  const totals: MoneyTotals = {};
  for (const row of rows) addMoney(totals, currency(row), amount(row));
  return totals;
}

/** Non-zero entries, largest first. */
export function moneyEntries(totals: MoneyTotals): [string, number][] {
  return Object.entries(totals)
    .filter(([, v]) => Math.abs(v) >= 0.005)
    .sort((a, b) => b[1] - a[1]);
}

export function formatMoney(totals: MoneyTotals, fallbackCurrency = "USD", opts?: { compact?: boolean }): string {
  const entries = moneyEntries(totals);
  if (!entries.length) return formatCurrency(0, Object.keys(totals)[0] ?? fallbackCurrency);
  return entries.map(([code, value]) => formatCurrency(value, code, opts)).join(" · ");
}

/** One line per currency (stacked) so mixed currencies are never added together. */
export function Money({
  totals,
  fallbackCurrency = "USD",
  compact,
  className,
}: {
  totals: MoneyTotals;
  fallbackCurrency?: string;
  compact?: boolean;
  className?: string;
}) {
  const entries = moneyEntries(totals);
  if (entries.length <= 1) {
    const [code, value] = entries[0] ?? [Object.keys(totals)[0] ?? fallbackCurrency, 0];
    return <span className={cn("tabular-nums", className)}>{formatCurrency(value, code, { compact })}</span>;
  }
  return (
    <span className={cn("inline-flex flex-col tabular-nums", className)}>
      {entries.map(([code, value]) => (
        <span key={code}>{formatCurrency(value, code, { compact })}</span>
      ))}
    </span>
  );
}

export interface FinancialRollup {
  projects: number;
  activeProjects: number;
  /** Sum of project budgets (contract value), cancelled projects excluded. */
  billed: MoneyTotals;
  /** Payments received (all projects). */
  paid: MoneyTotals;
  scheduled: MoneyTotals;
  overdue: MoneyTotals;
  /** budget − paid per project (from the view), cancelled projects excluded. */
  outstanding: MoneyTotals;
}

const ACTIVE = new Set(["planning", "in_progress", "on_hold"]);

/** Sums the per-project values of client_project_financials (no recomputation). */
export function rollupFinancials(rows: readonly ProjectFinancials[]): FinancialRollup {
  const r: FinancialRollup = { projects: 0, activeProjects: 0, billed: {}, paid: {}, scheduled: {}, overdue: {}, outstanding: {} };
  for (const row of rows) {
    r.projects += 1;
    if (ACTIVE.has(row.status)) r.activeProjects += 1;
    addMoney(r.paid, row.currency, row.paid_total);
    if (row.status === "cancelled") continue;
    addMoney(r.billed, row.currency, row.budget);
    addMoney(r.scheduled, row.currency, row.scheduled_total);
    addMoney(r.overdue, row.currency, row.overdue_total);
    addMoney(r.outstanding, row.currency, row.outstanding);
  }
  return r;
}

/**
 * Project payment status implied by its client_project_financials row
 * (overdue > paid in full > partially paid > unpaid).
 */
export function derivePaymentStatus(f: Pick<ProjectFinancials, "budget" | "paid_total" | "scheduled_total" | "overdue_total">): ProjectPaymentStatus {
  const budget = toNumber(f.budget);
  const paid = toNumber(f.paid_total);
  if (toNumber(f.overdue_total) > 0) return "overdue";
  if (paid > 0 && (budget > 0 ? paid >= budget : toNumber(f.scheduled_total) === 0)) return "paid";
  if (paid > 0) return "partially_paid";
  return "unpaid";
}

export function rollupByClient(rows: readonly ProjectFinancials[]): Map<string, FinancialRollup> {
  const groups = new Map<string, ProjectFinancials[]>();
  for (const row of rows) {
    if (!row.client_id) continue;
    const list = groups.get(row.client_id) ?? [];
    list.push(row);
    groups.set(row.client_id, list);
  }
  return new Map(Array.from(groups, ([id, list]) => [id, rollupFinancials(list)]));
}
