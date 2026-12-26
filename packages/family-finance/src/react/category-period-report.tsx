"use client";

import { useMemo, useState } from "react";
import { formatMoney } from "../home.js";
import {
  categorySpendByPeriod,
  defaultCategoryId,
  formatPeriodLabel,
  periodKeysForSpendingRange,
  spendingInRange,
  type PeriodGrain,
  type SpendingRangeId,
  type SpendingReportRow,
} from "../reports.js";
import { cn } from "./cn.js";

const GRAINS: Array<{ id: PeriodGrain; label: string }> = [
  { id: "month", label: "By month" },
  { id: "year", label: "By year" },
];

export function CategoryPeriodReport({
  rows,
  currency,
  range,
  showRange = false,
  onRangeChange,
  title = "Category by month or year",
  description = "Pick a category such as Fuel and see how much it cost across months or years.",
  empty = "No category spending in this range.",
  pickerLabel = "Category",
  preferredName = "Fuel",
}: {
  rows: SpendingReportRow[];
  currency: string;
  range: SpendingRangeId;
  showRange?: boolean;
  onRangeChange?: (range: SpendingRangeId) => void;
  title?: string;
  description?: string;
  empty?: string;
  pickerLabel?: string;
  preferredName?: string;
}) {
  const money = (amount: number) => formatMoney(amount, currency);
  const ranged = useMemo(() => spendingInRange(rows, range), [rows, range]);
  const [grain, setGrain] = useState<PeriodGrain>("month");
  const periodKeys = useMemo(() => periodKeysForSpendingRange(ranged, range, grain), [ranged, range, grain]);
  const series = useMemo(() => categorySpendByPeriod(ranged, grain, periodKeys), [ranged, grain, periodKeys]);
  const [categoryId, setCategoryId] = useState("");
  const selectedId = series.some((row) => row.categoryId === categoryId)
    ? categoryId
    : defaultCategoryId(series, preferredName);
  const selected = series.find((row) => row.categoryId === selectedId) ?? null;
  const max = selected ? Math.max(0, ...selected.amounts) : 0;
  const ranges: Array<{ id: SpendingRangeId; label: string }> = [
    { id: "this_month", label: "This month" },
    { id: "last_month", label: "Last month" },
    { id: "this_year", label: "This year" },
    { id: "last_year", label: "Last year" },
    { id: "all", label: "All time" },
  ];

  return (
    <section className="space-y-4 rounded-2xl border border-line bg-card p-4 shadow-card">
      <div className="space-y-1">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">{title}</h2>
        <p className="text-sm text-muted">{description}</p>
      </div>

      {showRange ? (
        <div className="flex flex-wrap gap-1.5">
          {ranges.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={range === item.id}
              onClick={() => onRangeChange?.(item.id)}
              className={cn(
                "rounded-full px-3 py-1.5 text-sm font-medium",
                range === item.id ? "bg-ink text-on-ink" : "border border-line bg-card text-muted",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}

      <div className="flex flex-wrap gap-1.5">
        {GRAINS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={grain === item.id}
            onClick={() => setGrain(item.id)}
            className={cn(
              "rounded-full px-3 py-1.5 text-sm font-medium",
              grain === item.id ? "bg-ink text-on-ink" : "border border-line bg-card text-muted",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {series.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line bg-surface/50 p-4 text-sm text-muted">
          {empty}
        </p>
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
                  {row.categoryName} · {money(row.total)}
                </option>
              ))}
            </select>
          </label>

          {selected ? (
            <div className="space-y-3">
              <p className="text-sm">
                {selected.categoryName} total {money(selected.total)}
              </p>
              <ul className="space-y-2.5">
                {periodKeys.map((period, index) => {
                  const amount = selected.amounts[index] ?? 0;
                  const widthPct = max > 0 ? Math.max(amount > 0 ? 3 : 0, Math.round((amount / max) * 100)) : 0;
                  return (
                    <li key={period} className="space-y-1">
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="font-medium text-ink">{formatPeriodLabel(period)}</span>
                        <span className="tabular shrink-0 font-semibold text-ink">{money(amount)}</span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface">
                        <div className="h-full rounded-full bg-ink" style={{ width: `${widthPct}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}

          {periodKeys.length > 1 ? (
            <div className="overflow-x-auto">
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
                      <td className="py-2 pr-3 font-medium text-ink">{row.categoryName}</td>
                      {row.amounts.map((amount, index) => (
                        <td key={`${row.categoryId}-${periodKeys[index]}`} className="tabular px-2 py-2 text-right text-ink">
                          {amount ? money(amount) : "—"}
                        </td>
                      ))}
                      <td className="tabular py-2 pl-3 text-right font-semibold text-ink">{money(row.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
