import { clampPayoffDay } from "@/lib/utils";

export type BillLike = {
  amount: number;
  dueDay: number;
  endMonth: string | null;
  archivedAt: Date | null;
};

/** True when the bill is still active for the given YYYY-MM. */
export function billActiveInMonth(
  bill: Pick<BillLike, "endMonth" | "archivedAt">,
  month: string
): boolean {
  if (bill.archivedAt) return false;
  if (bill.endMonth && bill.endMonth < month) return false;
  return true;
}

/** What the user chose when settling a bill for a month. */
export const BILL_SETTLE_MODES = ["charge", "paid", "dismiss"] as const;
export type BillSettleMode = (typeof BILL_SETTLE_MODES)[number];

/** Stored on `BillPayment.outcome`. */
export const BILL_OUTCOMES = ["CHARGED", "NO_CHARGE", "DISMISSED"] as const;
export type BillOutcome = (typeof BILL_OUTCOMES)[number];

/** Unknown or missing values fall back to taking the money from an account. */
export function parseBillSettleMode(value: unknown): BillSettleMode {
  return BILL_SETTLE_MODES.find((mode) => mode === value) ?? "charge";
}

export function billOutcomeForMode(mode: BillSettleMode): BillOutcome {
  if (mode === "paid") return "NO_CHARGE";
  if (mode === "dismiss") return "DISMISSED";
  return "CHARGED";
}

/** A dismissed month is neither paid nor unpaid. */
export function billMonthState(
  payments: { month: string; outcome: string }[],
  month: string
): "paid" | "dismissed" | "unpaid" {
  const payment = payments.find((row) => row.month === month);
  if (!payment) return "unpaid";
  return payment.outcome === "DISMISSED" ? "dismissed" : "paid";
}

/** Due date YYYY-MM-DD for a bill in a given month. */
export function billDueDate(month: string, dueDay: number): string {
  const [yearText, monthText] = month.split("-");
  const year = Number(yearText);
  const monthNumber = Number(monthText);
  const day = clampPayoffDay(year, monthNumber, dueDay);
  return `${month}-${String(day).padStart(2, "0")}`;
}
