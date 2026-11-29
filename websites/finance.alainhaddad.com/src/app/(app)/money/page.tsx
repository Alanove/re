import Link from "next/link";
import { MoveMoneyForm } from "@/components/move-money-form";
import { MoneyPlacesManager } from "@/components/money-places-forms";
import { prisma } from "@/lib/db";
import { listMoneyPlaceBalances } from "@/lib/money-places";
import { metalValueBooks, potBalance } from "@/lib/savings";
import { requireAdult } from "@/lib/session";
import { cn } from "@/lib/utils";
import { SavingsPanel } from "./savings-panel";

export default async function MoneyPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const params = await searchParams;
  const tab = params.tab === "savings" ? "savings" : "accounts";
  const { member } = await requireAdult();
  const currency = member.household.booksCurrency || member.household.currency;

  const [places, pots, rates] = await Promise.all([
    listMoneyPlaceBalances(member.householdId),
    prisma.savingsAccount.findMany({
      where: { householdId: member.householdId },
      orderBy: { name: "asc" },
      include: { txns: { select: { amount: true } } },
    }),
    prisma.fxRate.findMany({ where: { householdId: member.householdId } }),
  ]);

  return (
    <div className="space-y-6">
      <header className="space-y-3">
        <div>
          <h1 className="text-2xl font-semibold">Money</h1>
          <p className="text-sm text-muted">
            Accounts and wallets are what you spend from. Savings stays aside until you move it
            into an account.
          </p>
        </div>
        <nav className="flex gap-2" aria-label="Money">
          <Link
            href="/money"
            className={cn(
              "rounded-full px-3 py-1.5 text-sm font-medium",
              tab === "accounts" ? "bg-ink text-on-ink" : "bg-card text-ink border border-line"
            )}
          >
            Accounts
          </Link>
          <Link
            href="/money?tab=savings"
            className={cn(
              "rounded-full px-3 py-1.5 text-sm font-medium",
              tab === "savings" ? "bg-ink text-on-ink" : "bg-card text-ink border border-line"
            )}
          >
            Savings
          </Link>
        </nav>
      </header>

      {tab === "accounts" ? (
        <div className="space-y-6">
          <MoveMoneyForm
            currentMemberId={member.id}
            places={places.map((place) => ({
              id: place.id,
              name: place.name,
              balance: place.balance,
              memberId: place.memberId,
              memberName: place.memberName,
            }))}
            pots={pots.map((pot) => ({
              id: pot.id,
              name: pot.name,
              currency: pot.currency,
              kind: pot.kind,
              unitPricePerGram: pot.unitPricePerGram,
              balance:
                pot.kind === "GOLD" || pot.kind === "SILVER"
                  ? metalValueBooks(pot.quantityMg, pot.unitPricePerGram)
                  : potBalance(pot.txns),
            }))}
            rates={rates.map((row) => ({
              fromCurrency: row.fromCurrency,
              toCurrency: row.toCurrency,
              rate: row.rate,
            }))}
            currency={currency}
          />
          <MoneyPlacesManager places={places} currency={currency} />
        </div>
      ) : (
        <SavingsPanel />
      )}
    </div>
  );
}
