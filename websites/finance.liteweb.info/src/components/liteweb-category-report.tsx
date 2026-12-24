"use client";

import { useMemo, useState } from "react";
import { formatMoney } from "@/vendor/family-finance/index.js";
import {
  categorySpendByPeriod,
  defaultCategoryId,
  formatPeriodLabel,
  periodKeysForSpendingRange,
  spendingInRange,
  type PeriodGrain,
  type SpendingRangeId,
  type SpendingReportRow,
} from "@/vendor/family-finance/reports.js";

const RANGES: Array<{ id: SpendingRangeId; label: string }> = [
  { id: "this_month", label: "This month" },
  { id: "last_month", label: "Last month" },
  { id: "this_year", label: "This year" },
  { id: "last_year", label: "Last year" },
  { id: "all", label: "All time" },
];

const GRAINS: Array<{ id: PeriodGrain; label: string }> = [
  { id: "month", label: "By month" },
  { id: "year", label: "By year" },
];

export function LitewebCategoryReport({
  rows,
  currency,
}: {
  rows: SpendingReportRow[];
  currency: string;
}) {
  const money = (amount: number) => formatMoney(amount, currency);
  const [range, setRange] = useState<SpendingRangeId>("this_year");
  const [grain, setGrain] = useState<PeriodGrain>("month");
  const ranged = useMemo(() => spendingInRange(rows, range), [rows, range]);
  const periodKeys = useMemo(
    () => periodKeysForSpendingRange(ranged, range, grain),
    [ranged, range, grain],
  );
  const series = useMemo(() => categorySpendByPeriod(ranged, grain, periodKeys), [ranged, grain, periodKeys]);
  const [categoryId, setCategoryId] = useState("");
  const selectedId = series.some((row) => row.categoryId === categoryId)
    ? categoryId
    : defaultCategoryId(series);
  const selected = series.find((row) => row.categoryId === selectedId) ?? null;
  const max = selected ? Math.max(0, ...selected.amounts) : 0;

  return (
    <div className="ff-screen">
      <style>{`
        .lw-report { max-width: 64rem; margin: 0 auto; display: grid; gap: 1rem; }
        .lw-report h1 { margin: 0; font-size: 1.5rem; }
        .lw-report p.lead { margin: 0.35rem 0 0; color: #525866; }
        .lw-chips { display: flex; flex-wrap: wrap; gap: 0.4rem; }
        .lw-chips button { border: 1px solid #e2e5eb; background: #fff; color: #525866; border-radius: 999px; padding: 0.4rem 0.8rem; font: inherit; font-size: 0.9rem; }
        .lw-chips button.on { background: #0f172a; color: #fff; border-color: #0f172a; }
        .lw-card { background: #fff; border: 1px solid #e2e5eb; border-radius: 1.25rem; padding: 1.1rem; box-shadow: 0 1px 2px rgba(15, 23, 42, 0.05); }
        .lw-card h2 { margin: 0 0 0.35rem; font-size: 0.78rem; letter-spacing: 0.04em; text-transform: uppercase; color: #525866; }
        .lw-card label { display: grid; gap: 0.35rem; max-width: 22rem; font-size: 0.9rem; font-weight: 600; }
        .lw-card select { font: inherit; font-weight: 500; min-height: 44px; border: 1px solid #e2e5eb; border-radius: 0.75rem; padding: 0.55rem 0.7rem; }
        .lw-bars { list-style: none; margin: 0.9rem 0 0; padding: 0; display: grid; gap: 0.7rem; }
        .lw-bars li { display: grid; gap: 0.3rem; }
        .lw-row { display: flex; justify-content: space-between; gap: 0.75rem; font-size: 0.95rem; }
        .lw-track { height: 0.65rem; background: #f5f6f8; border-radius: 999px; overflow: hidden; }
        .lw-fill { height: 100%; background: #0f172a; border-radius: 999px; }
        .lw-table-wrap { overflow-x: auto; }
        .lw-table { width: 100%; border-collapse: collapse; font-size: 0.9rem; }
        .lw-table th, .lw-table td { padding: 0.45rem 0.5rem; border-bottom: 1px solid #e2e5eb; text-align: right; white-space: nowrap; }
        .lw-table th:first-child, .lw-table td:first-child { text-align: left; }
        .lw-table button { border: 0; background: none; padding: 0; font: inherit; font-weight: 650; color: inherit; cursor: pointer; }
        .tabular { font-variant-numeric: tabular-nums; }
      `}</style>
      <div className="lw-report">
        <header>
          <h1>Reports</h1>
          <p className="lead">See how much a category such as Fuel costs across months or years.</p>
        </header>

        <div className="lw-chips" role="group" aria-label="Date range">
          {RANGES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={range === item.id ? "on" : ""}
              aria-pressed={range === item.id}
              onClick={() => setRange(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <section className="lw-card">
          <h2>Category by month or year</h2>
          <div className="lw-chips" role="group" aria-label="Group by">
            {GRAINS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={grain === item.id ? "on" : ""}
                aria-pressed={grain === item.id}
                onClick={() => setGrain(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>

          {series.length === 0 ? (
            <p className="ff-muted" style={{ marginTop: "1rem" }}>
              No category spending in this range.
            </p>
          ) : (
            <>
              <label style={{ marginTop: "1rem" }}>
                Category
                <select value={selectedId} onChange={(event) => setCategoryId(event.target.value)}>
                  {series.map((row) => (
                    <option key={row.categoryId} value={row.categoryId}>
                      {row.categoryName} · {money(row.total)}
                    </option>
                  ))}
                </select>
              </label>

              {selected ? (
                <>
                  <p style={{ margin: "0.9rem 0 0" }}>
                    {selected.categoryName} total {money(selected.total)}
                  </p>
                  <ul className="lw-bars">
                    {periodKeys.map((period, index) => {
                      const amount = selected.amounts[index] ?? 0;
                      const widthPct = max > 0 ? Math.max(amount > 0 ? 3 : 0, Math.round((amount / max) * 100)) : 0;
                      return (
                        <li key={period}>
                          <div className="lw-row">
                            <span>{formatPeriodLabel(period)}</span>
                            <span className="tabular">{money(amount)}</span>
                          </div>
                          <div className="lw-track">
                            <div className="lw-fill" style={{ width: `${widthPct}%` }} />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </>
              ) : null}

              {periodKeys.length > 1 ? (
                <div className="lw-table-wrap" style={{ marginTop: "1.1rem" }}>
                  <table className="lw-table">
                    <thead>
                      <tr>
                        <th>Category</th>
                        {periodKeys.map((period) => (
                          <th key={period}>{formatPeriodLabel(period)}</th>
                        ))}
                        <th>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {series.map((row) => (
                        <tr key={row.categoryId}>
                          <td>
                            <button type="button" onClick={() => setCategoryId(row.categoryId)}>
                              {row.categoryName}
                            </button>
                          </td>
                          {row.amounts.map((amount, index) => (
                            <td key={`${row.categoryId}-${periodKeys[index]}`} className="tabular">
                              {amount ? money(amount) : "—"}
                            </td>
                          ))}
                          <td className="tabular">{money(row.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
