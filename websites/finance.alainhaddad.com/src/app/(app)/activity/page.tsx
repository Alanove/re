import Link from "next/link";
import { CreditCard as CreditCardIcon, Wallet, X } from "lucide-react";
import { ActivityFilters } from "@/components/activity-filters";
import { ActivityList, type ActivityListRow } from "@/components/activity-list";
import { ensureHouseholdCashLedger } from "@/lib/cash-ledger-service";
import { prisma } from "@/lib/db";
import { formatMoney, toMinorUnits } from "@/lib/money";
import { listMoneyPlaceBalances } from "@/lib/money-places";
import { isAdultRole } from "@/lib/roles";
import { requireMember } from "@/lib/session";
import {
  cn,
  resolveActivityDateRange,
  type ActivityDateRangeId,
} from "@/lib/utils";

const filters = [
  { id: "all", label: "All" },
  { id: "salary", label: "Salary" },
  { id: "freelance", label: "Freelance" },
  { id: "other", label: "Other income" },
  { id: "card", label: "Card" },
  { id: "business", label: "Business" },
] as const;

type Filter = (typeof filters)[number]["id"];

const rangeIds: ActivityDateRangeId[] = [
  "this_week",
  "this_month",
  "past_week",
  "past_month",
  "last_3_months",
  "this_year",
  "last_year",
  "custom",
];

const rangeLabels: Record<ActivityDateRangeId, string> = {
  this_week: "This week",
  this_month: "This month",
  past_week: "Past week",
  past_month: "Past month",
  last_3_months: "Last 3 months",
  this_year: "This year",
  last_year: "Last year",
  custom: "Custom dates",
};

