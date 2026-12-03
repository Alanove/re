import Link from "next/link";
import { ArrowRight } from "lucide-react";
import {
  HomeQuickPayButton,
  HomeSettleInvoiceButton,
} from "@/components/home-settle-button";
import { MarkPayslipSheet } from "@/components/mark-payslip-sheet";
import { OwedBreakdown } from "@/components/owed-breakdown";
import { PersonDebtCard } from "@/components/person-debt-card";
import { prisma } from "@/lib/db";
import { invoiceRemainder, invoiceTotal } from "@/lib/invoice";
import { renewalIsDue } from "@/lib/invoice-renewal";
import { listPendingRenewals } from "@/lib/invoice-renewal-service";
import { formatMoney, fromMinorUnits } from "@/lib/money";
import { listMoneyPlaceBalances } from "@/lib/money-places";
import {
  childSpendingThisMonth,
  forecastWithAdvice,
  householdCashSummary,
  householdPosition,
  safeToSpend,
  unpaidBillsThisMonth,
  unpaidLoansThisMonth,
} from "@/lib/money-service";
import {
  settlementMonthsToShow,
  shouldShowPayslipPrompt,
} from "@/lib/payslip";
import { isAdultRole } from "@/lib/roles";
import { requireMember } from "@/lib/session";
import { cn, currentMonth, formatMonthName, todayIsoDate } from "@/lib/utils";

