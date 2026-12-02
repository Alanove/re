import { Prisma } from "@prisma/client";
import {
  billActiveInMonth,
  billOutcomeForMode,
  type BillSettleMode,
} from "@/lib/bills";
import { prisma } from "@/lib/db";
import { getMoneyPlaceBalance, resolveMoneyPlaceId } from "@/lib/money-places";
import { todayIsoDate } from "@/lib/utils";

export type BillSettleResult = { ok: true } | { ok: false; error: string };

/**
 * Settle one bill for one month.
 *
 * - charge: take the amount from an account and record it as an expense dated today,
 *   so it shows in Activity right away.
 * - paid: the month is done, no expense, no account changes.
 * - dismiss: the month is skipped, no expense, no account changes.
 */
export async function settleBill(input: {
  householdId: string;
  memberId: string;
  displayName: string;
  billId: string;
  month: string;
  mode: BillSettleMode;
  moneyPlaceId: string;
}): Promise<BillSettleResult> {
  const { householdId, billId, month, mode } = input;

  const bill = await prisma.bill.findFirst({
    where: { id: billId, householdId, archivedAt: null },
  });
  if (!bill || !billActiveInMonth(bill, month)) {
    return { ok: false, error: "Bill not found or inactive." };
  }

  const existing = await prisma.billPayment.findUnique({
    where: { billId_month: { billId, month } },
  });
  if (existing) {
    return { ok: false, error: "Already settled for this month." };
  }

  const outcome = billOutcomeForMode(mode);

  try {
    if (mode !== "charge") {
      await prisma.billPayment.create({ data: { billId, month, outcome } });
      return { ok: true };
    }

    const category =
      (bill.categoryId
        ? await prisma.category.findFirst({
            where: { id: bill.categoryId, householdId },
          })
        : null) ??
      (await prisma.category.findFirst({ where: { householdId, name: "Home" } })) ??
      (await prisma.category.findFirst({ where: { householdId, kind: "FAMILY" } }));
    if (!category) {
      return { ok: false, error: "No expense category found." };
    }

    const place = await resolveMoneyPlaceId({
      householdId,
      memberId: input.memberId,
      displayName: input.displayName,
      moneyPlaceId: input.moneyPlaceId,
    });
    if (!place.ok) return place;

    const available = await getMoneyPlaceBalance(householdId, place.placeId);
    if (bill.amount > available) {
      return {
        ok: false,
        error: "Not enough in that account for this bill. Pick another account or add funds first.",
      };
    }

    await prisma.$transaction(async (tx) => {
      const payment = await tx.billPayment.create({
        data: { billId, month, outcome },
      });
      await tx.expense.create({
        data: {
          householdId,
          memberId: input.memberId,
          moneyPlaceId: place.placeId,
          categoryId: category.id,
          amount: bill.amount,
          date: todayIsoDate(),
          description: bill.name,
          funding: "OWN",
          billPaymentId: payment.id,
          isCardPayoff: false,
        },
      });
    });
    return { ok: true };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { ok: false, error: "Already settled for this month." };
    }
    throw error;
  }
}
