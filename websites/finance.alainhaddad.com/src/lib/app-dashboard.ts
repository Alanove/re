import type { HomeView } from "@/vendor/family-finance/index.js";
import { prisma } from "@/lib/db";
import { invoiceRemainder } from "@/lib/invoice";
import { renewalIsDue } from "@/lib/invoice-renewal";
import { listPendingRenewals } from "@/lib/invoice-renewal-service";
import { listMoneyPlaceBalances } from "@/lib/money-places";
import {
  childSpendingThisMonth,
  forecastWithAdvice,
  householdCashSummary,
  householdPosition,
  openCardBalances,
  safeToSpend,
  unpaidBillsThisMonth,
  unpaidLoansThisMonth,
} from "@/lib/money-service";
import { settlementMonthsToShow, shouldShowPayslipPrompt } from "@/lib/payslip";
import { isAdultRole, type Role } from "@/lib/roles";
import { currentMonth, formatMonthName, todayIsoDate } from "@/lib/utils";

export async function buildHomeView(input: {
  householdId: string;
  memberId: string;
  householdName: string;
  role: string;
  currency: string;
}): Promise<HomeView> {
  const month = currentMonth();
  const monthLabel = formatMonthName(month);
  const today = todayIsoDate();
  const dayOfMonth = Number(today.slice(8, 10));
  const blank = emptyHome(input.householdName, input.currency, monthLabel);

  const role: Role = input.role === "CHILD" || input.role === "ADULT" ? input.role : "OWNER";
  if (!isAdultRole(role)) {
    const spent = await childSpendingThisMonth(input.householdId, input.memberId, month);
    return { ...blank, cash: spent, safeNote: "Your spending this month." };
  }

  const payslipAppearDays = await prisma.payslipTemplate.findMany({
    where: { householdId: input.householdId },
    select: { appearFromDay: true },
  });
  const settleMonthSet = new Set<string>([month]);
  for (const template of payslipAppearDays) {
    for (const settleMonth of settlementMonthsToShow(month, dayOfMonth, template.appearFromDay)) {
      settleMonthSet.add(settleMonth);
    }
  }
  const settleMonths = [...settleMonthSet].sort();

  const [summary, forecasts, services, recentIncomes, recentExpenses, unpaidBillLists, unpaidLoanLists, spendSafe, position, moneyPlaces, recentTransfers, recentSavingsMoves, openInvoiceRows] =
    await Promise.all([
      householdCashSummary(input.householdId, month),
      prisma.forecast.findMany({
        where: { householdId: input.householdId, archivedAt: null, month: { gte: month } },
        orderBy: { month: "asc" },
        take: 3,
      }),
      prisma.service.findMany({
        where: { customer: { householdId: input.householdId }, renewalDate: { gte: today } },
        include: { customer: true },
        orderBy: { renewalDate: "asc" },
        take: 3,
      }),
      prisma.income.findMany({
        where: { householdId: input.householdId },
        include: { customer: true, moneyPlace: true },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      prisma.expense.findMany({
        where: { householdId: input.householdId },
        include: { category: true, moneyPlace: true },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      Promise.all(settleMonths.map((settleMonth) => unpaidBillsThisMonth(input.householdId, settleMonth))),
      Promise.all(settleMonths.map((settleMonth) => unpaidLoansThisMonth(input.householdId, settleMonth))),
      safeToSpend(input.householdId, month),
      householdPosition(input.householdId, month),
      listMoneyPlaceBalances(input.householdId),
      prisma.moneyTransfer.findMany({
        where: { householdId: input.householdId },
        include: { fromPlace: true, toPlace: true },
        orderBy: { createdAt: "desc" },
        take: 3,
      }),
      prisma.savingsMove.findMany({
        where: { householdId: input.householdId },
        include: { place: true, savingsAccount: true },
        orderBy: { createdAt: "desc" },
        take: 3,
      }),
      prisma.invoice.findMany({
        where: { householdId: input.householdId, status: { in: ["UNPAID", "PARTIAL"] } },
        include: { customer: true, lines: true, payments: true },
        orderBy: [{ dueDate: "asc" }, { issueDate: "desc" }],
        take: 6,
      }),
    ]);

  const unpaidBills = unpaidBillLists.flat();
  const unpaidLoans = unpaidLoanLists.flat();
  const cardBalances = await openCardBalances(input.householdId);
  const nextMonthLabel = formatMonthName(spendSafe.nextMonth);
  const dueInvoiceRenewals = (await listPendingRenewals(input.householdId)).filter((row) => renewalIsDue(row.nextDate, today));

  const activity = [
    ...recentIncomes.map((row) => ({
      id: row.id,
      createdAt: row.createdAt.getTime(),
      label: row.customer?.name && row.description ? `${row.customer.name} · ${row.description}` : row.customer?.name || row.description || row.kind.toLowerCase(),
      detail: [row.date, row.moneyPlace?.name].filter(Boolean).join(" · "),
      amount: Number(row.amount),
      positive: true,
    })),
    ...recentExpenses.map((row) => ({
      id: row.id,
      createdAt: row.createdAt.getTime(),
      label: row.description || row.category.name,
      detail: [row.date, row.moneyPlace?.name].filter(Boolean).join(" · "),
      amount: Number(row.amount),
      positive: false,
    })),
    ...recentTransfers.map((row) => ({
      id: `${row.id}-transfer`,
      createdAt: row.createdAt.getTime(),
      label: `${row.fromPlace.name} → ${row.toPlace.name}`,
      detail: `${row.date} · Transfer`,
      amount: Number(row.amount),
      positive: false,
    })),
    ...recentSavingsMoves.map((row) => {
      const intoSavings = row.direction === "TO_SAVINGS";
      return {
        id: `${row.id}-savings`,
        createdAt: row.createdAt.getTime(),
        label: intoSavings ? `Saved to ${row.savingsAccount.name}` : `From ${row.savingsAccount.name}`,
        detail: `${row.date} · ${row.place.name}`,
        amount: Number(row.booksAmount),
        positive: !intoSavings,
      };
    }),
  ]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 6)
    .map((row) => ({ id: row.id, label: row.label, detail: row.detail, amount: row.amount, positive: row.positive }));

  const comingUp = [
    ...dueInvoiceRenewals.map((row) => ({ id: `invoice-renewal-${row.id}`, label: `${row.customerName}: ${row.description}`, when: row.nextDate, amount: row.totalMinor })),
    ...unpaidBills.map((row) => ({ id: `bill-${row.id}`, label: row.name, when: row.dueDate, amount: Number(row.amount) })),
    ...forecasts.map((row) => ({ id: row.id, label: row.name, when: row.month, amount: Number(row.amount) })),
    ...services.map((row) => ({ id: row.id, label: `${row.customer.name}: ${row.name}`, when: row.renewalDate, amount: Number(row.price) })),
  ]
    .sort((a, b) => a.when.localeCompare(b.when))
    .slice(0, 5);

  const [payslipTemplates, fxRates] = await Promise.all([
    prisma.payslipTemplate.findMany({
      where: { householdId: input.householdId },
      include: {
        lines: { orderBy: { sortOrder: "asc" } },
        receipts: { where: { month: { in: settleMonths } }, select: { month: true } },
      },
    }),
    prisma.fxRate.findMany({ where: { householdId: input.householdId } }),
  ]);
  const settle = [
    ...payslipTemplates.flatMap((template) => {
      if (!shouldShowPayslipPrompt(dayOfMonth, template.appearFromDay)) return [];
      const paidMonths = new Set(template.receipts.map((row) => row.month));
      return settlementMonthsToShow(month, dayOfMonth, template.appearFromDay)
        .filter((promptMonth) => !paidMonths.has(promptMonth))
        .map((promptMonth) => ({
          id: `payslip-${template.id}-${promptMonth}`,
          label: `${template.name} · ${promptMonth}`,
          detail: `Salary · ${template.salaryCurrency}`,
          amount: null,
          payslip: {
            templateId: template.id,
            month: promptMonth,
            salaryCurrency: template.salaryCurrency,
            srspBps: template.srspBps,
            companyBps: template.companyBps,
            fxRate:
              template.salaryCurrency.toUpperCase() === input.currency.toUpperCase()
                ? "1"
                : (fxRates.find(
                    (row) =>
                      row.fromCurrency.toUpperCase() === template.salaryCurrency.toUpperCase() &&
                      row.toCurrency.toUpperCase() === input.currency.toUpperCase()
                  )?.rate ?? null),
            lines: template.lines.map((line) => ({
              section: line.section,
              code: line.code,
              label: line.label,
              amount: Number(line.amount),
              startMonth: line.startMonth,
              endMonth: line.endMonth,
              active: line.active,
            })),
          },
        }));
    }),
    ...unpaidBills.map((bill) => ({
      id: `bill-${bill.id}-${bill.month}`,
      label: bill.name,
      detail: `Bill · due ${bill.dueDate}`,
      amount: Number(bill.amount),
    })),
    ...cardBalances
      .filter((card) => card.total > 0)
      .map((card) => ({
        id: `card-${card.id}`,
        label: card.cardName,
        detail: card.dueDate <= today ? "Card · due now" : `Card · due ${card.dueDate}`,
        amount: Number(card.total),
      })),
    ...unpaidLoans.map((loan) => ({
      id: `loan-${loan.id}-${loan.month}`,
      label: loan.name,
      detail: `Loan · ${loan.month}`,
      amount: Number(loan.monthlyAmount),
    })),
  ];

  const invoices = openInvoiceRows
    .map((invoice) => ({
      id: invoice.id,
      customer: invoice.customer.name,
      number: invoice.number,
      dueDate: invoice.dueDate,
      overdue: invoice.dueDate < today,
      remainder: invoiceRemainder(invoice.lines, invoice.taxBps, invoice.payments),
    }))
    .filter((invoice) => invoice.remainder > 0);

  const advice = forecasts[0] ? await forecastWithAdvice(input.householdId, forecasts[0].id) : null;
  const safeRows = [
    { label: "Cash on hand", amount: spendSafe.cash, subtract: false },
    { label: "Unpaid loans this month", amount: spendSafe.unpaidLoans, subtract: true },
    { label: "Open card balances", amount: spendSafe.openCards, subtract: true },
    { label: "Unpaid bills this month", amount: spendSafe.unpaidBills, subtract: true },
    { label: "Forecast set-aside this month", amount: spendSafe.forecastSetAside, subtract: true },
    { label: `Loans in ${nextMonthLabel}`, amount: spendSafe.nextUnpaidLoans, subtract: true },
    { label: `Bills in ${nextMonthLabel}`, amount: spendSafe.nextUnpaidBills, subtract: true },
  ].filter((row) => row.label === "Cash on hand" || row.amount !== 0);

  return {
    monthLabel,
    currency: input.currency,
    householdName: input.householdName,
    cash: summary.cash,
    places: moneyPlaces.map((place) => ({
      id: place.id,
      name: place.name,
      balance: place.balance,
      yours: place.memberId === input.memberId,
    })),
    safe: spendSafe.safe,
    safeNote: `Cash minus everything still to pay, including ${nextMonthLabel} bills and loans.`,
    safeRows,
    owed: summary.owed,
    position: position.position,
    settle,
    invoices,
    activity,
    comingUp,
    forecast: advice ? { name: advice.forecast.name, sentence: advice.advice.sentence } : null,
    debts: summary.debts.map((debt) => ({
      id: debt.id,
      person: debt.person,
      borrowed: debt.borrowed,
      left: debt.left,
    })),
  };
}

function emptyHome(householdName: string, currency: string, monthLabel: string): HomeView {
  return {
    monthLabel,
    currency,
    householdName,
    cash: 0,
    places: [],
    safe: 0,
    safeNote: "",
    safeRows: [],
    owed: 0,
    position: 0,
    settle: [],
    invoices: [],
    activity: [],
    comingUp: [],
    forecast: null,
    debts: [],
  };
}
