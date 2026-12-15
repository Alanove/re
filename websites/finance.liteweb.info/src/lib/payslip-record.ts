import { prisma } from "@/lib/db";
import { convertMinor, roundMinorToWholeMajor } from "@/lib/fx";
import {
  companyMatchFromBasic,
  companyMatchFromSrsp,
  lineAmount,
  netPaid,
} from "@/lib/payslip";

export type PayslipRecordResult = { ok: true } | { ok: false; error: string };

function todayIsoDate(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function toMinorUnits(value: string): number {
  const number = Number(value.replace(/,/g, "").trim());
  if (!Number.isFinite(number)) throw new Error("Invalid amount");
  return Math.round(number * 100);
}

export function lineAmountsFromFields(fields: Record<string, string>): Record<string, string> {
  const lineAmounts: Record<string, string> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (key.startsWith("line_")) lineAmounts[key.slice(5)] = value;
  }
  return lineAmounts;
}

export function payslipTarget(
  fields: Record<string, string>,
  id: string
): { templateId: string; month: string } | null {
  const templateId = fields.templateId?.trim() ?? "";
  const monthField = fields.month?.trim() ?? "";
  if (templateId && /^\d{4}-\d{2}$/.test(monthField)) return { templateId, month: monthField };
  const match = /^payslip-(.+)-(\d{4}-\d{2})$/.exec(id);
  if (!match?.[1] || !match[2]) return null;
  return { templateId: match[1], month: /^\d{4}-\d{2}$/.test(monthField) ? monthField : match[2] };
}

async function moneyPlaceId(input: {
  tenantId: string;
  householdId: string;
  memberId: string;
  requested?: string;
}): Promise<string | null> {
  const requested = input.requested?.trim();
  if (requested) {
    const place = await prisma.moneyPlace.findFirst({
      where: { id: requested, tenantId: input.tenantId, householdId: input.householdId, archivedAt: null },
    });
    if (place) return place.id;
  }
  const own = await prisma.moneyPlace.findFirst({
    where: { tenantId: input.tenantId, householdId: input.householdId, memberId: input.memberId, archivedAt: null },
    orderBy: { createdAt: "asc" },
  });
  return own?.id ?? null;
}

