import { prisma } from "@/lib/db";
import { todayIsoDate } from "@/lib/utils";

export type OpenCardPayoff = {
  cardId: string;
  cardName: string;
  total: number;
  cycleIds: string[];
  anchorCycleId: string;
};

export async function loadOpenCardPayoff(
  householdId: string,
  cardOrCycleId: string
): Promise<OpenCardPayoff | null> {
  const cycle = await prisma.cardCycle.findFirst({
    where: {
      id: cardOrCycleId,
      creditCard: { householdId },
    },
    select: { creditCardId: true },
  });
  const cardId = cycle?.creditCardId ?? cardOrCycleId;
  const card = await prisma.creditCard.findFirst({
    where: { id: cardId, householdId, archivedAt: null },
    select: { id: true, name: true },
  });
  if (!card) return null;

  const cycles = await prisma.cardCycle.findMany({
    where: {
      creditCardId: card.id,
      settledAt: null,
    },
    include: {
      expenses: { where: { isCardPayoff: false } },
    },
    orderBy: { dueDate: "asc" },
  });

  const open = cycles
    .map((row) => ({
      id: row.id,
      dueDate: row.dueDate,
      total: row.expenses.reduce((sum, expense) => sum + expense.amount, 0),
    }))
    .filter((row) => row.total > 0);

  if (open.length === 0) return null;

  return {
    cardId: card.id,
    cardName: card.name,
    total: open.reduce((sum, row) => sum + row.total, 0),
    cycleIds: cycles.map((row) => row.id),
    anchorCycleId: open[0]!.id,
  };
}

export async function settleOpenCardBalance(input: {
  householdId: string;
  memberId: string;
  cardOrCycleId: string;
  moneyPlaceId: string;
}): Promise<{ ok: true; total: number } | { ok: false; error: string }> {
  const payoff = await loadOpenCardPayoff(input.householdId, input.cardOrCycleId);
  if (!payoff) return { ok: false, error: "Card balance not found or already paid." };
  if (payoff.total <= 0) return { ok: false, error: "Nothing to pay on this card." };

  const category =
    (await prisma.category.findFirst({
      where: { householdId: input.householdId, name: "Home" },
    })) ??
    (await prisma.category.findFirst({
      where: { householdId: input.householdId },
    }));
  if (!category) return { ok: false, error: "No expense category found." };

  const settledAt = new Date();
  await prisma.$transaction(async (tx) => {
    for (const cycleId of payoff.cycleIds) {
      const cycle = await tx.cardCycle.findFirst({
        where: { id: cycleId, settledAt: null },
        include: { expenses: { where: { isCardPayoff: false } } },
      });
      if (!cycle) continue;
      const cycleTotal = cycle.expenses.reduce((sum, expense) => sum + expense.amount, 0);
      await tx.cardCycle.update({
        where: { id: cycle.id },
        data: { settledAt, settledAmount: cycleTotal },
      });
    }
    await tx.expense.create({
      data: {
        householdId: input.householdId,
        memberId: input.memberId,
        moneyPlaceId: input.moneyPlaceId,
        categoryId: category.id,
        amount: payoff.total,
        date: todayIsoDate(),
        description: `${payoff.cardName} payoff`,
        funding: "OWN",
        creditCardId: payoff.cardId,
        cardCycleId: payoff.anchorCycleId,
        isCardPayoff: true,
      },
    });
  });

  return { ok: true, total: payoff.total };
}
