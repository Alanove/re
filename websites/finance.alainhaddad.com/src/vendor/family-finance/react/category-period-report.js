"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useMemo, useState } from "react";
import { formatMoney } from "../home.js";
import { categorySpendByPeriod, defaultCategoryId, formatPeriodLabel, periodKeysForSpendingRange, spendingInRange, } from "../reports.js";
import { cn } from "./cn.js";
const GRAINS = [
    { id: "month", label: "By month" },
    { id: "year", label: "By year" },
];
export function CategoryPeriodReport({ rows, currency, range, showRange = false, onRangeChange, title = "Category by month or year", description = "Pick a category such as Fuel and see how much it cost across months or years.", empty = "No category spending in this range.", pickerLabel = "Category", preferredName = "Fuel", }) {
    const money = (amount) => formatMoney(amount, currency);
    const ranged = useMemo(() => spendingInRange(rows, range), [rows, range]);
    const [grain, setGrain] = useState("month");
    const periodKeys = useMemo(() => periodKeysForSpendingRange(ranged, range, grain), [ranged, range, grain]);
    const series = useMemo(() => categorySpendByPeriod(ranged, grain, periodKeys), [ranged, grain, periodKeys]);
    const [categoryId, setCategoryId] = useState("");
    const selectedId = series.some((row) => row.categoryId === categoryId)
        ? categoryId
        : defaultCategoryId(series, preferredName);
    const selected = series.find((row) => row.categoryId === selectedId) ?? null;
    const max = selected ? Math.max(0, ...selected.amounts) : 0;
    const ranges = [
        { id: "this_month", label: "This month" },
        { id: "last_month", label: "Last month" },
        { id: "this_year", label: "This year" },
        { id: "last_year", label: "Last year" },
        { id: "all", label: "All time" },
    ];
    return (_jsxs("section", { className: "space-y-4 rounded-2xl border border-line bg-card p-4 shadow-card", children: [_jsxs("div", { className: "space-y-1", children: [_jsx("h2", { className: "text-sm font-semibold uppercase tracking-wide text-muted", children: title }), _jsx("p", { className: "text-sm text-muted", children: description })] }), showRange ? (_jsx("div", { className: "flex flex-wrap gap-1.5", children: ranges.map((item) => (_jsx("button", { type: "button", "aria-pressed": range === item.id, onClick: () => onRangeChange?.(item.id), className: cn("rounded-full px-3 py-1.5 text-sm font-medium", range === item.id ? "bg-ink text-on-ink" : "border border-line bg-card text-muted"), children: item.label }, item.id))) })) : null, _jsx("div", { className: "flex flex-wrap gap-1.5", children: GRAINS.map((item) => (_jsx("button", { type: "button", "aria-pressed": grain === item.id, onClick: () => setGrain(item.id), className: cn("rounded-full px-3 py-1.5 text-sm font-medium", grain === item.id ? "bg-ink text-on-ink" : "border border-line bg-card text-muted"), children: item.label }, item.id))) }), series.length === 0 ? (_jsx("p", { className: "rounded-2xl border border-dashed border-line bg-surface/50 p-4 text-sm text-muted", children: empty })) : (_jsxs(_Fragment, { children: [_jsxs("label", { className: "block max-w-sm space-y-1 text-sm", children: [_jsx("span", { className: "font-medium text-ink", children: pickerLabel }), _jsx("select", { value: selectedId, onChange: (event) => setCategoryId(event.target.value), className: "h-11 w-full rounded-xl border border-line bg-card px-3 text-sm text-ink", children: series.map((row) => (_jsxs("option", { value: row.categoryId, children: [row.categoryName, " \u00B7 ", money(row.total)] }, row.categoryId))) })] }), selected ? (_jsxs("div", { className: "space-y-3", children: [_jsxs("p", { className: "text-sm", children: [selected.categoryName, " total ", money(selected.total)] }), _jsx("ul", { className: "space-y-2.5", children: periodKeys.map((period, index) => {
                                    const amount = selected.amounts[index] ?? 0;
                                    const widthPct = max > 0 ? Math.max(amount > 0 ? 3 : 0, Math.round((amount / max) * 100)) : 0;
                                    return (_jsxs("li", { className: "space-y-1", children: [_jsxs("div", { className: "flex items-baseline justify-between gap-3 text-sm", children: [_jsx("span", { className: "font-medium text-ink", children: formatPeriodLabel(period) }), _jsx("span", { className: "tabular shrink-0 font-semibold text-ink", children: money(amount) })] }), _jsx("div", { className: "h-2.5 w-full overflow-hidden rounded-full bg-surface", children: _jsx("div", { className: "h-full rounded-full bg-ink", style: { width: `${widthPct}%` } }) })] }, period));
                                }) })] })) : null, periodKeys.length > 1 ? (_jsx("div", { className: "overflow-x-auto", children: _jsxs("table", { className: "min-w-full text-left text-sm", children: [_jsx("thead", { children: _jsxs("tr", { className: "border-b border-line text-xs uppercase tracking-wide text-muted", children: [_jsx("th", { className: "py-2 pr-3 font-semibold", children: pickerLabel }), periodKeys.map((period) => (_jsx("th", { className: "px-2 py-2 text-right font-semibold", children: formatPeriodLabel(period) }, period))), _jsx("th", { className: "py-2 pl-3 text-right font-semibold", children: "Total" })] }) }), _jsx("tbody", { children: series.map((row) => (_jsxs("tr", { className: "border-b border-line/70", children: [_jsx("td", { className: "py-2 pr-3 font-medium text-ink", children: row.categoryName }), row.amounts.map((amount, index) => (_jsx("td", { className: "tabular px-2 py-2 text-right text-ink", children: amount ? money(amount) : "—" }, `${row.categoryId}-${periodKeys[index]}`))), _jsx("td", { className: "tabular py-2 pl-3 text-right font-semibold text-ink", children: money(row.total) })] }, row.categoryId))) })] }) })) : null] }))] }));
}
