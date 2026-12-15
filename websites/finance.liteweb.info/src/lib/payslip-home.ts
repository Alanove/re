import { prisma } from "@/lib/db";
import { settlementMonthsToShow, shouldShowPayslipPrompt } from "@/lib/payslip";

export type PayslipLineView = {
  section: string;
  code: string;
  label: string;
  amount: number;
  startMonth: string | null;
  endMonth: string | null;
  active: boolean;
};

export type PayslipPromptView = {
  templateId: string;
  month: string;
  salaryCurrency: string;
  name: string;
  lines: PayslipLineView[];
};

function currentMonth(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export async function unpaidPayslipPrompts(householdId: string, now = new Date()): Promise<PayslipPromptView[]> {
  const month = currentMonth(now);
  const dayOfMonth = now.getDate();
  const templates = await prisma.payslipTemplate.findMany({
    where: { householdId },
    include: { lines: { orderBy: { sortOrder: "asc" } }, receipts: { select: { month: true } } },
  });

  return templates.flatMap((template) => {
    if (!shouldShowPayslipPrompt(dayOfMonth, template.appearFromDay)) return [];
    const paid = new Set(template.receipts.map((row) => row.month));
    return settlementMonthsToShow(month, dayOfMonth, template.appearFromDay)
      .filter((promptMonth) => !paid.has(promptMonth))
      .map((promptMonth) => ({
        templateId: template.id,
        month: promptMonth,
        salaryCurrency: template.salaryCurrency,
        name: template.name,
        lines: template.lines.map((line) => ({
          section: line.section,
          code: line.code,
          label: line.label,
          amount: Number(line.amount),
          startMonth: line.startMonth,
          endMonth: line.endMonth,
          active: line.active,
        })),
      }));
  });
}
