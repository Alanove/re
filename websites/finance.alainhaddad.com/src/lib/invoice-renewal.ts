/** Yearly invoice renewals: next-date math and when a reminder is created or removed. */

export const INVOICE_RECURRENCES = ["NONE", "YEARLY"] as const;
export type InvoiceRecurrence = (typeof INVOICE_RECURRENCES)[number];

export const RENEWAL_STATUSES = ["PENDING", "ISSUED", "DISMISSED"] as const;
export type RenewalStatus = (typeof RENEWAL_STATUSES)[number];

/** Days before the renewal date when it is flagged "remind now". */
export const RENEWAL_REMIND_DAYS = 30;

export function parseRecurrence(value: unknown): InvoiceRecurrence {
  return value === "YEARLY" ? "YEARLY" : "NONE";
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/** Same calendar day one year later (Feb 29 becomes Feb 28 in a non-leap year). */
export function addYearsIso(isoDate: string, years = 1): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) {
    throw new Error(`Invalid date: ${isoDate}`);
  }
  const year = Number(match[1]) + years;
  const month = Number(match[2]);
  let day = Number(match[3]);
  if (month === 2 && day === 29 && !isLeapYear(year)) {
    day = 28;
  }
  return `${String(year).padStart(4, "0")}-${match[2]}-${String(day).padStart(2, "0")}`;
}

function isoToDayNumber(isoDate: string): number {
  const [year, month, day] = isoDate.split("-").map(Number);
  return Math.floor(Date.UTC(year!, month! - 1, day!) / 86_400_000);
}

/** True when today is inside the reminder window (or the date has passed). */
export function renewalIsDue(
  nextDate: string,
  today: string,
  remindDays = RENEWAL_REMIND_DAYS
): boolean {
  return isoToDayNumber(nextDate) - isoToDayNumber(today) <= remindDays;
}

export type RenewalSyncAction = "create" | "remove" | "none";

/**
 * Decide what to do with an invoice's renewal after its payments changed.
 * Only a fully paid yearly invoice creates a reminder, and only once.
 * A pending reminder goes away when the invoice stops being fully paid.
 * Issued and dismissed reminders are never touched.
 */
export function renewalAction(input: {
  recurrence: string;
  status: string;
  existing: { status: string } | null;
}): RenewalSyncAction {
  if (input.status === "PAID") {
    if (input.recurrence === "YEARLY" && !input.existing) {
      return "create";
    }
    return "none";
  }
  if (input.existing && input.existing.status === "PENDING") {
    return "remove";
  }
  return "none";
}