export default async function HomePage({
  searchParams,
}: {
  searchParams?: Promise<{ error?: string }>;
}) {
  const { member } = await requireMember();
  const params = searchParams ? await searchParams : {};
  const currency = member.household.booksCurrency || member.household.currency;
  const month = currentMonth();
  const today = todayIsoDate();
  const dayOfMonth = Number(today.slice(8, 10));

  if (!isAdultRole(member.role)) {
    const spent = await childSpendingThisMonth(member.householdId, member.id, month);
    return (
      <div className="space-y-6">
        <header>
          <p className="text-sm text-muted">Your spending this month</p>
          <p className="tabular mt-2 text-5xl font-semibold tracking-tight text-ink">
            {formatMoney(spent, currency)}
          </p>
        </header>
        <p className="text-sm text-muted">
          Use Add to record an expense. Activity shows your list.
        </p>
      </div>
    );
  }

  const payslipAppearDays = await prisma.payslipTemplate.findMany({
    where: { householdId: member.householdId },
    select: { appearFromDay: true },
  });
  const settleMonthSet = new Set<string>([month]);
  for (const template of payslipAppearDays) {
    for (const settleMonth of settlementMonthsToShow(
      month,
      dayOfMonth,
      template.appearFromDay
    )) {
      settleMonthSet.add(settleMonth);
    }
  }
  const settleMonths = [...settleMonthSet].sort();

  const summary = await householdCashSummary(member.householdId, month);

  const [
    forecasts,
    services,
    recentIncomes,
    recentExpenses,
    unpaidBillLists,
    unpaidLoanLists,
    spendSafe,
    position,
    moneyPlaces,
    recentTransfers,
    recentSavingsMoves,
    openInvoiceRows,
  ] = await Promise.all([
    prisma.forecast.findMany({
      where: { householdId: member.householdId, archivedAt: null, month: { gte: month } },
      orderBy: { month: "asc" },
      take: 3,
    }),
    prisma.service.findMany({
      where: {
        customer: { householdId: member.householdId },
        renewalDate: { gte: today },
      },
      include: { customer: true },
      orderBy: { renewalDate: "asc" },
      take: 3,
    }),
    prisma.income.findMany({
      where: { householdId: member.householdId },
      include: { customer: true, moneyPlace: true },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.expense.findMany({
      where: { householdId: member.householdId },
      include: { category: true, moneyPlace: true },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    Promise.all(
      settleMonths.map((settleMonth) =>
        unpaidBillsThisMonth(member.householdId, settleMonth)
      )
    ),
    Promise.all(
      settleMonths.map((settleMonth) =>
        unpaidLoansThisMonth(member.householdId, settleMonth)
      )
    ),
    safeToSpend(member.householdId, month),
    householdPosition(member.householdId, month),
    listMoneyPlaceBalances(member.householdId),
    prisma.moneyTransfer.findMany({
      where: { householdId: member.householdId },
      include: { fromPlace: true, toPlace: true },
      orderBy: { createdAt: "desc" },
      take: 3,
    }),
    prisma.savingsMove.findMany({
      where: { householdId: member.householdId },
      include: { place: true, savingsAccount: true },
      orderBy: { createdAt: "desc" },
      take: 3,
    }),
    prisma.invoice.findMany({
      where: {
        householdId: member.householdId,
        status: { in: ["UNPAID", "PARTIAL"] },
      },
      include: {
        customer: true,
        lines: true,
        payments: true,
      },
      orderBy: [{ dueDate: "asc" }, { issueDate: "desc" }],
      take: 6,
    }),
  ]);

  const unpaidBills = unpaidBillLists.flat();
  const unpaidLoans = unpaidLoanLists.flat();
  const defaultPlaceId =
    moneyPlaces.find((place) => place.memberId === member.id)?.id ?? moneyPlaces[0]?.id;
  const placeOptions = moneyPlaces.map((p) => ({
    id: p.id,
    name: p.name,
    balance: p.balance,
    memberId: p.memberId,
  }));

  const openInvoices = openInvoiceRows
    .map((invoice) => ({
      id: invoice.id,
      number: invoice.number,
      dueDate: invoice.dueDate,
      overdue: invoice.dueDate < today,
      customerName: invoice.customer.name,
      customerPhone: invoice.customer.phone,
      totalMinor: invoiceTotal(invoice.lines, invoice.taxBps),
      remainderMinor: invoiceRemainder(invoice.lines, invoice.taxBps, invoice.payments),
    }))
    .filter((invoice) => invoice.remainderMinor > 0);

  const recentActivity = [
    ...recentIncomes.map((row) => {
      const customerLabel = row.customer?.name;
      const base = row.description || row.kind.toLowerCase();
      const label =
        customerLabel && row.description
          ? `${customerLabel} · ${row.description}`
          : customerLabel || base;
      return {
        id: row.id,
        createdAt: row.createdAt,
        date: row.date,
        label,
        account: row.moneyPlace?.name ?? null,
        amount: row.amount,
        positive: true,
      };
    }),
    ...recentExpenses.map((row) => ({
      id: row.id,
      createdAt: row.createdAt,
      date: row.date,
      label: row.description || row.category.name,
      account: row.moneyPlace?.name ?? null,
      amount: row.amount,
      positive: false,
    })),
    ...recentTransfers.map((row) => ({
      id: `${row.id}-transfer`,
      createdAt: row.createdAt,
      date: row.date,
      label: `${row.fromPlace.name} → ${row.toPlace.name}`,
      account: "Transfer",
      amount: row.amount,
      positive: false,
    })),
    ...recentSavingsMoves.map((row) => {
      const intoSavings = row.direction === "TO_SAVINGS";
      return {
        id: `${row.id}-savings`,
        createdAt: row.createdAt,
        date: row.date,
        label: intoSavings
          ? `Saved to ${row.savingsAccount.name}`
          : `From ${row.savingsAccount.name}`,
        account: row.place.name,
        amount: row.booksAmount,
        positive: !intoSavings,
      };
    }),
  ]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 6);

  // Yearly invoice reminders appear here once they are inside the reminder window.
  const dueInvoiceRenewals = (await listPendingRenewals(member.householdId)).filter(
    (row) => renewalIsDue(row.nextDate, today)
  );

  const comingUp = [
    ...dueInvoiceRenewals.map((row) => ({
      id: `invoice-renewal-${row.id}`,
      label: `${row.customerName}: ${row.description}`,
      when: row.nextDate,
      amount: row.totalMinor,
      href: "/work/renewals",
    })),
    ...unpaidBills.map((row) => ({
      id: `bill-${row.id}`,
      label: row.name,
      when: row.dueDate,
      amount: row.amount,
      href: "/plan/bills",
    })),
    ...forecasts.map((row) => ({
      id: row.id,
      label: row.name,
      when: row.month,
      amount: row.amount,
      href: "/plan/forecasts",
    })),
    ...services.map((row) => ({
      id: row.id,
      label: `${row.customer.name}: ${row.name}`,
      when: row.renewalDate,
      amount: row.price,
      href: "/work/renewals",
    })),
  ]
    .sort((a, b) => a.when.localeCompare(b.when))
    .slice(0, 5);

  const payslipTemplates = await prisma.payslipTemplate.findMany({
    where: { householdId: member.householdId },
    include: {
      lines: { orderBy: { sortOrder: "asc" } },
      receipts: {
        where: { month: { in: settleMonths } },
        select: { id: true, month: true },
      },
    },
  });

  const fxRates = await prisma.fxRate.findMany({
    where: { householdId: member.householdId },
  });

  const payslipSettle = payslipTemplates.flatMap((template) => {
    if (!shouldShowPayslipPrompt(dayOfMonth, template.appearFromDay)) {
      return [];
    }
    const fx = fxRates.find(
      (row) =>
        row.fromCurrency.toUpperCase() === template.salaryCurrency.toUpperCase() &&
        row.toCurrency.toUpperCase() === currency.toUpperCase()
    );
    const promptMonths = settlementMonthsToShow(
      month,
      dayOfMonth,
      template.appearFromDay
    );
    const paidMonths = new Set(template.receipts.map((row) => row.month));
    return promptMonths
      .filter((promptMonth) => !paidMonths.has(promptMonth))
      .map((promptMonth) => ({
        key: `payslip-${template.id}-${promptMonth}`,
        label: `${template.name} · ${promptMonth}`,
        sub: template.salaryCurrency,
        amount: null as number | null,
        action: (
          <MarkPayslipSheet
            templateId={template.id}
            month={promptMonth}
            salaryCurrency={template.salaryCurrency}
            booksCurrency={currency}
            fxRate={fx?.rate ?? null}
            srspBps={template.srspBps}
            companyBps={template.companyBps}
            lines={template.lines.map((line) => ({
              code: line.code,
              label: line.label,
              section: line.section,
              amount: String(fromMinorUnits(Number(line.amount))),
              startMonth: line.startMonth,
              endMonth: line.endMonth,
              active: line.active,
            }))}
          />
        ),
      }));
  });

  const settleItems = [
    ...payslipSettle,
    ...unpaidBills.map((bill) => ({
      key: `bill-${bill.id}-${bill.month}`,
      label: bill.name,
      sub: `Bill · due ${bill.dueDate}`,
      amount: bill.amount as number | null,
      action: (
        <HomeQuickPayButton
          kind="bill"
          id={bill.id}
          month={bill.month}
          title={bill.name}
          amountMinor={bill.amount}
          places={placeOptions}
          defaultPlaceId={defaultPlaceId}
          currency={currency}
        />
      ),
    })),
    ...summary.cards
      .filter((card) => card.total > 0)
      .map((card) => ({
        key: `card-${card.id}`,
        label: card.cardName,
        sub: card.dueDate <= today ? "Card · due now" : `Card · due ${card.dueDate}`,
        amount: card.total as number | null,
        action: (
          <HomeQuickPayButton
            kind="card"
            id={card.id}
            title={card.cardName}
            amountMinor={card.total}
            places={placeOptions}
            defaultPlaceId={defaultPlaceId}
            currency={currency}
            buttonLabel="Pay card"
          />
        ),
      })),
    ...unpaidLoans.map((loan) => ({
      key: `loan-${loan.id}-${loan.month}`,
      label: loan.name,
      sub: `Loan · ${loan.month}`,
      amount: loan.monthlyAmount as number | null,
      action: (
        <HomeQuickPayButton
          kind="loan"
          id={loan.id}
          month={loan.month}
          title={`${loan.name} (${loan.month})`}
          amountMinor={loan.monthlyAmount}
          places={placeOptions}
          defaultPlaceId={defaultPlaceId}
          currency={currency}
        />
      ),
    })),
  ];

  const emptyHint =
    settleItems.length === 0 && comingUp.length === 0 && openInvoices.length === 0
      ? summary.cash === 0 && summary.owed === 0
        ? payslipTemplates.length === 0
          ? "Set currencies and add your payslip"
          : "Add your apartment loan"
        : null
      : null;

  const forecastCards = await Promise.all(
    forecasts.slice(0, 1).map(async (row) => forecastWithAdvice(member.householdId, row.id))
  );

  const owedItems = [
    ...summary.cards
      .filter((card) => card.total > 0)
      .map((card) => ({
        key: `card-${card.id}`,
        label: card.cardName,
        detail: `Card · due ${card.dueDate}`,
        amount: card.total,
      })),
    ...summary.debts.map((debt) => ({
      key: `debt-${debt.id}`,
      label: debt.person,
      detail: `Originally ${formatMoney(debt.borrowed, currency)} · settled ${formatMoney(debt.settled, currency)}`,
      amount: debt.left,
    })),
  ];

  const nextMonthLabel = formatMonthName(spendSafe.nextMonth);
  const safeRows = [
    { key: "cash", label: "Cash on hand", amount: spendSafe.cash, subtract: false },
    { key: "loans", label: "Unpaid loans this month", amount: spendSafe.unpaidLoans, subtract: true },
    { key: "cards", label: "Open card balances", amount: spendSafe.openCards, subtract: true },
    { key: "bills", label: "Unpaid bills this month", amount: spendSafe.unpaidBills, subtract: true },
    { key: "set-aside", label: "Forecast set-aside this month", amount: spendSafe.forecastSetAside, subtract: true },
    { key: "next-loans", label: `Loans in ${nextMonthLabel}`, amount: spendSafe.nextUnpaidLoans, subtract: true },
    { key: "next-bills", label: `Bills in ${nextMonthLabel}`, amount: spendSafe.nextUnpaidBills, subtract: true },
  ].filter((row) => row.key === "cash" || row.amount !== 0);

  return (
    <div className="space-y-6">
      <header className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted">
            {formatMonthName(month)}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
        </div>
        <Link
          href="/money"
          className="text-sm font-medium text-muted underline-offset-2 hover:text-ink hover:underline"
        >
          Move money →
        </Link>
      </header>

      {params.error ? (
        <p className="rounded-2xl border border-short/30 bg-card p-3 text-sm text-short-text">
          {params.error}
        </p>
      ) : null}

      {/* Top KPI Row */}
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-line bg-card p-4 shadow-card sm:col-span-2 xl:col-span-1">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Cash</p>
            <Link href="/money" className="text-xs font-medium text-muted hover:text-ink underline">
              Manage
            </Link>
          </div>
          <p className="tabular mt-2 text-3xl font-semibold tracking-tight text-ok-text">
            {formatMoney(summary.cash, currency)}
          </p>
          {moneyPlaces.length > 0 ? (
            <ul className="mt-3 space-y-1 border-t border-line pt-2.5 text-sm">
              {moneyPlaces.map((place) => (
                <li key={place.id}>
                  <Link
                    href={`/activity?place=${place.id}`}
                    className="group flex items-center justify-between gap-2 rounded-lg px-1.5 py-1 -mx-1.5 transition hover:bg-surface"
                  >
                    <span
                      className={cn(
                        "truncate group-hover:underline",
                        place.memberId === member.id ? "font-medium text-ink" : "text-muted"
                      )}
                    >
                      {place.name}
                    </span>
                    <span className="tabular shrink-0 text-ink">
                      {formatMoney(place.balance, currency)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div className="rounded-2xl border border-line bg-card p-4 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">
            Safe to spend
          </p>
          <p
            className={cn(
              "tabular mt-2 text-2xl font-semibold tracking-tight",
              spendSafe.safe < 0 ? "text-short-text" : "text-ink"
            )}
          >
            {formatMoney(spendSafe.safe, currency)}
          </p>
          <p className="mt-2 text-xs text-muted">
            Cash minus everything still to pay, including {nextMonthLabel} bills and loans.
          </p>
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer text-muted">How this is calculated</summary>
            <ul className="mt-2 space-y-1">
              {safeRows.map((row) => (
                <li key={row.key} className="flex items-center justify-between gap-3">
                  <span className="text-muted">{row.label}</span>
                  <span className="tabular">
                    {row.subtract ? formatMoney(-row.amount, currency) : formatMoney(row.amount, currency)}
                  </span>
                </li>
              ))}
              <li className="flex items-center justify-between gap-3 border-t border-line pt-1 font-semibold">
                <span>Safe to spend</span>
                <span className={cn("tabular", spendSafe.safe < 0 ? "text-short-text" : "text-ink")}>
                  {formatMoney(spendSafe.safe, currency)}
                </span>
              </li>
            </ul>
            {spendSafe.safe < 0 ? (
              <p className="mt-2 text-xs text-muted">
                Negative means the amounts still to pay are larger than your cash. Nothing is blocked; it is a warning.
              </p>
            ) : null}
          </details>
        </div>

        <div className="rounded-2xl border border-line bg-card p-4 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Still owe</p>
          <p className="tabular mt-2 text-2xl font-semibold tracking-tight text-ink">
            {formatMoney(summary.owed, currency)}
          </p>
          <div className="mt-2 space-y-1">
            <OwedBreakdown owed={summary.owed} currency={currency} items={owedItems} />
            {summary.cards.some((card) => card.total > 0) ? (
              <p className="text-xs text-muted">Includes open card balances.</p>
            ) : null}
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-card p-4 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Position</p>
          <p className="tabular mt-2 text-2xl font-semibold tracking-tight text-ink">
            {formatMoney(position.position, currency)}
          </p>
          <p className="mt-2 text-xs text-muted">
            Cash + savings − cards − debts − loans
          </p>
        </div>
      </section>

      {/* Actionable Queues First: To Settle & Awaiting Invoice Payment */}
      {(settleItems.length > 0 || openInvoices.length > 0) && (
        <div className="grid gap-6 lg:grid-cols-2">
          {settleItems.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">
                  To settle ({settleItems.length})
                </h2>
                <Link
                  href="/plan/bills"
                  className="text-xs font-medium text-muted hover:text-ink underline"
                >
                  Open Plan
                </Link>
              </div>
              <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card shadow-card">
                {settleItems.map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ink">{item.label}</p>
                      <p className="text-xs text-muted">
                        {item.sub}
                        {item.amount != null
                          ? ` · ${formatMoney(item.amount, currency)}`
                          : ""}
                      </p>
                    </div>
                    <div className="shrink-0">{item.action}</div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {openInvoices.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Invoices awaiting payment ({openInvoices.length})
                </h2>
                <Link
                  href="/work/invoices"
                  className="text-xs font-medium text-muted hover:text-ink underline"
                >
                  All invoices
                </Link>
              </div>
              <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card shadow-card">
                {openInvoices.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate font-medium text-ink">{inv.customerName}</p>
                        {inv.overdue ? (
                          <span className="rounded-full bg-short/10 px-2 py-0.5 text-[10px] font-semibold text-short-text">
                            Overdue
                          </span>
                        ) : null}
                      </div>
                      <p className="tabular text-xs text-muted">
                        {inv.number} · due {inv.dueDate} ·{" "}
                        <span className="font-medium text-ink">
                          {formatMoney(inv.remainderMinor, currency)}
                        </span>
                      </p>
                    </div>
                    <div className="shrink-0">
                      <HomeSettleInvoiceButton
                        invoice={{
                          id: inv.id,
                          number: inv.number,
                          customerName: inv.customerName,
                          customerPhone: inv.customerPhone,
                          totalMinor: inv.totalMinor,
                          remainderMinor: inv.remainderMinor,
                        }}
                        places={placeOptions}
                        defaultPlaceId={defaultPlaceId}
                        currency={currency}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Activity + Coming Up */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">
              Recent activity
            </h2>
            <Link
              href="/activity"
              className="inline-flex items-center gap-1 text-xs font-medium text-ink hover:underline"
            >
              All activity
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {recentActivity.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line bg-card/60 p-4 text-sm text-muted">
              Nothing yet. Use Add — new expenses show up here right away.
            </p>
          ) : (
            <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card shadow-card">
              {recentActivity.map((row) => (
                <div
                  key={row.id}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">{row.label}</p>
                    <p className="text-xs text-muted">
                      {row.date}
                      {row.account ? ` · ${row.account}` : ""}
                    </p>
                  </div>
                  <p
                    className={cn(
                      "tabular shrink-0 text-sm font-semibold",
                      row.positive ? "text-ok-text" : "text-ink"
                    )}
                  >
                    {row.positive ? "+" : "−"}
                    {formatMoney(row.amount, currency)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="space-y-6">
          {comingUp.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">
                Coming up
              </h2>
              <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card shadow-card">
                {comingUp.map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="flex items-center justify-between gap-3 px-4 py-3 transition hover:bg-surface/70"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ink">{item.label}</p>
                      <p className="text-xs text-muted">{item.when}</p>
                    </div>
                    <p className="tabular shrink-0 text-sm font-medium text-ink">
                      {formatMoney(item.amount, currency)}
                    </p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {forecastCards[0] ? (
            <section className="rounded-2xl border border-line bg-card p-4 shadow-card">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                Forecast
              </p>
              <p className="mt-1.5 font-medium text-ink">
                {forecastCards[0].forecast.name}
              </p>
              <p className="mt-1 text-sm text-muted">
                {forecastCards[0].advice.sentence}
              </p>
            </section>
          ) : null}
        </div>
      </div>

      {/* People You Owe — compact cards with 1-click Settle */}
      {summary.debts.length > 0 ? (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">
              People you owe ({summary.debts.length})
            </h2>
            <Link
              href="/plan/debts"
              className="text-xs font-medium text-muted hover:text-ink underline"
            >
              Manage & history
            </Link>
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            {summary.debts.map((debt) => (
              <PersonDebtCard
                key={debt.id}
                debt={debt}
                currency={currency}
                places={placeOptions}
                defaultPlaceId={defaultPlaceId}
                detailed={false}
              />
            ))}
          </div>
        </section>
      ) : null}

      {emptyHint ? (
        <div className="rounded-2xl border border-dashed border-line bg-card/60 p-6 text-center">
          <p className="font-medium">{emptyHint}</p>
          <Link
            href={payslipTemplates.length === 0 ? "/settings/payslip" : "/plan/loans"}
            className="mt-2 inline-block text-sm text-ok-text underline"
          >
            {payslipTemplates.length === 0 ? "Open Settings" : "Open Loans"}
          </Link>
        </div>
      ) : null}
    </div>
  );
}
