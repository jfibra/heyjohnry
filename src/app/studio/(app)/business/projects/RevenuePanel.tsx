import { formatCurrency } from "@/lib/studio/format";
import type { ProjectFinancials } from "@/lib/studio/types";
import type { RevenueData } from "@/lib/studio/queries/business";
import { Card, CardBody, CardHeader } from "@/components/studio/ui/primitives";
import { StatCard } from "@/components/studio/ui/stat";
import { TrendChart } from "@/components/studio/charts";
import { ParamTabs } from "@/components/studio/business/ParamTabs";
import { rollupFinancials } from "@/components/studio/business/money";
import { monthLabel, shiftMonth } from "@/components/studio/business/dates";

/** Currencies that have revenue or open balances, the business default first. */
export function revenueCurrencies(revenue: RevenueData, financials: ProjectFinancials[], defaultCurrency: string): string[] {
  const rollup = rollupFinancials(financials);
  const totals = new Map<string, number>();
  for (const [code, byMonth] of Object.entries(revenue.paidByMonth)) totals.set(code, Object.values(byMonth).reduce((a, b) => a + b, 0));
  for (const code of [...Object.keys(rollup.outstanding), ...Object.keys(rollup.overdue)]) {
    if ((rollup.outstanding[code] ?? 0) > 0 || (rollup.overdue[code] ?? 0) > 0) totals.set(code, totals.get(code) ?? 0);
  }
  const list = Array.from(totals.keys()).sort((a, b) => (totals.get(b) ?? 0) - (totals.get(a) ?? 0));
  if (!list.includes(defaultCurrency)) list.push(defaultCurrency);
  return [defaultCurrency, ...list.filter((c) => c !== defaultCurrency)];
}

/**
 * Paid payments per month (last 12 months, by paid date in Asia/Manila) and
 * totals for one currency. Outstanding / overdue come from
 * client_project_financials (cancelled projects excluded).
 */
export function RevenuePanel({
  revenue,
  financials,
  currency,
  currencies,
}: {
  revenue: RevenueData;
  financials: ProjectFinancials[];
  currency: string;
  currencies: string[];
}) {
  const byMonth = revenue.paidByMonth[currency] ?? {};
  const thisMonth = byMonth[revenue.currentMonth] ?? 0;
  const lastMonth = byMonth[shiftMonth(revenue.currentMonth, -1)] ?? 0;
  const thisYear = Object.entries(byMonth)
    .filter(([m]) => m.startsWith(revenue.currentYear))
    .reduce((sum, [, v]) => sum + v, 0);
  const rollup = rollupFinancials(financials.filter((f) => f.currency === currency));
  const outstanding = rollup.outstanding[currency] ?? 0;
  const overdue = rollup.overdue[currency] ?? 0;
  const scheduled = rollup.scheduled[currency] ?? 0;

  const data = revenue.months.map((m) => ({
    label: monthLabel(m, "short"),
    tooltipLabel: monthLabel(m, "long", true),
    paid: byMonth[m] ?? 0,
  }));

  return (
    <Card>
      <CardHeader
        title="Revenue"
        description={`Payments marked paid, by month of payment (Asia/Manila).${currencies.length > 1 ? " Each currency is reported separately; amounts are never converted." : ""}`}
      />
      {currencies.length > 1 && <ParamTabs param="currency" label="Currency" className="px-5" tabs={currencies.map((c, i) => ({ label: c, value: i === 0 ? null : c }))} />}
      <CardBody className="space-y-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Paid this month" icon="Wallet" value={formatCurrency(thisMonth, currency)} current={thisMonth} previous={lastMonth} />
          <StatCard label={`Paid in ${revenue.currentYear}`} icon="Calendar" value={formatCurrency(thisYear, currency)} />
          <StatCard label="Outstanding" icon="DollarSign" value={formatCurrency(outstanding, currency)} hint={`Budget not yet paid · ${formatCurrency(scheduled, currency)} scheduled`} />
          <StatCard label="Overdue" icon="AlertTriangle" value={formatCurrency(overdue, currency)} hint={overdue > 0 ? "Scheduled payments past due" : "Nothing overdue"} />
        </div>
        <TrendChart
          kind="bar"
          data={data}
          series={[{ key: "paid", label: `Paid (${currency})` }]}
          format="currency"
          currency={currency}
          ariaLabel={`Paid revenue in ${currency} per month for the last 12 months`}
          emptyMessage="No payments marked paid in the last 12 months. Record payments on a project to see revenue here."
          height={240}
        />
      </CardBody>
    </Card>
  );
}
