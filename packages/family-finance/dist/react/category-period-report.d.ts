import { type SpendingRangeId, type SpendingReportRow } from "../reports.js";
export declare function CategoryPeriodReport({ rows, currency, range, showRange, onRangeChange, title, description, empty, pickerLabel, preferredName, }: {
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
}): import("react").JSX.Element;
