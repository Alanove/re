import { billActiveInMonth, billDueDate } from "@/lib/bills";
import { groupOpenCardBalances, type OpenCardBalance } from "@/lib/cards";
import { prisma } from "@/lib/db";
import { readHouseholdCash } from "@/lib/cash-ledger-service";
import { debtLedgerTotals, type DebtMove } from "@/lib/debt";
import { accrueHouseholdDebtInterest, consolidateHouseholdDebts } from "@/lib/debt-service";
import { convertMinor } from "@/lib/fx";
import {
  computeHeadline,
  computeLeft,
  computeOwed,
  forecastAdvice,
  monthsUntil,
  type MonthExpense,
  type OpenDebt,
} from "@/lib/money";
import { metalValueBooks, potBalance } from "@/lib/savings";
import { addMonths, currentMonth, previousFullMonths } from "@/lib/utils";

function mapExpense(row: {
  amount: number;
  funding: string;
  isCardPayoff: boolean;
  loanPaymentId: string | null;
}): MonthExpense {
  return {
    amount: row.amount,
    funding: row.funding as MonthExpense["funding"],
    isCardPayoff: row.isCardPayoff,
    isLoanPayment: Boolean(row.loanPaymentId),
  };
}

export async function monthSnapshot(householdId: string, month: string) {
  const start = `${month}-01`;
  const end = `${addMonths(month, 1)}-01`;

  const [incomes, expenses] = await Promise.all([
    prisma.income.findMany({
      where: { householdId, date: { gte: start, lt: end } },
    }),
    prisma.expense.findMany({
      where: { householdId, date: { gte: start, lt: end } },
    }),
  ]);

  return {
    incomes: incomes.map((row) => ({ amount: row.amount })),
    expenses: expenses.map(mapExpense),
  };
}

/** All-time ledger snapshot (running cash, not month-scoped). */
export async function allTimeSnapshot(householdId: string) {
  const [incomes, expenses] = await Promise.all([
    prisma.income.findMany({ where: { householdId } }),
    prisma.expense.findMany({ where: { householdId } }),
  ]);

  return {
    incomes: incomes.map((row) => ({ amount: row.amount })),
    expenses: expenses.map(mapExpense),
  };
}

/** Current cash from the stored ledger (never display below 0). */
export async function getHouseholdCash(householdId: string): Promise<number> {
  const total = await readHouseholdCash(householdId);
  return Math.max(0, total);
}

export async function openCardCycles(householdId: string) {
  const cycles = await prisma.cardCycle.findMany({
    where: {
      settledAt: null,
      creditCard: { householdId, archivedAt: null },
    },
    include: {
      expenses: {
        where: { isCardPayoff: false },
      },
      creditCard: true,
    },
  });

  return cycles.map((cycle) => ({
    id: cycle.id,
    creditCardId: cycle.creditCardId,
    cardName: cycle.creditCard.name,
    payoffDay: cycle.creditCard.payoffDay,
    dueDate: cycle.dueDate,
    total: cycle.expenses.reduce((sum, expense) => sum + expense.amount, 0),
  }));
}

/** One open balance per card: every unpaid cycle on that card adds up. */
export async function openCardBalances(householdId: string): Promise<OpenCardBalance[]> {
  return groupOpenCardBalances(await openCardCycles(householdId));
}

export type DebtEntryView = {
  id: string;
  kind: string;
  amount: number;
  balanceAfter: number;
  date: string;
  note: string;
};

export type OpenDebtView = OpenDebt & {
  id: string;
  person: string;
  note: string;
  date: string;
  principal: number;
  feeFixed: number;
  monthlyInterestBps: number;
  borrowed: number;
  settled: number;
  interest: number;
  left: number;
  entries: DebtEntryView[];
};

export async function openDebts(householdId: string): Promise<OpenDebtView[]> {
  await consolidateHouseholdDebts(householdId);
  await accrueHouseholdDebtInterest(householdId);

  const debts = await prisma.debt.findMany({
    where: { householdId },
    include: { entries: { orderBy: [{ date: "asc" }, { createdAt: "asc" }] } },
  });

  return debts
    .map((debt) => {
      const moves: DebtMove[] = debt.entries.map((entry) => ({
        id: entry.id,
        kind: entry.kind,
        amount: entry.amount,
        date: entry.date,
        createdAt: entry.createdAt.toISOString(),
      }));
      const totals = debtLedgerTotals(moves);
      return {
        id: debt.id,
        person: debt.person,
        note: debt.note,
        date: debt.date,
        principal: totals.borrowed,
        feeFixed: debt.feeFixed,
        monthlyInterestBps: debt.monthlyInterestBps,
        amount: totals.borrowed + totals.interest,
        repaid: totals.settled,
        borrowed: totals.borrowed,
        settled: totals.settled,
        interest: totals.interest,
        left: totals.left,
        entries: debt.entries.map((entry) => ({
          id: entry.id,
          kind: entry.kind,
          amount: entry.amount,
          balanceAfter: entry.balanceAfter,
          date: entry.date,
          note: entry.note,
        })),
      };
    })
    .filter((debt) => debt.left > 0);
}

