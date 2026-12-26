"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChartCard,
  ChartTooltip,
  activityHref,
  moneyTick,
  monthBounds,
} from "@/components/report-charts-shared";
import { useChartColors } from "@/lib/chart-colors";
import { formatMoney } from "@/lib/money";
import {
  categorySpendByPeriod,
  defaultCategoryId,
  formatPeriodLabel,
  periodKeysFromMonthKeys,
  type PeriodGrain,
  type SpendingReportRow,
} from "@/vendor/family-finance/reports.js";

const GRAINS: Array<{ id: PeriodGrain; label: string }> = [
  { id: "month", label: "By month" },
  { id: "year", label: "By year" },
];

export function CategoryOverTime({
  rows,
  monthKeys,
  currency,
  rangeQuery,
  title = "Category by month or year",
  description = "Pick a category such as Fuel and see how much it cost across months or years.",
  empty = "No category spending in this range.",
  pickerLabel = "Category",
  preferredName = "Fuel",
  seriesName,
  fill,
  activityFor,
}: {
  rows: SpendingReportRow[];
  monthKeys: string[];
  currency: string;
  rangeQuery: string;
  title?: string;
  description?: string;
  empty?: string;
  pickerLabel?: string;
  preferredName?: string;
  seriesName?: string;
  fill?: string;
  activityFor?: (categoryId: string) => Record<string, string>;
}) {
  const router = useRouter();
  const colors = useChartColors();
  const tick = moneyTick(currency);
  const barFill = fill ?? colors.spending;
  const [grain, setGrain] = useState<PeriodGrain>("month");
  const periodKeys = useMemo(() => periodKeysFromMonthKeys(monthKeys, grain), [monthKeys, grain]);
  const series = useMemo(() => categorySpendByPeriod(rows, grain, periodKeys), [rows, grain, periodKeys]);
  const [categoryId, setCategoryId] = useState("");
  const selectedId = series.some((row) => row.categoryId === categoryId)
    ? categoryId
    : defaultCategoryId(series, preferredName);
  const selected = series.find((row) => row.categoryId === selectedId) ?? null;
  const chartData =
    selected?.amounts.map((amount, index) => ({
      period: periodKeys[index] ?? "",
      label: formatPeriodLabel(periodKeys[index] ?? ""),
      amount: amount / 100,
    })) ?? [];

  function openPeriod(period: string) {
    if (!selected) return;
    const extra = activityFor?.(selected.categoryId) ?? {
      filter: "all",
      category: selected.categoryId,
    };
    if (grain === "month") {
      const bounds = monthBounds(period);
      router.push(
        activityHref(rangeQuery, {
          ...extra,
          range: "custom",
          from: bounds.from,
          to: bounds.to,
        }),
      );
      return;
    }
    router.push(
      activityHref(rangeQuery, {
        ...extra,
        range: "custom",
        from: `${period}-01-01`,
        to: `${period}-12-31`,
      }),
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
            {title}
          </h2>
          <p className="text-sm text-muted">
            {description}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {GRAINS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={grain === item.id}
              onClick={() => setGrain(item.id)}
              className={`rounded-full px-3 py-1.5 text-sm font-medium ${
                grain === item.id ? "bg-ink text-on-ink" : "border border-line bg-card text-ink"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {series.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-card p-4 text-sm text-muted">
          {empty}
        </div>
      ) : (
        <>
          <label className="block max-w-sm space-y-1 text-sm">
            <span className="font-medium text-ink">{pickerLabel}</span>
            <select
              value={selectedId}
              onChange={(event) => setCategoryId(event.target.value)}
              className="h-11 w-full rounded-xl border border-line bg-card px-3 text-sm text-ink"
            >
              {series.map((row) => (
                <option key={row.categoryId} value={row.categoryId}>
                  {row.categoryName} · {formatMoney(row.total, currency)}
                </option>
              ))}
            </select>
          </label>

          <ChartCard
            title={selected ? `${selected.categoryName} ${grain === "year" ? "by year" : "by month"}` : pickerLabel}
            subtitle="Tap a bar to open Activity"
            empty={!selected || chartData.every((row) => row.amount === 0)}
            heightClass="h-72"
          >
            <ResponsiveContainer>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke={colors.line} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: colors.muted }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: colors.muted }}
                  tickFormatter={tick}
                  axisLine={false}
                  tickLine={false}
                  width={72}
                />
                <Tooltip
                  cursor={{ fill: colors.cursor }}
                  content={(p) => (
                    <ChartTooltip
                      active={p.active}
                      payload={p.payload as never}
                      label={p.label}
                      currency={currency}
                    />
                  )}
                />
                <Bar
                  dataKey="amount"
                  name={selected?.categoryName ?? seriesName ?? pickerLabel}
                  fill={barFill}
                  radius={[6, 6, 0, 0]}
                  className="cursor-pointer"
                  onClick={(data) => openPeriod((data as { period?: string }).period ?? "")}
                />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          {periodKeys.length > 1 ? (
            <div className="overflow-x-auto rounded-2xl border border-line bg-card p-4 shadow-card">
              <table className="min-w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-xs uppercase tracking-wide text-muted">
                    <th className="py-2 pr-3 font-semibold">{pickerLabel}</th>
                    {periodKeys.map((period) => (
                      <th key={period} className="px-2 py-2 text-right font-semibold">
                        {formatPeriodLabel(period)}
                      </th>
                    ))}
                    <th className="py-2 pl-3 text-right font-semibold">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {series.map((row) => (
                    <tr key={row.categoryId} className="border-b border-line/70">
                      <td className="py-2 pr-3">
                        <button
                          type="button"
                          className="font-medium text-ink underline-offset-2 hover:underline"
                          onClick={() => setCategoryId(row.categoryId)}
                        >
                          {row.categoryName}
                        </button>
                      </td>
                      {row.amounts.map((amount, index) => (
                        <td
                          key={`${row.categoryId}-${periodKeys[index]}`}
                          className="tabular px-2 py-2 text-right text-ink"
                        >
                          {amount ? formatMoney(amount, currency) : "—"}
                        </td>
                      ))}
                      <td className="tabular py-2 pl-3 text-right font-semibold text-ink">
                        {formatMoney(row.total, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : selected ? (
            <p className="text-sm text-muted">
              {selected.categoryName} total {formatMoney(selected.total, currency)}. Choose This
              year or All time to compare {grain === "year" ? "years" : "months"}.
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}
