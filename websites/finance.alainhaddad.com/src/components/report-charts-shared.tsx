"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { ChartColors } from "@/lib/chart-colors";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

export function ChartCard({
  title,
  subtitle,
  children,
  empty,
  emptyText = "No data in this date range.",
  heightClass = "h-64",
  className,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  empty?: boolean;
  emptyText?: string;
  heightClass?: string;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "rounded-2xl border border-line bg-card p-4 shadow-card",
        className
      )}
    >
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">
          {title}
        </h2>
        {subtitle ? <span className="text-[11px] text-muted">{subtitle}</span> : null}
      </div>
      {empty ? (
        <div className="flex h-36 items-center justify-center rounded-xl border border-dashed border-line bg-surface/50 px-4 text-center text-sm text-muted">
          {emptyText}
        </div>
      ) : (
        <div className={cn("w-full", heightClass)}>{children}</div>
      )}
    </section>
  );
}

export function moneyTick(currency: string) {
  return (value: number) => {
    const abs = Math.abs(value);
    if (abs >= 1_000_000) {
      return `${value < 0 ? "−" : ""}${(abs / 1_000_000).toFixed(1)}M`;
    }
    if (abs >= 10_000) {
      return `${value < 0 ? "−" : ""}${(abs / 1_000).toFixed(0)}k`;
    }
    return formatMoney(Math.round(value * 100), currency);
  };
}

export function formatMajorMoney(value: number, currency: string): string {
  return formatMoney(Math.round(value * 100), currency);
}

type TooltipPayloadEntry = {
  name?: string;
  value?: number | string;
  color?: string;
  payload?: Record<string, unknown>;
  dataKey?: string;
};

