export type AmountLine = {
  section: string;
  code: string;
  amount: bigint | number;
  startMonth?: string | null;
  endMonth?: string | null;
  active?: boolean;
};

function addMonths(month: string, delta: number): string {
  const [yearText, monthText] = month.split("-");
  const date = new Date(Date.UTC(Number(yearText), Number(monthText) - 1 + delta, 1));
  const year = date.getUTCFullYear();
  const monthNumber = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${monthNumber}`;
}

function monthInRange(month: string, startMonth?: string | null, endMonth?: string | null): boolean {
  if (startMonth && month < startMonth) return false;
  if (endMonth && month > endMonth) return false;
  return true;
}

function effectiveAmount(line: AmountLine, month: string): bigint {
  if (line.active === false) return BigInt(0);
  if (!monthInRange(month, line.startMonth, line.endMonth)) return BigInt(0);
  return BigInt(line.amount);
}

function sumSection(lines: AmountLine[], section: string, month: string): bigint {
  return lines
    .filter((line) => line.section === section)
    .reduce((sum, line) => sum + effectiveAmount(line, month), BigInt(0));
}

export function netPaid(lines: AmountLine[], month: string): bigint {
  return sumSection(lines, "GROSS", month) - sumSection(lines, "DEDUCTION", month) + sumSection(lines, "ADDITION", month);
}

export function lineAmount(lines: AmountLine[], code: string, month: string): bigint {
  const line = lines.find((row) => row.code === code);
  if (!line) return BigInt(0);
  return effectiveAmount(line, month);
}

export function companyMatchFromBasic(basic: bigint, companyBps: number): bigint {
  return (basic * BigInt(companyBps)) / BigInt(10000);
}

export function companyMatchFromSrsp(srsp: bigint, companyBps: number, srspBps: number): bigint {
  if (srspBps > 0) return (srsp * BigInt(companyBps)) / BigInt(srspBps);
  return BigInt(0);
}

export function shouldShowPayslipPrompt(dayOfMonth: number, appearFromDay: number): boolean {
  return dayOfMonth >= appearFromDay;
}

export function salaryCoveredMonth(arrivalMonth: string): string {
  return addMonths(arrivalMonth, 1);
}

export function settlementMonthsToShow(asOfMonth: string, dayOfMonth: number, appearFromDay: number): string[] {
  const months = [asOfMonth];
  if (shouldShowPayslipPrompt(dayOfMonth, appearFromDay)) {
    const next = salaryCoveredMonth(asOfMonth);
    if (!months.includes(next)) months.push(next);
  }
  return months;
}