export async function recordPayslipReceived(input: {
  tenantId: string;
  householdId: string;
  memberId: string;
  templateId: string;
  month: string;
  lineAmounts: Record<string, string>;
  moneyPlaceId?: string;
}): Promise<PayslipRecordResult> {
  if (!/^\d{4}-\d{2}$/.test(input.month)) {
    return { ok: false, error: "Choose the month this salary covers." };
  }

  const template = await prisma.payslipTemplate.findFirst({
    where: { id: input.templateId, tenantId: input.tenantId, householdId: input.householdId },
    include: { lines: { orderBy: { sortOrder: "asc" } } },
  });
  if (!template) return { ok: false, error: "Template not found." };

  const existing = await prisma.payslipReceipt.findUnique({
    where: { templateId_month: { templateId: template.id, month: input.month } },
  });
  if (existing) return { ok: false, error: "This month is already marked received." };

  const household = await prisma.household.findUniqueOrThrow({ where: { id: input.householdId } });
  const booksCurrency = household.booksCurrency || household.currency || "USD";

  const confirmedLines = template.lines.map((line) => {
    const raw = input.lineAmounts[line.code];
    let amount = line.amount;
    if (raw !== undefined && raw.trim() !== "") {
      try {
        amount = BigInt(toMinorUnits(raw));
      } catch {
        amount = line.amount;
      }
    }
    return {
      section: line.section,
      code: line.code,
      label: line.label,
      amount,
      startMonth: line.startMonth,
      endMonth: line.endMonth,
      active: line.active,
    };
  });

  const netSalary = netPaid(confirmedLines, input.month);
  const srspSalary = lineAmount(confirmedLines, "SRSP", input.month);
  const basic = lineAmount(confirmedLines, "BASIC", input.month);
  const companySalary =
    template.srspBps > 0
      ? companyMatchFromSrsp(srspSalary, template.companyBps, template.srspBps)
      : companyMatchFromBasic(basic, template.companyBps);

  const rates = await prisma.fxRate.findMany({
    where: { tenantId: input.tenantId, householdId: input.householdId },
  });
  const fxQuotes = rates.map((row) => ({
    fromCurrency: row.fromCurrency,
    toCurrency: row.toCurrency,
    rate: row.rate,
  }));

  let netBooks: number;
  let srspBooks: number;
  let companyBooks: number;
  let fxRateUsed = "1";
  try {
    if (template.salaryCurrency.toUpperCase() === booksCurrency.toUpperCase()) {
      netBooks = Number(netSalary);
      srspBooks = Number(srspSalary);
      companyBooks = Number(companySalary);
    } else {
      const quote = rates.find(
        (row) =>
          row.fromCurrency.toUpperCase() === template.salaryCurrency.toUpperCase() &&
          row.toCurrency.toUpperCase() === booksCurrency.toUpperCase()
      );
      fxRateUsed = quote?.rate ?? "1";
      netBooks = roundMinorToWholeMajor(convertMinor(netSalary, template.salaryCurrency, booksCurrency, fxQuotes));
      srspBooks = roundMinorToWholeMajor(convertMinor(srspSalary, template.salaryCurrency, booksCurrency, fxQuotes));
      companyBooks = roundMinorToWholeMajor(
        convertMinor(companySalary, template.salaryCurrency, booksCurrency, fxQuotes)
      );
    }
  } catch {
    return { ok: false, error: `Set an FX rate from ${template.salaryCurrency} to ${booksCurrency} first.` };
  }

  if (netBooks < 0) return { ok: false, error: "Net paid cannot be negative." };

  const placeId = await moneyPlaceId({
    tenantId: input.tenantId,
    householdId: input.householdId,
    memberId: input.memberId,
    requested: input.moneyPlaceId,
  });
  if (!placeId) return { ok: false, error: "Add a money account first." };

  let pensionId = template.savingsAccountId;
  if (!pensionId) {
    const pension = await prisma.savingsAccount.findFirst({
      where: { tenantId: input.tenantId, householdId: input.householdId, kind: "PENSION" },
    });
    pensionId = pension?.id ?? null;
  }
  if (!pensionId && (srspBooks > 0 || companyBooks > 0)) {
    const pension = await prisma.savingsAccount.create({
      data: {
        tenantId: input.tenantId,
        householdId: input.householdId,
        name: "SRSP / Pension",
        kind: "PENSION",
        currency: booksCurrency,
      },
    });
    pensionId = pension.id;
  }

  const payDate = todayIsoDate();
  const month = input.month;
  await prisma.$transaction(async (tx) => {
    const income = await tx.income.create({
      data: {
        tenantId: input.tenantId,
        householdId: input.householdId,
        memberId: template.memberId,
        moneyPlaceId: placeId,
        kind: "SALARY",
        amount: netBooks,
        date: payDate,
        description: `${template.name} ${month}`,
      },
    });

    const receipt = await tx.payslipReceipt.create({
      data: {
        tenantId: input.tenantId,
        templateId: template.id,
        month,
        fxFromCurrency: template.salaryCurrency,
        fxToCurrency: booksCurrency,
        fxRateUsed,
        netPaidSalary: netSalary,
        netPaidBooks: netBooks,
        srspSalary,
        srspBooks,
        companyBooks,
        incomeId: income.id,
        lines: {
          create: confirmedLines.map((line) => ({
            tenantId: input.tenantId,
            section: line.section,
            code: line.code,
            label: line.label,
            amount: line.amount,
          })),
        },
      },
    });

    if (pensionId && srspBooks > 0) {
      await tx.savingsTxn.create({
        data: {
          tenantId: input.tenantId,
          accountId: pensionId,
          date: payDate,
          amount: srspBooks,
          kind: "EMPLOYEE_CONTRIB",
          note: `SRSP ${month}`,
          receiptId: receipt.id,
        },
      });
    }
    if (pensionId && companyBooks > 0) {
      await tx.savingsTxn.create({
        data: {
          tenantId: input.tenantId,
          accountId: pensionId,
          date: payDate,
          amount: companyBooks,
          kind: "COMPANY_CONTRIB",
          note: `Company match ${month}`,
          receiptId: receipt.id,
        },
      });
    }
  });

  return { ok: true };
}