export function ChartTooltip({
  active,
  payload,
  label,
  currency,
  mode = "money",
  total,
}: {
  active?: boolean;
  payload?: readonly TooltipPayloadEntry[];
  label?: string | number;
  currency: string;
  mode?: "money" | "count";
  total?: number;
}) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="min-w-[10rem] rounded-xl border border-line bg-card px-3 py-2.5 text-xs shadow-lg">
      {label != null && String(label).length > 0 ? (
        <p className="mb-1.5 font-semibold text-ink">{String(label)}</p>
      ) : null}
      <ul className="space-y-1">
        {payload.map((entry, idx) => {
          const num = Number(entry.value ?? 0);
          const formatted =
            mode === "count" ? num.toLocaleString("en-US") : formatMajorMoney(num, currency);
          const pct =
            total && total > 0 ? ` (${Math.round((Math.abs(num) / total) * 100)}%)` : "";
          const dotColor =
            entry.color && entry.color !== "#ffffff" && entry.color !== "#fff"
              ? entry.color
              : undefined;
          return (
            <li
              key={`${entry.dataKey ?? entry.name ?? idx}`}
              className="flex items-center justify-between gap-4"
            >
              <span className="flex items-center gap-1.5 text-muted">
                <span
                  className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: dotColor ?? "var(--ink)" }}
                />
                <span className="truncate">{entry.name ?? entry.dataKey}</span>
              </span>
              <span className="tabular font-semibold text-ink">
                {formatted}
                {pct ? <span className="font-normal text-muted">{pct}</span> : null}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export type DonutDatum = {
  name: string;
  value: number;
  color?: string;
  key?: string;
};

export function DonutChartCard({
  title,
  subtitle,
  data,
  currency,
  colors,
  mode = "money",
  centerLabel = "Total",
  onSelect,
}: {
  title: string;
  subtitle?: string;
  data: DonutDatum[];
  currency: string;
  colors: ChartColors;
  mode?: "money" | "count";
  centerLabel?: string;
  onSelect?: (item: DonutDatum, index: number) => void;
}) {
  const nonZero = data.filter((d) => d.value > 0);
  const total = nonZero.reduce((sum, d) => sum + d.value, 0);
  const formattedTotal =
    mode === "count" ? total.toLocaleString("en-US") : formatMajorMoney(total, currency);

  return (
    <ChartCard
      title={title}
      subtitle={subtitle}
      empty={nonZero.length === 0}
      heightClass="h-auto"
    >
      <div className="grid items-center gap-4 sm:grid-cols-[12rem_1fr]">
        <div className="relative mx-auto h-48 w-48">
          <ResponsiveContainer>
            <PieChart>
              <Pie
                data={nonZero}
                dataKey="value"
                nameKey="name"
                innerRadius={56}
                outerRadius={82}
                paddingAngle={nonZero.length > 1 ? 3 : 0}
                stroke="none"
                className={onSelect ? "cursor-pointer outline-none" : "outline-none"}
                onClick={(_, index) => {
                  const item = nonZero[index];
                  if (item && onSelect) onSelect(item, index);
                }}
              >
                {nonZero.map((entry, idx) => (
                  <Cell
                    key={entry.key ?? entry.name}
                    fill={entry.color ?? colors.palette[idx % colors.palette.length]}
                  />
                ))}
              </Pie>
              <Tooltip
                content={(props) => (
                  <ChartTooltip
                    active={props.active}
                    payload={props.payload as unknown as readonly TooltipPayloadEntry[] | undefined}
                    currency={currency}
                    mode={mode}
                    total={total}
                  />
                )}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-muted">
              {centerLabel}
            </span>
            <span className="tabular mt-0.5 text-sm font-semibold text-ink">
              {formattedTotal}
            </span>
          </div>
        </div>

        <ul className="space-y-1.5">
          {nonZero.map((entry, idx) => {
            const fill = entry.color ?? colors.palette[idx % colors.palette.length];
            const pct = total > 0 ? Math.round((entry.value / total) * 100) : 0;
            const formatted =
              mode === "count"
                ? entry.value.toLocaleString("en-US")
                : formatMajorMoney(entry.value, currency);
            const row = (
              <>
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: fill }}
                  />
                  <span className="truncate text-sm text-ink">{entry.name}</span>
                </span>
                <span className="tabular shrink-0 text-sm font-medium text-ink">
                  {formatted}{" "}
                  <span className="text-xs font-normal text-muted">({pct}%)</span>
                </span>
              </>
            );
            return (
              <li key={entry.key ?? entry.name}>
                {onSelect ? (
                  <button
                    type="button"
                    onClick={() => onSelect(entry, idx)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-1.5 text-left transition hover:bg-surface"
                  >
                    {row}
                  </button>
                ) : (
                  <div className="flex items-center justify-between gap-3 px-2.5 py-1">
                    {row}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </ChartCard>
  );
}

export type RankedBarDatum = {
  name: string;
  amount: number;
  color?: string;
  key?: string;
};

export function RankedBarsCard({
  title,
  subtitle,
  data,
  currency,
  colors,
  singleColor,
  onSelect,
}: {
  title: string;
  subtitle?: string;
  data: RankedBarDatum[];
  currency: string;
  colors: ChartColors;
  singleColor?: string;
  onSelect?: (item: RankedBarDatum, index: number) => void;
}) {
  const nonZero = data.filter((d) => d.amount > 0);
  const total = nonZero.reduce((sum, d) => sum + d.amount, 0);
  const max = nonZero.reduce((m, d) => Math.max(m, d.amount), 0);

  return (
    <ChartCard
      title={title}
      subtitle={subtitle}
      empty={nonZero.length === 0}
      heightClass="h-auto"
    >
      <ul className="space-y-2.5">
        {nonZero.map((item, idx) => {
          const fill =
            item.color ?? singleColor ?? colors.palette[idx % colors.palette.length];
          const widthPct = max > 0 ? Math.max(3, Math.round((item.amount / max) * 100)) : 0;
          const sharePct = total > 0 ? Math.round((item.amount / total) * 100) : 0;
          const content = (
            <div className="space-y-1">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate font-medium text-ink">{item.name}</span>
                <span className="tabular shrink-0 font-semibold text-ink">
                  {formatMajorMoney(item.amount, currency)}{" "}
                  <span className="text-xs font-normal text-muted">({sharePct}%)</span>
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface">
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: `${widthPct}%`, backgroundColor: fill }}
                />
              </div>
            </div>
          );

          return (
            <li key={item.key ?? item.name}>
              {onSelect ? (
                <button
                  type="button"
                  onClick={() => onSelect(item, idx)}
                  className="block w-full rounded-xl p-1.5 -mx-1.5 text-left transition hover:bg-surface"
                >
                  {content}
                </button>
              ) : (
                <div className="py-0.5">{content}</div>
              )}
            </li>
          );
        })}
      </ul>
    </ChartCard>
  );
}

export function monthBounds(month: string): { from: string; to: string } {
  const [yearText, monthText] = month.split("-");
  const year = Number(yearText);
  const monthNumber = Number(monthText);
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  return {
    from: `${month}-01`,
    to: `${month}-${String(lastDay).padStart(2, "0")}`,
  };
}

export function activityHref(rangeQuery: string, extra: Record<string, string>) {
  const params = new URLSearchParams(rangeQuery);
  for (const [key, value] of Object.entries(extra)) {
    if (value) params.set(key, value);
  }
  return `/activity?${params.toString()}`;
}

export function percentDelta(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return Math.round(((current - previous) / Math.abs(previous)) * 100);
}
