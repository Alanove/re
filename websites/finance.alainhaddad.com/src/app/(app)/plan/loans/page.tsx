import { LoansBoard } from "@/components/loans-board";
import { prisma } from "@/lib/db";
import { listMoneyPlaceBalances } from "@/lib/money-places";
import { requireAdult } from "@/lib/session";
import { currentMonth } from "@/lib/utils";

export default async function PlanLoansPage() {
  const { member } = await requireAdult();
  const currency = member.household.booksCurrency || member.household.currency;
  const month = currentMonth();

  const [loans, moneyPlaces] = await Promise.all([
    prisma.loan.findMany({
      where: { householdId: member.householdId, archivedAt: null },
      include: { payments: { orderBy: { month: "desc" } } },
      orderBy: { startMonth: "asc" },
    }),
    listMoneyPlaceBalances(member.householdId),
  ]);
  const defaultPlaceId =
    moneyPlaces.find((place) => place.memberId === member.id)?.id ?? moneyPlaces[0]?.id;

  return (
    <LoansBoard
      loans={loans.map((loan) => ({
        id: loan.id,
        name: loan.name,
        monthlyAmount: loan.monthlyAmount,
        startMonth: loan.startMonth,
        endMonth: loan.endMonth,
        payments: loan.payments.map((p) => ({
          id: p.id,
          month: p.month,
          paidAt: p.paidAt.toISOString(),
        })),
      }))}
      moneyPlaces={moneyPlaces.map((p) => ({
        id: p.id,
        name: p.name,
        balance: p.balance,
        memberId: p.memberId,
      }))}
      defaultPlaceId={defaultPlaceId}
      currency={currency}
      currentMonth={month}
    />
  );
}
