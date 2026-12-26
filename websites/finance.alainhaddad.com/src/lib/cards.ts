/** Open card-cycle rows grouped into one balance per credit card. Amounts are minor units. */

export type OpenCardCycleView = {
  id: string;
  creditCardId: string;
  cardName: string;
  payoffDay: number;
  dueDate: string;
  total: number;
};

export type OpenCardBalance = {
  id: string;
  cardName: string;
  payoffDay: number;
  dueDate: string;
  total: number;
};

export function groupOpenCardBalances(cycles: OpenCardCycleView[]): OpenCardBalance[] {
  const byCard = new Map<string, OpenCardBalance>();

  for (const cycle of cycles) {
    if (cycle.total <= 0) continue;
    const existing = byCard.get(cycle.creditCardId);
    if (!existing) {
      byCard.set(cycle.creditCardId, {
        id: cycle.creditCardId,
        cardName: cycle.cardName,
        payoffDay: cycle.payoffDay,
        dueDate: cycle.dueDate,
        total: cycle.total,
      });
      continue;
    }
    existing.total += cycle.total;
    if (cycle.dueDate < existing.dueDate) existing.dueDate = cycle.dueDate;
  }

  return [...byCard.values()].sort(
    (left, right) => left.dueDate.localeCompare(right.dueDate) || left.cardName.localeCompare(right.cardName)
  );
}