export async function unpaidLoansThisMonth(householdId: string, month: string) {
  const loans = await prisma.loan.findMany({
    where: {
      householdId,
      archivedAt: null,
      startMonth: { lte: month },
      endMonth: { gte: month },
    },
    include: {
      payments: {
        where: { month },
      },
    },
  });

  return loans
    .filter((loan) => loan.payments.length === 0)
    .map((loan) => ({
      id: loan.id,
      name: loan.name,
      monthlyAmount: loan.monthlyAmount,
      month,
    }));
}

export async function unpaidBillsThisMonth(householdId: string, month: string) {
  const bills = await prisma.bill.findMany({
    where: {
      householdId,
      archivedAt: null,
      OR: [{ endMonth: null }, { endMonth: { gte: month } }],
    },
    include: {
      payments: { where: { month } },
      category: true,
    },
    orderBy: { name: "asc" },
  });

  return bills
    .filter((bill) => billActiveInMonth(bill, month) && bill.payments.length === 0)
    .map((bill) => ({
      id: bill.id,
      name: bill.name,
      amount: bill.amount,
      dueDay: bill.dueDay,
      dueDate: billDueDate(month, bill.dueDay),
      categoryId: bill.categoryId,
      categoryName: bill.category?.name ?? null,
      month,
    }));
}

/** Monthly set-aside across active (non-archived) forecasts still ahead. */
export async function forecastSetAsideThisMonth(
  householdId: string,
  asOfMonth = currentMonth()
): Promise<number> {
  const forecasts = await prisma.forecast.findMany({
    where: {
      householdId,
      archivedAt: null,
      month: { gte: asOfMonth },
    },
  });
  let total = 0;
  for (const forecast of forecasts) {
    const monthsLeft = Math.max(1, monthsUntil(asOfMonth, forecast.month));
    total += Math.ceil(forecast.amount / monthsLeft);
  }
  return total;
}

/**
 * Cash you can still spend after this month's commitments and next month's
 * bills and loans. Salary already received stays in cash. The next salary
 * does not arrive until the end of next month, so those payments count now.
 */
export async function safeToSpend(householdId: string, month = currentMonth()): Promise<{
  cash: number;
  commitments: number;
  safe: number;
  unpaidLoans: number;
  openCards: number;
  unpaidBills: number;
  forecastSetAside: number;
  nextMonth: string;
  nextUnpaidLoans: number;
  nextUnpaidBills: number;
}> {
  const nextMonth = addMonths(month, 1);
  const [summary, bills, setAside, nextBills, nextLoans] = await Promise.all([
    householdCashSummary(householdId, month),
    unpaidBillsThisMonth(householdId, month),
    forecastSetAsideThisMonth(householdId, month),
    unpaidBillsThisMonth(householdId, nextMonth),
    unpaidLoansThisMonth(householdId, nextMonth),
  ]);
  const unpaidLoans = summary.loans.reduce((sum, loan) => sum + loan.monthlyAmount, 0);
  const openCards = summary.cards.reduce((sum, card) => sum + card.total, 0);
  const unpaidBills = bills.reduce((sum, bill) => sum + bill.amount, 0);
  const nextUnpaidLoans = nextLoans.reduce((sum, loan) => sum + loan.monthlyAmount, 0);
  const nextUnpaidBills = nextBills.reduce((sum, bill) => sum + bill.amount, 0);
  const commitments =
    unpaidLoans + openCards + unpaidBills + setAside + nextUnpaidLoans + nextUnpaidBills;
  return {
    cash: summary.cash,
    commitments,
    safe: summary.cash - commitments,
    unpaidLoans,
    openCards,
    unpaidBills,
    forecastSetAside: setAside,
    nextMonth,
    nextUnpaidLoans,
    nextUnpaidBills,
  };
}

