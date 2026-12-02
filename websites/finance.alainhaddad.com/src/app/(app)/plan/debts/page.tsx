import Link from "next/link";
import { NewBorrowButton, PersonDebtCard } from "@/components/person-debt-card";
import { prisma } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { listMoneyPlaceBalances } from "@/lib/money-places";
import { openDebts } from "@/lib/money-service";
import { requireAdult } from "@/lib/session";

export default async function PlanDebtsPage({
  searchParams,
}: {
  searchParams?: Promise<{ error?: string }>;
}) {
  const { member } = await requireAdult();
  const params = searchParams ? await searchParams : {};
  const currency = member.household.booksCurrency || member.household.currency;
  const [debts, moneyPlaces, debtNames] = await Promise.all([
    openDebts(member.householdId),
    listMoneyPlaceBalances(member.householdId),
    prisma.debt.findMany({
      where: { householdId: member.householdId },
      select: { person: true },
      orderBy: { person: "asc" },
    }),
  ]);
  const defaultPlaceId =
    moneyPlaces.find((place) => place.memberId === member.id)?.id ?? moneyPlaces[0]?.id;
  const people = [...new Set(debtNames.map((r) => r.person.trim()).filter(Boolean))];
  const totalOwed = debts.reduce((sum, d) => sum + d.left, 0);
  const totalSettled = debts.reduce((sum, d) => sum + d.settled, 0);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">People you owe</h1>
          <p className="text-sm text-muted">
            One running balance per person. For fixed monthly bank/apartment loans, see{" "}
            <Link href="/plan/loans" className="font-medium text-ink underline">
              Monthly loans
            </Link>
            .
          </p>
        </div>
        <NewBorrowButton
          people={people}
          places={moneyPlaces.map((p) => ({
            id: p.id,
            name: p.name,
            balance: p.balance,
            memberId: p.memberId,
          }))}
          defaultPlaceId={defaultPlaceId}
          currency={currency}
        />
      </header>

      <section className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-line bg-card p-3.5 shadow-card">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">Still owed</p>
          <p className="tabular mt-1 text-xl font-semibold text-ink">
            {formatMoney(totalOwed, currency)}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-card p-3.5 shadow-card">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">People</p>
          <p className="tabular mt-1 text-xl font-semibold text-ink">{debts.length}</p>
        </div>
        <div className="rounded-2xl border border-line bg-card p-3.5 shadow-card">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">Settled</p>
          <p className="tabular mt-1 text-xl font-semibold text-ok-text">
            {formatMoney(totalSettled, currency)}
          </p>
        </div>
      </section>

      {params.error ? (
        <p className="rounded-2xl border border-line bg-card p-3 text-sm text-short-text">
          {params.error}
        </p>
      ) : null}

      <section className="grid gap-3 lg:grid-cols-2">
        {debts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-card/60 p-8 text-center lg:col-span-full">
            <p className="font-medium">Nothing owed to anyone</p>
            <p className="mt-1 text-sm text-muted">
              Use “Borrow from person” above whenever someone lends you money.
            </p>
          </div>
        ) : (
          debts.map((debt) => (
            <PersonDebtCard
              key={debt.id}
              debt={debt}
              currency={currency}
              places={moneyPlaces.map((p) => ({
                id: p.id,
                name: p.name,
                balance: p.balance,
                memberId: p.memberId,
              }))}
              defaultPlaceId={defaultPlaceId}
              detailed
            />
          ))
        )}
      </section>
    </div>
  );
}
