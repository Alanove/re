import { CashflowCharts } from "@/components/reports-detail-charts";
import { ReportRangeBar } from "@/components/report-range-bar";
import { householdCashAsOf } from "@/lib/cash-ledger-service";
import { formatMoney } from "@/lib/money";
import { listMoneyPlaceBalances } from "@/lib/money-places";
import { loadReportCashflow, type ReportPageSearch } from "@/lib/report-page";
import { leftoverByMonth, rangeTotals } from "@/lib/reports";
import { requireAdult } from "@/lib/session";

export default async function CashflowReportPage({
  searchParams,
}: {
  searchParams: Promise<ReportPageSearch>;
}) {
  const { member } = await requireAdult();
  const params = await searchParams;
  const currency = member.household.booksCurrency || member.household.currency;
  const [data, moneyPlaces] = await Promise.all([
    loadReportCashflow(member.householdId, params),
    listMoneyPlaceBalances(member.householdId),
  ]);
  const cashAtEnd = await householdCashAsOf(member.householdId, data.end);

  const current = rangeTotals(data.reportIncomes, data.reportExpenses);
  const previous = rangeTotals(data.prevIncomes, data.prevExpenses);
  const byMonth = leftoverByMonth(data.monthKeys, data.reportIncomes, data.reportExpenses).map(
    (row) => ({
      month: row.month,
      leftover: row.leftover / 100,
      income: row.income / 100,
      pocket: row.pocket / 100,
    })
  );

  const savingsRate =
    current.income > 0 ? Math.round((current.leftover / current.income) * 100) : null;
  const accountBalances = moneyPlaces
    .map((p) => ({ id: p.id, name: p.name, amount: Math.max(0, p.balance) / 100 }))
    .sort((a, b) => b.amount - a.amount);

  return (
    <div className="space-y-6">
      <header className="space-y-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Cashflow</h1>
          <p className="text-sm text-muted">
            Income, pocket spending, leftover trend, and live account balances.
          </p>
        </div>
        <ReportRangeBar range={data.range} from={data.from} to={data.to} />
      </header>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="Income"
          value={formatMoney(current.income, currency)}
          currentRaw={current.income}
          previousRaw={data.prev ? previous.income : null}
          sub={data.prev ? `Prev window ${formatMoney(previous.income, currency)}` : null}
        />
        <SummaryCard
          label="Pocket spending"
          value={formatMoney(current.pocket, currency)}
          currentRaw={current.pocket}
          previousRaw={data.prev ? previous.pocket : null}
          sub={data.prev ? `Prev window ${formatMoney(previous.pocket, currency)}` : null}
          invertDelta
        />
        <SummaryCard
          label="Cash at end of range"
          value={formatMoney(cashAtEnd, currency)}
          currentRaw={0}
          previousRaw={null}
          sub={null}
        />
        <SummaryCard
          label="Leftover"
          value={formatMoney(current.leftover, currency)}
          currentRaw={current.leftover}
          previousRaw={data.prev ? previous.leftover : null}
          sub={
            savingsRate !== null
              ? `${savingsRate}% of income kept`
              : data.prev
                ? `Prev window ${formatMoney(previous.leftover, currency)}`
                : null
          }
          emphasize={current.leftover >= 0 ? "ok" : "short"}
        />
      </section>

      <CashflowCharts
        currency={currency}
        rangeQuery={data.activityQuery}
        byMonth={byMonth}
        accounts={accountBalances}
      />
    </div>
  );
}

function SummaryCard({
  label,
  value,
  currentRaw,
  previousRaw,
  sub,
  emphasize,
  invertDelta,
}: {
  label: string;
  value: string;
  currentRaw: number;
  previousRaw: number | null;
  sub: string | null;
  emphasize?: "ok" | "short";
  invertDelta?: boolean;
}) {
  const delta =
    previousRaw !== null && previousRaw !== 0
      ? Math.round(((currentRaw - previousRaw) / Math.abs(previousRaw)) * 100)
      : null;
  const favorable = delta === null ? null : invertDelta ? delta <= 0 : delta >= 0;

  return (
    <div className="rounded-2xl border border-line bg-card p-4 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
        {delta !== null ? (
          <span
            className={`tabular rounded-full px-2 py-0.5 text-[11px] font-semibold ${
              favorable ? "bg-ok/10 text-ok-text" : "bg-short/10 text-short-text"
            }`}
          >
            {delta > 0 ? `+${delta}%` : `${delta}%`}
          </span>
        ) : null}
      </div>
      <p
        className={`tabular mt-1.5 text-xl font-semibold ${
          emphasize === "ok"
            ? "text-ok-text"
            : emphasize === "short"
              ? "text-short-text"
              : "text-ink"
        }`}
      >
        {value}
      </p>
      {sub ? <p className="mt-1 text-xs text-muted">{sub}</p> : null}
    </div>
  );
}
