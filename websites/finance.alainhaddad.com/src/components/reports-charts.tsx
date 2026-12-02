"use client";

import { useRouter } from "next/navigation";
import {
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

type Props = {
  currency: string;
  leftoverByMonth: { month: string; leftover: number; income: number; pocket: number }[];
  incomeSplit: { kind: string; filter: string; amount: number }[];
  fundingSplit: { name: string; amount: number; filter: string }[];
  familyByCategory: { name: string; amount: number; categoryId: string }[];
  businessByCategory: { name: string; amount: number; categoryId: string }[];
  businessByBusiness: { name: string; amount: number }[];
  byMember: { name: string; amount: number; memberId: string }[];
  accounts?: { id: string; name: string; amount: number }[];
  rangeQuery: string;
};

export function ReportsCharts(props: Props) {
  const router = useRouter();
  const colors = useChartColors();
  const tick = moneyTick(props.currency);

  function href(extra: Record<string, string>) {
    return activityHref(props.rangeQuery, extra);
  }

  function openMonth(month?: string) {
    if (!month) return;
    const bounds = monthBounds(month);
    router.push(
      href({
        filter: "all",
        range: "custom",
        from: bounds.from,
        to: bounds.to,
      })
    );
  }

  const incomeColors = [colors.income, colors.spending, colors.accent];
  const fundingColors = [colors.spending, colors.warning, colors.negative];

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ChartCard
        title="Income vs pocket spending & leftover trend"
        subtitle="Tap a bar to view month"
        empty={props.leftoverByMonth.length === 0}
        heightClass="h-72"
        className="lg:col-span-2"
      >
        <ResponsiveContainer>
          <ComposedChart data={props.leftoverByMonth}>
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
                  currency={props.currency}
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
        empty={props.leftoverByMonth.length === 0}
      >
        <ResponsiveContainer>
          <BarChart data={props.leftoverByMonth}>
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
                  currency={props.currency}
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
              {props.leftoverByMonth.map((row) => (
                <Cell
                  key={row.month}
                  fill={row.leftover < 0 ? colors.negative : colors.income}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {props.accounts && props.accounts.length > 0 ? (
        <RankedBarsCard
          title="Cash by account today"
          subtitle="Tap an account for statement"
          currency={props.currency}
          colors={colors}
          data={props.accounts.map((acc) => ({
            key: acc.id,
            name: acc.name,
            amount: acc.amount,
          }))}
          onSelect={(item) => {
            if (item.key) router.push(`/activity?place=${item.key}`);
          }}
        />
      ) : null}

      <DonutChartCard
        title="Income mix"
        subtitle="Tap a slice for Activity"
        currency={props.currency}
        colors={colors}
        centerLabel="Income"
        data={props.incomeSplit.map((row, idx) => ({
          key: row.filter,
          name: row.kind,
          value: row.amount,
          color: incomeColors[idx % incomeColors.length],
        }))}
        onSelect={(item) => router.push(href({ filter: item.key ?? "all" }))}
      />

      <DonutChartCard
        title="Spending by funding"
        subtitle="Tap a slice for Activity"
        currency={props.currency}
        colors={colors}
        centerLabel="Spending"
        data={props.fundingSplit.map((row, idx) => ({
          key: row.filter,
          name: row.name,
          value: row.amount,
          color: fundingColors[idx % fundingColors.length],
        }))}
        onSelect={(item) => router.push(href({ filter: item.key ?? "all" }))}
      />

      <RankedBarsCard
        title="Family spending by category"
        subtitle="Tap a category for Activity"
        currency={props.currency}
        colors={colors}
        data={props.familyByCategory.map((row) => ({
          key: row.categoryId,
          name: row.name,
          amount: row.amount,
        }))}
        onSelect={(item) =>
          router.push(href({ filter: "all", category: item.key ?? "" }))
        }
      />

      <RankedBarsCard
        title="Business costs by category"
        subtitle="Tap a category for Activity"
        currency={props.currency}
        colors={colors}
        data={props.businessByCategory.map((row) => ({
          key: row.categoryId,
          name: row.name,
          amount: row.amount,
        }))}
        onSelect={(item) =>
          router.push(href({ filter: "business", category: item.key ?? "" }))
        }
      />

      <RankedBarsCard
        title="Business costs by business"
        subtitle="Tap for business Activity"
        currency={props.currency}
        colors={colors}
        data={props.businessByBusiness}
        onSelect={() => router.push(href({ filter: "business" }))}
      />

      <DonutChartCard
        title="Who spent"
        subtitle="Tap a person for Activity"
        currency={props.currency}
        colors={colors}
        centerLabel="Spent"
        data={props.byMember.map((row) => ({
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
