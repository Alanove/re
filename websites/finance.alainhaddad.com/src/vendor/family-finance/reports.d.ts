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
export declare function isSpendingReportRow(row: SpendingReportRow): boolean;
export declare function periodKey(date: string, grain: PeriodGrain): string;
export declare function monthsBetween(startMonth: string, endMonth: string): string[];
export declare function yearsBetween(startYear: string, endYear: string): string[];
export declare function periodKeysFromDates(dates: string[], grain: PeriodGrain): string[];
export declare function periodKeysFromMonthKeys(monthKeys: string[], grain: PeriodGrain): string[];
export declare function formatPeriodLabel(period: string): string;
export declare function categorySpendByPeriod(rows: SpendingReportRow[], grain: PeriodGrain, periodKeys: string[]): CategoryPeriodSeries[];
export declare function defaultCategoryId(series: CategoryPeriodSeries[], preferredName?: string): string;
/** One income row used by kind-over-time reports. Amounts are minor units. */
export type IncomeReportRow = {
    amount: number;
    date: string;
    kind: string;
};
export declare function incomeKindLabel(kind: string): string;
export declare function incomeKindFilter(kind: string): string;
export declare function incomeAsCategoryRows(rows: IncomeReportRow[]): SpendingReportRow[];
export type SpendingRangeId = "this_month" | "last_month" | "this_year" | "last_year" | "all";
export declare function spendingInRange(rows: SpendingReportRow[], range: SpendingRangeId, now?: Date): SpendingReportRow[];
export declare function periodKeysForSpendingRange(rows: SpendingReportRow[], range: SpendingRangeId, grain: PeriodGrain, now?: Date): string[];
