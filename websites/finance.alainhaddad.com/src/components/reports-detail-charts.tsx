"use client";

import { useRouter } from "next/navigation";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChartCard,
  ChartTooltip,
  DonutChartCard,
  RankedBarsCard,
  activityHref,
  moneyTick,
  monthBounds,
} from "@/components/report-charts-shared";
import { useChartColors } from "@/lib/chart-colors";

function useMoneyChart(currency: string, rangeQuery: string) {
  const router = useRouter();
  const colors = useChartColors();
  const tick = moneyTick(currency);
  function href(extra: Record<string, string>) {
    return activityHref(rangeQuery, extra);
  }
  function openMonth(month?: string, filter = "all") {
    if (!month) return;
    const bounds = monthBounds(month);
    router.push(
      href({
        filter,
        range: "custom",
        from: bounds.from,
        to: bounds.to,
      })
    );
  }
  return { router, tick, href, openMonth, colors };
}

export function CashflowCharts({
  currency,
  rangeQuery,
  byMonth,
  accounts = [],
}: {
  currency: string;
  rangeQuery: string;
  byMonth: { month: string; leftover: number; income: number; pocket: number }[];
  accounts?: { id: string; name: string; amount: number }[];
}) {
  const { router, tick, openMonth, colors } = useMoneyChart(currency, rangeQuery);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ChartCard
        title="Income vs pocket spending & leftover trend"
        subtitle="Tap a bar to view month"
        empty={byMonth.length === 0}
        heightClass="h-72"
        className="lg:col-span-2"
      >
        <ResponsiveContainer>
          <ComposedChart data={byMonth}>
            <CartesianGrid strokeDasharray="3 3" stroke={colors.line} vertical={false} />
            <XAxis
              dataKey="month"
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
            <ReferenceLine y={0} stroke={colors.line} />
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
            <Legend wrapperStyle={{ fontSize: 12, color: colors.muted }} />
            <Bar
              dataKey="income"
              fill={colors.income}
              name="Income"
              radius={[6, 6, 0, 0]}
              className="cursor-pointer"
              onClick={(data) => openMonth((data as { month?: string }).month)}
            />
            <Bar
              dataKey="pocket"
              fill={colors.spending}
              name="Pocket spending"
              radius={[6, 6, 0, 0]}
              className="cursor-pointer"
              onClick={(data) => openMonth((data as { month?: string }).month)}
            />
            <Line
              type="monotone"
              dataKey="leftover"
              name="Leftover"
              stroke={colors.warning}
              strokeWidth={2.5}
              dot={{ r: 3.5, fill: colors.warning, strokeWidth: 0 }}
              activeDot={{ r: 5 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard
        title="Monthly surplus / deficit"
        subtitle="Tap a bar to view month"
        empty={byMonth.length === 0}
      >
        <ResponsiveContainer>
          <BarChart data={byMonth}>
            <CartesianGrid strokeDasharray="3 3" stroke={colors.line} vertical={false} />
            <XAxis
              dataKey="month"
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
            <ReferenceLine y={0} stroke={colors.muted} strokeOpacity={0.5} />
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
              dataKey="leftover"
              name="Leftover"
              radius={[6, 6, 6, 6]}
              className="cursor-pointer"
              onClick={(data) => openMonth((data as { month?: string }).month)}
            >
              {byMonth.map((row) => (
                <Cell
                  key={row.month}
                  fill={row.leftover < 0 ? colors.negative : colors.income}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <RankedBarsCard
        title="Cash by account today"
        subtitle="Tap an account for statement"
        currency={currency}
        colors={colors}
        data={accounts.map((acc) => ({
          key: acc.id,
          name: acc.name,
          amount: acc.amount,
        }))}
        onSelect={(item) => {
          if (item.key) router.push(`/activity?place=${item.key}`);
        }}
      />
    </div>
  );
}

export function IncomeCharts({
  currency,
  rangeQuery,
  byKind,
  byMonth,
  byMember,
}: {
  currency: string;
  rangeQuery: string;
  byKind: { kind: string; filter: string; amount: number }[];
  byMonth: { month: string; amount: number }[];
  byMember: { name: string; amount: number; memberId: string }[];
}) {
  const { router, tick, href, colors } = useMoneyChart(currency, rangeQuery);
  const kindColors = [colors.income, colors.spending, colors.accent];

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ChartCard
        title="Income over time"
        subtitle="Monthly trend"
        empty={byMonth.every((row) => row.amount === 0)}
        heightClass="h-72"
        className="lg:col-span-2"
      >
        <ResponsiveContainer>
          <AreaChart data={byMonth}>
            <defs>
              <linearGradient id="incomeAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={colors.income} stopOpacity={0.35} />
                <stop offset="95%" stopColor={colors.income} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke={colors.line} vertical={false} />
            <XAxis
              dataKey="month"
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
              content={(p) => (
                <ChartTooltip
                  active={p.active}
                  payload={p.payload as never}
                  label={p.label}
                  currency={currency}
                />
              )}
            />
            <Area
              type="monotone"
              dataKey="amount"
              name="Income"
              stroke={colors.income}
              strokeWidth={2.5}
              fill="url(#incomeAreaGrad)"
              dot={{ r: 3.5, fill: colors.income, strokeWidth: 0 }}
              activeDot={{ r: 5 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>

      <DonutChartCard
        title="Income by kind"
        subtitle="Tap a slice for Activity"
        currency={currency}
        colors={colors}
        centerLabel="Income"
        data={byKind.map((row, idx) => ({
          key: row.filter,
          name: row.kind,
          value: row.amount,
          color: kindColors[idx % kindColors.length],
        }))}
        onSelect={(item) => router.push(href({ filter: item.key ?? "all" }))}
      />

      <DonutChartCard
        title="Income by member"
        subtitle="Tap a slice for Activity"
        currency={currency}
        colors={colors}
        centerLabel="Members"
        data={byMember.map((row) => ({
          key: row.memberId,
          name: row.name,
          value: row.amount,
        }))}
        onSelect={(item) =>
          router.push(href({ filter: "all", member: item.key ?? "" }))
        }
      />
    </div>
  );
}

export function SpendingCharts({
  currency,
  rangeQuery,
  funding,
  familyByCategory,
  businessByCategory,
  businessByBusiness,
  byMember,
}: {
  currency: string;
  rangeQuery: string;
  funding: { name: string; amount: number; filter: string }[];
  familyByCategory: { name: string; amount: number; categoryId: string }[];
  businessByCategory: { name: string; amount: number; categoryId: string }[];
  businessByBusiness: { name: string; amount: number }[];
  byMember: { name: string; amount: number; memberId: string }[];
}) {
  const { router, href, colors } = useMoneyChart(currency, rangeQuery);
  const fundingColors = [colors.spending, colors.warning, colors.negative];

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <DonutChartCard
        title="Spending by funding"
        subtitle="Tap a slice for Activity"
        currency={currency}
        colors={colors}
        centerLabel="Funding"
        data={funding.map((row, idx) => ({
          key: row.filter,
          name: row.name,
          value: row.amount,
          color: fundingColors[idx % fundingColors.length],
        }))}
        onSelect={(item) => router.push(href({ filter: item.key ?? "all" }))}
      />

      <DonutChartCard
        title="Who spent"
        subtitle="Tap a slice for Activity"
        currency={currency}
        colors={colors}
        centerLabel="Spent"
        data={byMember.map((row) => ({
          key: row.memberId,
          name: row.name,
          value: row.amount,
        }))}
        onSelect={(item) =>
          router.push(href({ filter: "all", member: item.key ?? "" }))
        }
      />

      <RankedBarsCard
        title="Family by category"
        subtitle="Tap a category for Activity"
        currency={currency}
        colors={colors}
        data={familyByCategory.map((row) => ({
          key: row.categoryId,
          name: row.name,
          amount: row.amount,
        }))}
        onSelect={(item) =>
          router.push(href({ filter: "all", category: item.key ?? "" }))
        }
      />

      <RankedBarsCard
        title="Business by category"
        subtitle="Tap a category for Activity"
        currency={currency}
        colors={colors}
        data={businessByCategory.map((row) => ({
          key: row.categoryId,
          name: row.name,
          amount: row.amount,
        }))}
        onSelect={(item) =>
          router.push(href({ filter: "business", category: item.key ?? "" }))
        }
      />

      <RankedBarsCard
        title="Business by business"
        subtitle="Tap for business Activity"
        currency={currency}
        colors={colors}
        data={businessByBusiness}
        onSelect={() => router.push(href({ filter: "business" }))}
      />
    </div>
  );
}

export function InvoiceCharts({
  currency,
  byCustomer,
  byMonth,
  byStatus,
}: {
  currency: string;
  byCustomer: { name: string; amount: number }[];
  byMonth: { month: string; invoiced: number; collected: number }[];
  byStatus: { name: string; amount: number }[];
}) {
  const colors = useChartColors();
  const tick = moneyTick(currency);

  const monthWithGap = byMonth.map((row) => ({
    ...row,
    unpaid: Math.max(0, Number((row.invoiced - row.collected).toFixed(2))),
  }));

  const statusColor = (status: string) => {
    const key = status.toUpperCase();
    if (key === "PAID") return colors.income;
    if (key === "PARTIAL") return colors.warning;
    return colors.negative;
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ChartCard
        title="Invoiced vs collected by month"
        subtitle="Bars show billed vs paid · line shows unpaid gap"
        empty={byMonth.every((row) => row.invoiced === 0 && row.collected === 0)}
        heightClass="h-72"
        className="lg:col-span-2"
      >
        <ResponsiveContainer>
          <ComposedChart data={monthWithGap}>
            <CartesianGrid strokeDasharray="3 3" stroke={colors.line} vertical={false} />
            <XAxis
              dataKey="month"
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
            <Legend wrapperStyle={{ fontSize: 12, color: colors.muted }} />
            <Bar
              dataKey="invoiced"
              fill={colors.spending}
              name="Invoiced"
              radius={[6, 6, 0, 0]}
            />
            <Bar
              dataKey="collected"
              fill={colors.income}
              name="Collected"
              radius={[6, 6, 0, 0]}
            />
            <Line
              type="monotone"
              dataKey="unpaid"
              name="Unpaid gap"
              stroke={colors.negative}
              strokeWidth={2}
              strokeDasharray="4 4"
              dot={{ r: 3, fill: colors.negative, strokeWidth: 0 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      <DonutChartCard
        title="Invoice status mix"
        currency={currency}
        colors={colors}
        mode="count"
        centerLabel="Invoices"
        data={byStatus.map((row) => ({
          name: row.name,
          value: row.amount,
          color: statusColor(row.name),
        }))}
      />

      <RankedBarsCard
        title="Outstanding by customer"
        currency={currency}
        colors={colors}
        singleColor={colors.negative}
        data={byCustomer}
      />
    </div>
  );
}

export function SavingsCharts({
  currency,
  byPot,
  byMonth,
  byKind,
}: {
  currency: string;
  byPot: { name: string; amount: number }[];
  byMonth: { month: string; deposits: number; withdrawals: number; net: number }[];
  byKind: { name: string; amount: number }[];
}) {
  const colors = useChartColors();
  const tick = moneyTick(currency);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ChartCard
        title="Deposits vs withdrawals & net flow"
        empty={byMonth.every((row) => row.deposits === 0 && row.withdrawals === 0)}
        heightClass="h-72"
        className="lg:col-span-2"
      >
        <ResponsiveContainer>
          <ComposedChart data={byMonth}>
            <CartesianGrid strokeDasharray="3 3" stroke={colors.line} vertical={false} />
            <XAxis
              dataKey="month"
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
            <ReferenceLine y={0} stroke={colors.line} />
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
            <Legend wrapperStyle={{ fontSize: 12, color: colors.muted }} />
            <Bar
              dataKey="deposits"
              fill={colors.income}
              name="Deposits"
              radius={[6, 6, 0, 0]}
            />
            <Bar
              dataKey="withdrawals"
              fill={colors.negative}
              name="Withdrawals"
              radius={[6, 6, 0, 0]}
            />
            <Line
              type="monotone"
              dataKey="net"
              name="Net saved"
              stroke={colors.spending}
              strokeWidth={2.5}
              dot={{ r: 3.5, fill: colors.spending, strokeWidth: 0 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      <DonutChartCard
        title="Cash / pension vs metal"
        currency={currency}
        colors={colors}
        centerLabel="Savings"
        data={byKind.map((row, idx) => ({
          name: row.name,
          value: row.amount,
          color: idx === 0 ? colors.teal : colors.warning,
        }))}
      />

      <RankedBarsCard
        title="Balance by pot"
        currency={currency}
        colors={colors}
        data={byPot}
      />
    </div>
  );
}

export function ObligationCharts({
  currency,
  cards,
  debts,
  loans,
  bills,
}: {
  currency: string;
  cards: { name: string; amount: number }[];
  debts: { name: string; amount: number }[];
  loans: { name: string; amount: number }[];
  bills: { name: string; amount: number }[];
}) {
  const colors = useChartColors();

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <DonutChartCard
        title="Bills in range"
        currency={currency}
        colors={colors}
        centerLabel="Bills"
        data={bills.map((row) => ({
          name: row.name,
          value: row.amount,
          color: row.name.toLowerCase() === "paid" ? colors.income : colors.negative,
        }))}
      />

      <RankedBarsCard
        title="Open card balances"
        currency={currency}
        colors={colors}
        singleColor={colors.warning}
        data={cards}
      />

      <RankedBarsCard
        title="People you owe"
        currency={currency}
        colors={colors}
        singleColor={colors.negative}
        data={debts}
      />

      <RankedBarsCard
        title="Monthly loan runway remaining"
        currency={currency}
        colors={colors}
        singleColor={colors.spending}
        data={loans}
      />
    </div>
  );
}
