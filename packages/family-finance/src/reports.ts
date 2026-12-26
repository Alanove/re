/** One spending row used by category-over-time reports. Amounts are minor units. */
export type SpendingReportRow = {
  amount: number;
  date: string;
  categoryId: string;
  categoryName: string;
  excludeFromSpending?: boolean;
  isCardPayoff?: boolean;
};

export type PeriodGrain = "month" | "year";

export type CategoryPeriodSeries = {
  categoryId: string;
  categoryName: string;
  total: number;
  amounts: number[];
};

export function isSpendingReportRow(row: SpendingReportRow): boolean {
  if (row.isCardPayoff) return false;
  if (row.excludeFromSpending) return false;
  return true;
}

export function periodKey(date: string, grain: PeriodGrain): string {
  if (grain === "year") return date.slice(0, 4);
  return date.slice(0, 7);
}

export function monthsBetween(startMonth: string, endMonth: string): string[] {
  if (!/^\d{4}-\d{2}$/.test(startMonth) || !/^\d{4}-\d{2}$/.test(endMonth) || startMonth > endMonth) {
    return [];
  }
  const months: string[] = [];
  let year = Number(startMonth.slice(0, 4));
  let month = Number(startMonth.slice(5, 7));
  const endYear = Number(endMonth.slice(0, 4));
  const endMonthNum = Number(endMonth.slice(5, 7));
  while (year < endYear || (year === endYear && month <= endMonthNum)) {
    months.push(`${year}-${String(month).padStart(2, "0")}`);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return months;
}

export function yearsBetween(startYear: string, endYear: string): string[] {
  const start = Number(startYear);
  const end = Number(endYear);
  if (!Number.isInteger(start) || !Number.isInteger(end) || start > end) return [];
  const years: string[] = [];
  for (let year = start; year <= end; year += 1) years.push(String(year));
  return years;
}

export function periodKeysFromDates(dates: string[], grain: PeriodGrain): string[] {
  const keys = dates.map((date) => periodKey(date, grain)).filter((key) => key.length === (grain === "year" ? 4 : 7));
  if (keys.length === 0) return [];
  const sorted = Array.from(new Set(keys)).sort();
  const first = sorted[0] ?? "";
  const last = sorted[sorted.length - 1] ?? "";
  return grain === "year" ? yearsBetween(first, last) : monthsBetween(first, last);
}

export function periodKeysFromMonthKeys(monthKeys: string[], grain: PeriodGrain): string[] {
  if (monthKeys.length === 0) return [];
  if (grain === "month") return monthKeys;
  return yearsBetween(monthKeys[0]?.slice(0, 4) ?? "", monthKeys[monthKeys.length - 1]?.slice(0, 4) ?? "");
}

export function formatPeriodLabel(period: string): string {
  if (/^\d{4}$/.test(period)) return period;
  const match = /^(\d{4})-(\d{2})$/.exec(period);
  if (!match) return period;
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const month = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" }).format(
    new Date(Date.UTC(year, monthIndex, 1)),
  );
  return `${month} ${year}`;
}

export function categorySpendByPeriod(
  rows: SpendingReportRow[],
  grain: PeriodGrain,
  periodKeys: string[],
): CategoryPeriodSeries[] {
  const spend = rows.filter(isSpendingReportRow);
  const index = new Map(periodKeys.map((key, i) => [key, i]));
  const byCategory = new Map<string, CategoryPeriodSeries>();

  for (const row of spend) {
    const key = periodKey(row.date, grain);
    const slot = index.get(key);
    if (slot == null) continue;
    const existing = byCategory.get(row.categoryId);
    if (existing) {
      existing.amounts[slot] = (existing.amounts[slot] ?? 0) + row.amount;
      existing.total += row.amount;
    } else {
      const amounts = periodKeys.map(() => 0);
      amounts[slot] = row.amount;
      byCategory.set(row.categoryId, {
        categoryId: row.categoryId,
        categoryName: row.categoryName,
        total: row.amount,
        amounts,
      });
    }
  }

  return Array.from(byCategory.values()).sort((a, b) => b.total - a.total || a.categoryName.localeCompare(b.categoryName));
}

export function defaultCategoryId(series: CategoryPeriodSeries[], preferredName = "Fuel"): string {
  const preferred = series.find((row) => row.categoryName.toLowerCase() === preferredName.toLowerCase());
  return preferred?.categoryId ?? series[0]?.categoryId ?? "";
}

/** One income row used by kind-over-time reports. Amounts are minor units. */
export type IncomeReportRow = {
  amount: number;
  date: string;
  kind: string;
};

export function incomeKindLabel(kind: string): string {
  const key = kind.trim().toUpperCase();
  if (key === "SALARY") return "Salary";
  if (key === "FREELANCE") return "Freelance";
  if (key === "OTHER") return "Other";
  return kind.trim() || "Other";
}

export function incomeKindFilter(kind: string): string {
  const key = kind.trim().toUpperCase();
  if (key === "SALARY") return "salary";
  if (key === "FREELANCE") return "freelance";
  return "other";
}

export function incomeAsCategoryRows(rows: IncomeReportRow[]): SpendingReportRow[] {
  return rows.map((row) => {
    const kind = row.kind.trim().toUpperCase() || "OTHER";
    return {
      amount: row.amount,
      date: row.date,
      categoryId: kind,
      categoryName: incomeKindLabel(kind),
    };
  });
}

export type SpendingRangeId = "this_month" | "last_month" | "this_year" | "last_year" | "all";

function isoMonth(now: Date): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function shiftMonth(month: string, delta: number): string {
  const year = Number(month.slice(0, 4));
  const monthNum = Number(month.slice(5, 7));
  const date = new Date(Date.UTC(year, monthNum - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function spendingInRange(rows: SpendingReportRow[], range: SpendingRangeId, now = new Date()): SpendingReportRow[] {
  if (range === "all") return rows;
  const thisMonth = isoMonth(now);
  if (range === "this_month") return rows.filter((row) => row.date.startsWith(thisMonth));
  if (range === "last_month") {
    const last = shiftMonth(thisMonth, -1);
    return rows.filter((row) => row.date.startsWith(last));
  }
  const year = String(now.getFullYear());
  if (range === "this_year") return rows.filter((row) => row.date.startsWith(year));
  const lastYear = String(now.getFullYear() - 1);
  return rows.filter((row) => row.date.startsWith(lastYear));
}

export function periodKeysForSpendingRange(
  rows: SpendingReportRow[],
  range: SpendingRangeId,
  grain: PeriodGrain,
  now = new Date(),
): string[] {
  const thisMonth = isoMonth(now);
  if (range === "this_month") {
    return grain === "year" ? [thisMonth.slice(0, 4)] : [thisMonth];
  }
  if (range === "last_month") {
    const last = shiftMonth(thisMonth, -1);
    return grain === "year" ? [last.slice(0, 4)] : [last];
  }
  if (range === "this_year") {
    const year = String(now.getFullYear());
    return grain === "year" ? [year] : monthsBetween(`${year}-01`, thisMonth);
  }
  if (range === "last_year") {
    const year = String(now.getFullYear() - 1);
    return grain === "year" ? [year] : monthsBetween(`${year}-01`, `${year}-12`);
  }
  return periodKeysFromDates(
    rows.filter(isSpendingReportRow).map((row) => row.date),
    grain,
  );
}