/** Display-only household position: cash + savings − cards − debts − remaining loan principal. */
export async function householdPosition(householdId: string, month = currentMonth()) {
  const [summary, loans, accounts, rates, household] = await Promise.all([
    householdCashSummary(householdId, month),
    prisma.loan.findMany({
      where: {
        householdId,
        archivedAt: null,
        endMonth: { gte: month },
      },
      include: { payments: true },
    }),
    prisma.savingsAccount.findMany({
      where: { householdId },
      include: { txns: true },
    }),
    prisma.fxRate.findMany({ where: { householdId } }),
    prisma.household.findUniqueOrThrow({ where: { id: householdId } }),
  ]);

  const books = household.booksCurrency || household.currency;
  const fxQuotes = rates.map((row) => ({
    fromCurrency: row.fromCurrency,
    toCurrency: row.toCurrency,
    rate: row.rate,
  }));

  let savingsBooks = 0;
  for (const account of accounts) {
    const balance =
      account.kind === "GOLD" || account.kind === "SILVER"
        ? metalValueBooks(account.quantityMg, account.unitPricePerGram)
        : potBalance(account.txns);
    if (account.currency.toUpperCase() === books.toUpperCase()) {
      savingsBooks += balance;
      continue;
    }
    try {
      savingsBooks += convertMinor(balance, account.currency, books, fxQuotes);
    } catch {
      // Skip pots we cannot convert.
    }
  }

  let loanPrincipalLeft = 0;
  for (const loan of loans) {
    const paid = new Set(loan.payments.map((row) => row.month));
    let next = loan.startMonth < month ? month : loan.startMonth;
    while (next <= loan.endMonth && paid.has(next)) {
      next = addMonths(next, 1);
    }
    if (next > loan.endMonth) continue;
    const monthsLeft = monthsUntil(next, loan.endMonth) + 1;
    loanPrincipalLeft += monthsLeft * loan.monthlyAmount;
  }

  const debtRemaining = summary.debts.reduce(
    (sum, debt) => sum + Math.max(0, debt.amount - debt.repaid),
    0
  );
  const cardOpen = summary.cards.reduce((sum, card) => sum + card.total, 0);
  const position = summary.cash + savingsBooks - cardOpen - debtRemaining - loanPrincipalLeft;

  return {
    cash: summary.cash,
    savingsBooks,
    cardOpen,
    debtRemaining,
    loanPrincipalLeft,
    position,
    booksCurrency: books,
  };
}

export async function householdMonthSummary(householdId: string, month = currentMonth()) {
  const [snapshot, cards, debts, loans] = await Promise.all([
    monthSnapshot(householdId, month),
    openCardCycles(householdId),
    openDebts(householdId),
    unpaidLoansThisMonth(householdId, month),
  ]);

  const left = computeLeft(snapshot);
  const owed = computeOwed(
    cards.map((card) => ({ total: card.total })),
    debts
  );
  const headline = computeHeadline(left, owed);

  return {
    month,
    left,
    owed,
    headline,
    cards,
    debts,
    loans,
  };
}

/** Home ledger: stored cash + open Owed (cards + debts). */
export async function householdCashSummary(householdId: string, month = currentMonth()) {
  const [cashRaw, cards, debts, loans] = await Promise.all([
    readHouseholdCash(householdId),
    openCardCycles(householdId),
    openDebts(householdId),
    unpaidLoansThisMonth(householdId, month),
  ]);

  const cash = Math.max(0, cashRaw);
  const owed = computeOwed(
    cards.map((card) => ({ total: card.total })),
    debts
  );

  return {
    month,
    cash,
    cashRaw,
    owed,
    cards,
    debts,
    loans,
  };
}

export async function usualLeftover(householdId: string, asOfMonth = currentMonth()) {
  const months = previousFullMonths(asOfMonth, 3);
  const values: number[] = [];
  for (const month of months) {
    const snapshot = await monthSnapshot(householdId, month);
    values.push(computeLeft(snapshot));
  }
  return values;
}

export async function forecastWithAdvice(householdId: string, forecastId: string) {
  const forecast = await prisma.forecast.findFirst({
    where: { id: forecastId, householdId, archivedAt: null },
    include: { savingsAccount: true },
  });
  if (!forecast) {
    return null;
  }
  const asOfMonth = currentMonth();
  const [recentLeft, unpaidBills] = await Promise.all([
    usualLeftover(householdId, asOfMonth),
    unpaidBillsThisMonth(householdId, asOfMonth),
  ]);
  const billsTotal = unpaidBills.reduce((sum, bill) => sum + bill.amount, 0);
  // Leave room for unpaid bills this month so set-aside advice is not optimistic.
  const adjustedLeft = recentLeft.map((value) => value - billsTotal);
  let savedToward = 0;
  if (forecast.savingsAccountId) {
    const deposits = await prisma.savingsTxn.findMany({
      where: {
        accountId: forecast.savingsAccountId,
        kind: "DEPOSIT",
        amount: { gt: 0 },
      },
    });
    savedToward = deposits.reduce((sum, row) => sum + row.amount, 0);
  }
  const remaining = Math.max(0, forecast.amount - savedToward);
  return {
    forecast,
    savedToward,
    remaining,
    advice: forecastAdvice({
      name: forecast.name,
      amount: remaining > 0 ? remaining : forecast.amount,
      month: forecast.month,
      asOfMonth,
      recentLeft: adjustedLeft,
    }),
  };
}

export async function childSpendingThisMonth(householdId: string, memberId: string, month = currentMonth()) {
  const start = `${month}-01`;
  const end = `${addMonths(month, 1)}-01`;
  const expenses = await prisma.expense.findMany({
    where: {
      householdId,
      memberId,
      date: { gte: start, lt: end },
    },
  });
  return expenses.reduce((sum, row) => sum + row.amount, 0);
}
