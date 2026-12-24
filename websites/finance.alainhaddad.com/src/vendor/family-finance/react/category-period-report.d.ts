import { type SpendingRangeId, type SpendingReportRow } from "../reports.js";
export declare function CategoryPeriodReport({ rows, currency, range, showRange, onRangeChange, }: {
    rows: SpendingReportRow[];
    currency: string;
    range: SpendingRangeId;
    showRange?: boolean;
    onRangeChange?: (range: SpendingRangeId) => void;
}): import("react").JSX.Element;
