"use client";

import { CategoryOverTime } from "@/components/category-over-time";
import { useChartColors } from "@/lib/chart-colors";
import {
  incomeAsCategoryRows,
  incomeKindFilter,
  type IncomeReportRow,
} from "@/vendor/family-finance/reports.js";

export function IncomeOverTime({
  rows,
  monthKeys,
  currency,
  rangeQuery,
}: {
  rows: IncomeReportRow[];
  monthKeys: string[];
  currency: string;
  rangeQuery: string;
}) {
  const colors = useChartColors();
  return (
    <CategoryOverTime
      rows={incomeAsCategoryRows(rows)}
      monthKeys={monthKeys}
      currency={currency}
      rangeQuery={rangeQuery}
      title="Income by month or year"
      description="Pick a kind such as Freelance and see how much you made across months or years."
      empty="No income in this range."
      pickerLabel="Kind"
      preferredName="Freelance"
      seriesName="Income"
      fill={colors.income}
      activityFor={(kind) => ({ filter: incomeKindFilter(kind) })}
    />
  );
}