export default async function ActivityPage({
  searchParams,
}: {
  searchParams: Promise<{
    filter?: string;
    range?: string;
    from?: string;
    to?: string;
    min?: string;
    max?: string;
    q?: string;
    category?: string;
    member?: string;
    place?: string;
    card?: string;
  }>;
}) {
  const { member } = await requireMember();
  const params = await searchParams;
  const filter = (filters.some((row) => row.id === params.filter)
    ? params.filter
    : "all") as Filter;
  const range = (rangeIds.includes(params.range as ActivityDateRangeId)
    ? params.range
    : "this_month") as ActivityDateRangeId;
  const from = params.from ?? "";
  const to = params.to ?? "";
  const min = params.min ?? "";
  const max = params.max ?? "";
  const q = (params.q ?? "").trim();
  const category = params.category ?? "";
  const memberFilter = params.member ?? "";
  const placeParam = (params.place ?? "").trim();
  const cardParam = (params.card ?? "").trim();
  const { start, end } = resolveActivityDateRange(range, { from, to });
  const currency = member.household.booksCurrency || member.household.currency;
  const childOnly = !isAdultRole(member.role);

  let minMinor: number | null = null;
  let maxMinor: number | null = null;
  try {
    if (min) minMinor = toMinorUnits(min);
  } catch {
    minMinor = null;
  }
  try {
    if (max) maxMinor = toMinorUnits(max);
  } catch {
    maxMinor = null;
  }

  await ensureHouseholdCashLedger(member.householdId);

  const [moneyPlaces, creditCards] = await Promise.all([
    listMoneyPlaceBalances(member.householdId),
    childOnly
      ? Promise.resolve([])
      : prisma.creditCard.findMany({
          where: { householdId: member.householdId, archivedAt: null },
          orderBy: { name: "asc" },
          select: { id: true, name: true },
        }),
  ]);

  const selectedPlace =
    !childOnly && placeParam
      ? moneyPlaces.find((p) => p.id === placeParam) ?? null
      : null;
  const selectedCard =
    !childOnly && !selectedPlace && cardParam
      ? creditCards.find((c) => c.id === cardParam) ?? null
      : null;

  const incomeFilter =
    selectedCard
      ? { id: "__none__" }
      : filter === "salary"
        ? { kind: "SALARY" as const }
        : filter === "freelance"
          ? { kind: "FREELANCE" as const }
          : filter === "other"
            ? { kind: "OTHER" as const }
            : filter === "card" || filter === "business"
              ? { id: "__none__" }
              : {};

  const [incomes, expenses, categories, businesses, customers, members, debtEntries, transfers, savingsMoves] =
    await Promise.all([
      childOnly || selectedCard
        ? Promise.resolve([])
        : prisma.income.findMany({
            where: {
              householdId: member.householdId,
              date: { gte: start, lt: end },
              ...incomeFilter,
              ...(selectedPlace ? { moneyPlaceId: selectedPlace.id } : {}),
              ...(memberFilter ? { memberId: memberFilter } : {}),
              ...(minMinor !== null ? { amount: { gte: minMinor } } : {}),
            },
            include: {
              member: true,
              customer: true,
              moneyPlace: true,
              payslipReceipt: { select: { id: true } },
              invoicePayment: { select: { id: true } },
            },
            orderBy: [{ date: "desc" }, { createdAt: "desc" }],
          }),
      prisma.expense.findMany({
        where: {
          householdId: member.householdId,
          date: { gte: start, lt: end },
          ...(childOnly ? { memberId: member.id } : memberFilter ? { memberId: memberFilter } : {}),
          ...(selectedPlace ? { moneyPlaceId: selectedPlace.id } : {}),
          ...(selectedCard ? { creditCardId: selectedCard.id } : {}),
          ...(category ? { categoryId: category } : {}),
          ...(filter === "card" ? { funding: "CARD" } : {}),
          ...(filter === "business"
            ? { OR: [{ businessId: { not: null } }, { category: { kind: "BUSINESS" } }] }
            : {}),
          ...(filter === "salary" || filter === "freelance" || filter === "other"
            ? { id: "__none__" }
            : {}),
          ...(minMinor !== null ? { amount: { gte: minMinor } } : {}),
        },
        include: {
          category: true,
          member: true,
          business: true,
          creditCard: true,
          moneyPlace: true,
        },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      }),
      prisma.category.findMany({
        where: { householdId: member.householdId },
        orderBy: { name: "asc" },
      }),
      prisma.business.findMany({
        where: { householdId: member.householdId },
        orderBy: { name: "asc" },
      }),
      prisma.customer.findMany({
        where: { householdId: member.householdId },
        orderBy: { updatedAt: "desc" },
        select: { id: true, name: true },
      }),
      childOnly
        ? Promise.resolve([])
        : prisma.member.findMany({
            where: { householdId: member.householdId },
            orderBy: { displayName: "asc" },
            select: { id: true, displayName: true },
          }),
      prisma.debtEntry.findMany({
        where: { debt: { householdId: member.householdId } },
        include: { debt: { select: { person: true } } },
      }),
      childOnly || selectedCard || filter !== "all" || category
        ? Promise.resolve([])
        : prisma.moneyTransfer.findMany({
            where: {
              householdId: member.householdId,
              date: { gte: start, lt: end },
              ...(selectedPlace
                ? {
                    OR: [
                      { fromPlaceId: selectedPlace.id },
                      { toPlaceId: selectedPlace.id },
                    ],
                  }
                : {}),
              ...(memberFilter ? { memberId: memberFilter } : {}),
            },
            include: { fromPlace: true, toPlace: true },
            orderBy: [{ date: "desc" }, { createdAt: "desc" }],
          }),
      childOnly || selectedCard || filter !== "all" || category
        ? Promise.resolve([])
        : prisma.savingsMove.findMany({
            where: {
              householdId: member.householdId,
              date: { gte: start, lt: end },
              ...(selectedPlace ? { placeId: selectedPlace.id } : {}),
              ...(memberFilter ? { memberId: memberFilter } : {}),
            },
            include: { place: true, savingsAccount: true },
            orderBy: [{ date: "desc" }, { createdAt: "desc" }],
          }),
    ]);

  const debtByIncome = new Map(
    debtEntries.filter((entry) => entry.incomeId).map((entry) => [entry.incomeId!, entry])
  );
  const debtByExpense = new Map(
    debtEntries.filter((entry) => entry.expenseId).map((entry) => [entry.expenseId!, entry])
  );
  const debtHint = (entry: (typeof debtEntries)[number] | undefined) => {
    if (!entry) return null;
    if (entry.kind === "BORROW") {
      return `owe ${formatMoney(entry.amount, currency)} · still owe ${formatMoney(entry.balanceAfter, currency)}`;
    }
    if (entry.kind === "REPAY") {
      return `settled ${formatMoney(entry.amount, currency)} · still owe ${formatMoney(entry.balanceAfter, currency)}`;
    }
    return null;
  };

  const amountOk = (amount: number) => {
    if (minMinor !== null && amount < minMinor) return false;
    if (maxMinor !== null && amount > maxMinor) return false;
    return true;
  };

  const qLower = q.toLowerCase();
  const matchesQ = (...parts: Array<string | null | undefined>) => {
    if (!qLower) return true;
    return parts.some((part) => part?.toLowerCase().includes(qLower));
  };

  function buildUrl(overrides: Record<string, string | null> = {}) {
    const next = new URLSearchParams();
    const state: Record<string, string> = {
      filter,
      range,
      from,
      to,
      min,
      max,
      q,
      category,
      member: memberFilter,
      place: selectedPlace?.id ?? "",
      card: selectedCard?.id ?? "",
    };
    for (const [key, val] of Object.entries(overrides)) {
      state[key] = val ?? "";
    }
    if (state.filter && state.filter !== "all") next.set("filter", state.filter);
    if (state.range && state.range !== "this_month") next.set("range", state.range);
    if (state.range === "custom") {
      if (state.from) next.set("from", state.from);
      if (state.to) next.set("to", state.to);
    }
    if (state.min) next.set("min", state.min);
    if (state.max) next.set("max", state.max);
    if (state.q) next.set("q", state.q);
    if (state.category) next.set("category", state.category);
    if (state.member) next.set("member", state.member);
    if (state.place) next.set("place", state.place);
    if (state.card && !state.place) next.set("card", state.card);
    const str = next.toString();
    return str ? `/activity?${str}` : "/activity";
  }

  const exportParams = new URLSearchParams();
  exportParams.set("filter", filter);
  exportParams.set("range", range);
  if (range === "custom") {
    if (from) exportParams.set("from", from);
    if (to) exportParams.set("to", to);
  }
  if (min) exportParams.set("min", min);
  if (max) exportParams.set("max", max);
  if (q) exportParams.set("q", q);
  if (category) exportParams.set("category", category);
  if (memberFilter) exportParams.set("member", memberFilter);
  if (selectedPlace) exportParams.set("place", selectedPlace.id);
  if (selectedCard) exportParams.set("card", selectedCard.id);
  const exportHref = `/activity/export?${exportParams.toString()}`;

  const balanceLabel = selectedPlace ? "bal" : "cash";

  const rows: ActivityListRow[] = [
    ...incomes
      .filter((row) => amountOk(row.amount))
      .filter((row) =>
        matchesQ(
          row.description,
          row.kind,
          row.customer?.name,
          row.moneyPlace?.name,
          row.member.displayName
        )
      )
      .map((row) => {
        const customerLabel = row.customer?.name;
        const base = row.description || row.kind.toLowerCase();
        const label =
          customerLabel && row.description
            ? `${customerLabel} · ${row.description}`
            : customerLabel || base;
        const kind: "SALARY" | "FREELANCE" | "OTHER" =
          row.kind === "FREELANCE" || row.kind === "OTHER" ? row.kind : "SALARY";
        const debtEntry = debtByIncome.get(row.id);
        const locked = Boolean(row.invoiceId || row.payslipReceipt || debtEntry);
        const lockReason = row.invoiceId
          ? "This income came from an invoice payment. Edit amounts on Work, or delete it here to undo the payment."
          : row.payslipReceipt
            ? "Payslip income can’t be edited here."
            : debtEntry
              ? "This is tied to a debt. Delete it to undo, or add and settle on Loans & Debts."
              : null;
        return {
          type: "income" as const,
          id: row.id,
          date: row.date,
          sortTime: row.createdAt.getTime(),
          label,
          balanceAfter: selectedPlace ? row.placeBalanceAfter : row.householdCashAfter,
          balanceLabel,
          meta: [
            debtHint(debtEntry),
            selectedPlace ? null : row.moneyPlace?.name,
            row.member.displayName,
            customerLabel && !row.description ? "freelance" : null,
          ]
            .filter(Boolean)
            .join(" · "),
          amount: row.amount,
          positive: true,
          description: row.description,
          kind,
          customerId: row.customerId,
          customerName: row.customer?.name ?? "",
          moneyPlaceId: row.moneyPlaceId,
          locked,
          lockReason,
          canDelete: !row.payslipReceipt,
          paymentId: row.invoicePayment?.id ?? null,
        };
      }),
    ...expenses
      .filter((row) => amountOk(row.amount))
      .filter((row) =>
        matchesQ(
          row.description,
          row.category.name,
          row.moneyPlace?.name,
          row.business?.name,
          row.member.displayName
        )
      )
      .map((row) => {
        const debtEntry = debtByExpense.get(row.id);
        const locked = Boolean(
          row.isCardPayoff || row.loanPaymentId || row.billPaymentId || row.debtId || debtEntry
        );
        const lockReason = row.isCardPayoff
          ? "Card payoff can’t be edited here."
          : row.loanPaymentId
            ? "Loan payment can’t be edited here. Manage it on Plan → Loans."
            : row.billPaymentId
              ? "Bill payment can’t be edited here. Archive the bill on Plan if needed."
              : row.debtId || debtEntry
                ? "This is tied to a debt. Delete it to undo, or add and settle on Loans & Debts."
                : null;
        const positive = Boolean(selectedCard && row.isCardPayoff);
        return {
          type: "expense" as const,
          id: row.id,
          date: row.date,
          sortTime: row.createdAt.getTime(),
          label: row.description || row.category.name,
          balanceAfter: selectedCard
            ? null
            : selectedPlace
              ? row.placeBalanceAfter
              : row.householdCashAfter,
          balanceLabel,
          meta: [
            debtHint(debtEntry),
            row.category.name,
            selectedPlace ? null : row.moneyPlace?.name,
            row.business?.name,
            selectedCard ? null : row.creditCard?.name,
            row.funding !== "OWN" ? row.funding.toLowerCase() : null,
            row.isCardPayoff ? "payoff" : null,
            childOnly ? null : row.member.displayName,
          ]
            .filter(Boolean)
            .join(" · "),
          amount: row.amount,
          positive,
          description: row.description,
          categoryId: row.categoryId,
          categoryName: row.category.name,
          businessId: row.businessId,
          funding: row.funding,
          moneyPlaceId: row.moneyPlaceId,
          amountEditable: row.funding === "OWN" && !locked,
          hasReceipt: Boolean(row.receiptPath),
          locked,
          lockReason,
          canDelete: !row.isCardPayoff && !row.loanPaymentId && !row.billPaymentId,
        };
      }),
    ...transfers
      .filter((row) => amountOk(row.amount))
      .filter((row) => matchesQ(row.note, row.fromPlace.name, row.toPlace.name))
      .flatMap((row) => {
        if (selectedPlace) {
          const isOut = row.fromPlaceId === selectedPlace.id;
          return [
            {
              type: "move" as const,
              id: `${row.id}-${isOut ? "out" : "in"}`,
              date: row.date,
              sortTime: row.createdAt.getTime(),
              label: isOut ? `Transfer to ${row.toPlace.name}` : `Transfer from ${row.fromPlace.name}`,
              balanceAfter: isOut ? row.fromPlaceBalanceAfter : row.toPlaceBalanceAfter,
              balanceLabel: "bal",
              meta: row.note || "Transfer",
              amount: row.amount,
              positive: !isOut,
            },
          ];
        }
        return [
          {
            type: "move" as const,
            id: `${row.id}-out`,
            date: row.date,
            sortTime: row.createdAt.getTime(),
            label: `Transfer: ${row.fromPlace.name} → ${row.toPlace.name}`,
            balanceAfter: row.householdCashAfter,
            balanceLabel: "cash",
            meta: row.note || "Account transfer",
            amount: row.amount,
            positive: false,
          },
        ];
      }),
    ...savingsMoves
      .filter((row) => amountOk(row.booksAmount))
      .filter((row) => matchesQ(row.note, row.place.name, row.savingsAccount.name))
      .map((row) => {
        const intoSavings = row.direction === "TO_SAVINGS";
        return {
          type: "move" as const,
          id: `${row.id}-savings`,
          date: row.date,
          sortTime: row.createdAt.getTime(),
          label: intoSavings
            ? `Saved to ${row.savingsAccount.name}`
            : `Withdrew from ${row.savingsAccount.name}`,
          balanceAfter: selectedPlace ? row.placeBalanceAfter : row.householdCashAfter,
          balanceLabel,
          meta: [selectedPlace ? null : row.place.name, row.note].filter(Boolean).join(" · ") || "Savings move",
          amount: row.booksAmount,
          positive: !intoSavings,
        };
      }),
  ].sort((a, b) => {
    const byDate = b.date.localeCompare(a.date);
    if (byDate !== 0) return byDate;
    return b.sortTime - a.sortTime;
  });

  const statementTotals = rows.reduce(
    (acc, row) => {
      // In "All accounts", internal transfers between accounts don't change total cash.
      if (!selectedPlace && row.type === "move" && row.id.endsWith("-out")) {
        return acc;
      }
      if (row.positive) {
        acc.in += row.amount;
      } else {
        acc.out += row.amount;
      }
      return acc;
    },
    { in: 0, out: 0 }
  );
  const net = statementTotals.in - statementTotals.out;

  const activeCategoryName = category
    ? categories.find((c) => c.id === category)?.name ?? null
    : null;
  const activeMemberName = memberFilter
    ? members.find((m) => m.id === memberFilter)?.displayName ?? null
    : null;

  const hasExtraFilters = Boolean(
    q ||
      category ||
      memberFilter ||
      min ||
      max ||
      range !== "this_month" ||
      filter !== "all"
  );

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {selectedPlace
              ? selectedPlace.name
              : selectedCard
                ? `${selectedCard.name} activity`
                : "Activity"}
          </h1>
          <p className="text-sm text-muted">
            {selectedPlace
              ? `Account statement · ${rangeLabels[range]}`
              : selectedCard
                ? `Credit card activity · ${rangeLabels[range]}`
                : `All household accounts · ${rangeLabels[range]}`}
          </p>
        </div>
        <ActivityFilters
          filter={filter}
          range={range}
          from={from}
          to={to}
          min={min}
          max={max}
          q={q}
          category={category}
          memberId={memberFilter}
          placeId={selectedPlace?.id ?? ""}
          cardId={selectedCard?.id ?? ""}
          categories={categories.map((row) => ({ id: row.id, name: row.name }))}
          members={members}
          moneyPlaces={moneyPlaces.map((row) => ({ id: row.id, name: row.name }))}
          exportHref={exportHref}
        />
      </header>

      {!childOnly && (moneyPlaces.length > 0 || creditCards.length > 0) && (
        <section aria-label="Account filter" className="space-y-2">
          <div className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <Link
              href={buildUrl({ place: null, card: null })}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition",
                !selectedPlace && !selectedCard
                  ? "bg-ink text-on-ink shadow-sm"
                  : "border border-line bg-card text-ink hover:bg-surface"
              )}
            >
              <Wallet className="h-4 w-4" />
              All accounts
            </Link>
            {moneyPlaces.map((place) => {
              const active = selectedPlace?.id === place.id;
              return (
                <Link
                  key={place.id}
                  href={buildUrl({ place: place.id, card: null })}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-sm font-medium transition",
                    active
                      ? "bg-ink text-on-ink shadow-sm"
                      : "border border-line bg-card text-ink hover:bg-surface"
                  )}
                >
                  <span>{place.name}</span>
                  <span
                    className={cn(
                      "tabular text-xs",
                      active ? "text-on-ink/80" : "text-muted"
                    )}
                  >
                    {formatMoney(place.balance, currency)}
                  </span>
                </Link>
              );
            })}
            {creditCards.map((card) => {
              const active = selectedCard?.id === card.id;
              return (
                <Link
                  key={card.id}
                  href={buildUrl({ card: card.id, place: null })}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition",
                    active
                      ? "bg-ink text-on-ink shadow-sm"
                      : "border border-line bg-card text-muted hover:text-ink"
                  )}
                >
                  <CreditCardIcon className="h-3.5 w-3.5" />
                  {card.name}
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <section
        className={cn(
          "grid gap-3",
          selectedPlace ? "grid-cols-2 lg:grid-cols-4" : "grid-cols-3"
        )}
      >
        {selectedPlace ? (
          <div className="rounded-2xl border border-line bg-card p-3.5 shadow-card">
            <p className="text-xs font-medium uppercase tracking-wide text-muted">
              Current balance
            </p>
            <p className="tabular mt-1 text-xl font-semibold text-ok-text">
              {formatMoney(selectedPlace.balance, currency)}
            </p>
          </div>
        ) : null}
        <div className="rounded-2xl border border-line bg-card p-3.5 shadow-card">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">Money in</p>
          <p className="tabular mt-1 text-xl font-semibold text-ok-text">
            +{formatMoney(statementTotals.in, currency)}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-card p-3.5 shadow-card">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">Money out</p>
          <p className="tabular mt-1 text-xl font-semibold text-ink">
            −{formatMoney(statementTotals.out, currency)}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-card p-3.5 shadow-card">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">
            Net ({rows.length})
          </p>
          <p
            className={cn(
              "tabular mt-1 text-xl font-semibold",
              net < 0 ? "text-short-text" : "text-ink"
            )}
          >
            {net >= 0 ? "+" : "−"}
            {formatMoney(Math.abs(net), currency)}
          </p>
        </div>
      </section>

      {!selectedCard && (
        <div className="flex flex-wrap items-center gap-1.5">
          {filters
            .filter(
              (row) =>
                !childOnly || row.id === "all" || row.id === "card" || row.id === "business"
            )
            .map((row) => (
              <Link
                key={row.id}
                href={buildUrl({ filter: row.id })}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-medium transition",
                  filter === row.id
                    ? "bg-ink text-on-ink"
                    : "border border-line bg-card text-muted hover:text-ink"
                )}
              >
                {row.label}
              </Link>
            ))}
        </div>
      )}

      {hasExtraFilters && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {range !== "this_month" && (
            <Link
              href={buildUrl({ range: "this_month", from: null, to: null })}
              className="inline-flex items-center gap-1 rounded-full border border-line bg-card px-2.5 py-1 text-ink"
            >
              {range === "custom" && (from || to)
                ? `${from || "…"} → ${to || "…"}`
                : rangeLabels[range]}
              <X className="h-3 w-3 text-muted" />
            </Link>
          )}
          {q && (
            <Link
              href={buildUrl({ q: null })}
              className="inline-flex items-center gap-1 rounded-full border border-line bg-card px-2.5 py-1 text-ink"
            >
              “{q}”
              <X className="h-3 w-3 text-muted" />
            </Link>
          )}
          {activeCategoryName && (
            <Link
              href={buildUrl({ category: null })}
              className="inline-flex items-center gap-1 rounded-full border border-line bg-card px-2.5 py-1 text-ink"
            >
              {activeCategoryName}
              <X className="h-3 w-3 text-muted" />
            </Link>
          )}
          {activeMemberName && (
            <Link
              href={buildUrl({ member: null })}
              className="inline-flex items-center gap-1 rounded-full border border-line bg-card px-2.5 py-1 text-ink"
            >
              {activeMemberName}
              <X className="h-3 w-3 text-muted" />
            </Link>
          )}
          {(min || max) && (
            <Link
              href={buildUrl({ min: null, max: null })}
              className="inline-flex items-center gap-1 rounded-full border border-line bg-card px-2.5 py-1 text-ink"
            >
              Amount {min ? `≥ ${min}` : ""} {max ? `≤ ${max}` : ""}
              <X className="h-3 w-3 text-muted" />
            </Link>
          )}
          <Link
            href={selectedPlace ? `/activity?place=${selectedPlace.id}` : "/activity"}
            className="font-medium text-muted underline hover:text-ink"
          >
            Clear filters
          </Link>
        </div>
      )}

      <ActivityList
        rows={rows}
        currency={currency}
        categories={categories.map((row) => ({
          id: row.id,
          name: row.name,
          requiresBusiness: row.requiresBusiness,
        }))}
        businesses={businesses.map((row) => ({ id: row.id, name: row.name }))}
        customers={customers}
        moneyPlaces={moneyPlaces}
        emptyHint={
          selectedPlace
            ? `No transactions in ${selectedPlace.name} for ${rangeLabels[range].toLowerCase()}. Try changing the date range.`
            : "Use Add to record the first amount, or widen the date range."
        }
      />
    </div>
  );
}
