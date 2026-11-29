"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ensureHouseholdCashLedger } from "@/lib/cash-ledger-service";
import { prisma } from "@/lib/db";
import { toMinorUnits } from "@/lib/money";
import { getMoneyPlaceBalance } from "@/lib/money-places";
import { potBalance } from "@/lib/savings";
import { SavingsMoveError, resolveMovePricing, savingsReceivedFromBooks } from "@/lib/savings-move";
import { requireAdult } from "@/lib/session";
import { todayIsoDate } from "@/lib/utils";

export type ActionResult = { ok: true } | { ok: false; error: string };

function revalidateMoves() {
  revalidatePath("/");
  revalidatePath("/money");
  revalidatePath("/savings");
  revalidatePath("/activity");
  revalidatePath("/settings/money");
}

const endpoint = z.string().regex(/^(place|pot):.+/);

export async function moveMoneyAction(formData: FormData): Promise<ActionResult> {
  const { member } = await requireAdult();

  const parsed = z
    .object({
      from: endpoint,
      to: endpoint,
      amount: z.union([z.string(), z.number()]).transform((value, ctx) => {
        try {
          const minor = toMinorUnits(value);
          if (minor <= 0) {
            ctx.addIssue({ code: "custom", message: "Amount must be positive" });
            return z.NEVER;
          }
          return minor;
        } catch {
          ctx.addIssue({ code: "custom", message: "Invalid amount" });
          return z.NEVER;
        }
      }),
      date: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .default(todayIsoDate()),
      note: z.string().trim().max(200).default(""),
    })
    .safeParse({
      from: formData.get("from"),
      to: formData.get("to"),
      amount: formData.get("amount"),
      date: formData.get("date") || todayIsoDate(),
      note: formData.get("note") ?? "",
    });
  if (!parsed.success) {
    return { ok: false, error: "Check the move fields." };
  }
  if (parsed.data.from === parsed.data.to) {
    return { ok: false, error: "Pick two different places." };
  }

  const [fromKind, fromId] = parsed.data.from.split(":") as ["place" | "pot", string];
  const [toKind, toId] = parsed.data.to.split(":") as ["place" | "pot", string];
  if (fromKind === "pot" && toKind === "pot") {
    return { ok: false, error: "Move savings into an account. Savings can’t pay each other." };
  }

  if (fromKind === "place" && toKind === "place") {
    return moveBetweenPlaces({
      householdId: member.householdId,
      memberId: member.id,
      fromPlaceId: fromId,
      toPlaceId: toId,
      amount: parsed.data.amount,
      date: parsed.data.date,
      note: parsed.data.note,
    });
  }

  const placeId = fromKind === "place" ? fromId : toId;
  const potId = fromKind === "pot" ? fromId : toId;
  const direction = fromKind === "place" ? "TO_SAVINGS" : "FROM_SAVINGS";

  const [place, pot, household, rates] = await Promise.all([
    prisma.moneyPlace.findFirst({
      where: { id: placeId, householdId: member.householdId, archivedAt: null },
    }),
    prisma.savingsAccount.findFirst({
      where: { id: potId, householdId: member.householdId },
      include: { txns: true },
    }),
    prisma.household.findUniqueOrThrow({ where: { id: member.householdId } }),
    prisma.fxRate.findMany({ where: { householdId: member.householdId } }),
  ]);
  if (!place) return { ok: false, error: "Account not found." };
  if (!pot) return { ok: false, error: "Savings pot not found." };

  const books = household.booksCurrency || household.currency;
  const quotes = rates.map((row) => ({
    fromCurrency: row.fromCurrency,
    toCurrency: row.toCurrency,
    rate: row.rate,
  }));

  let pricing: ReturnType<typeof resolveMovePricing>;
  let received: { potAmount: number; quantityMg: bigint };
  try {
    pricing = resolveMovePricing({
      booksCurrency: books,
      potCurrency: pot.currency,
      potKind: pot.kind,
      storedPricePerGram: pot.unitPricePerGram,
      storedRates: quotes,
      enteredRate: String(formData.get("fxRate") ?? ""),
      enteredPrice: String(formData.get("gramPrice") ?? ""),
    });
    received = savingsReceivedFromBooks({
      booksAmount: parsed.data.amount,
      booksCurrency: books,
      potKind: pot.kind,
      potCurrency: pot.currency,
      unitPricePerGram: pricing.unitPricePerGram,
      rates: pricing.rates,
    });
  } catch (error) {
    if (error instanceof SavingsMoveError) return { ok: false, error: error.message };
    throw error;
  }

  if (direction === "TO_SAVINGS") {
    const available = await getMoneyPlaceBalance(member.householdId, place.id);
    if (parsed.data.amount > available) {
      return { ok: false, error: `Not enough in ${place.name}.` };
    }
  } else if (pot.kind === "GOLD" || pot.kind === "SILVER") {
    if (pot.quantityMg < received.quantityMg) {
      return { ok: false, error: `Not enough weight in ${pot.name}.` };
    }
  } else if (potBalance(pot.txns) < received.potAmount) {
    return { ok: false, error: `Not enough in ${pot.name}.` };
  }

  const potDelta = direction === "TO_SAVINGS" ? received.potAmount : -received.potAmount;
  const mgDelta = direction === "TO_SAVINGS" ? received.quantityMg : -received.quantityMg;
  const note =
    parsed.data.note ||
    (direction === "TO_SAVINGS" ? `To ${pot.name}` : `From ${pot.name}`);

  await prisma.$transaction(async (tx) => {
    if (pricing.fxToSave) {
      const fromCurrency = pricing.fxToSave.fromCurrency;
      const toCurrency = pricing.fxToSave.toCurrency;
      const staleIds = rates
        .filter((row) => {
          const a = row.fromCurrency.toUpperCase();
          const b = row.toCurrency.toUpperCase();
          return (
            (a === fromCurrency && b === toCurrency) || (a === toCurrency && b === fromCurrency)
          );
        })
        .map((row) => row.id);
      if (staleIds.length > 0) {
        await tx.fxRate.deleteMany({ where: { id: { in: staleIds } } });
      }
      await tx.fxRate.create({
        data: {
          householdId: member.householdId,
          fromCurrency,
          toCurrency,
          rate: pricing.fxToSave.rate,
        },
      });
    }
    if (pricing.priceToSave != null) {
      await tx.savingsAccount.update({
        where: { id: pot.id },
        data: { unitPricePerGram: pricing.priceToSave },
      });
    }
    await tx.savingsMove.create({
      data: {
        householdId: member.householdId,
        memberId: member.id,
        placeId: place.id,
        savingsAccountId: pot.id,
        direction,
        booksAmount: parsed.data.amount,
        potAmount: received.potAmount,
        quantityMg: received.quantityMg,
        date: parsed.data.date,
        note,
      },
    });
    await tx.savingsTxn.create({
      data: {
        accountId: pot.id,
        date: parsed.data.date,
        amount: potDelta,
        kind: "TRANSFER",
        note: direction === "TO_SAVINGS" ? `From ${place.name}` : `To ${place.name}`,
      },
    });
    if (pot.kind === "GOLD" || pot.kind === "SILVER") {
      await tx.savingsAccount.update({
        where: { id: pot.id },
        data: { quantityMg: { increment: mgDelta } },
      });
    }
  });

  await ensureHouseholdCashLedger(member.householdId);
  revalidateMoves();
  return { ok: true };
}

async function moveBetweenPlaces(input: {
  householdId: string;
  memberId: string;
  fromPlaceId: string;
  toPlaceId: string;
  amount: number;
  date: string;
  note: string;
}): Promise<ActionResult> {
  const [from, to] = await Promise.all([
    prisma.moneyPlace.findFirst({
      where: { id: input.fromPlaceId, householdId: input.householdId, archivedAt: null },
    }),
    prisma.moneyPlace.findFirst({
      where: { id: input.toPlaceId, householdId: input.householdId, archivedAt: null },
    }),
  ]);
  if (!from || !to) return { ok: false, error: "Account not found." };

  const available = await getMoneyPlaceBalance(input.householdId, from.id);
  if (input.amount > available) {
    return { ok: false, error: `Not enough in ${from.name}.` };
  }

  await prisma.moneyTransfer.create({
    data: {
      householdId: input.householdId,
      memberId: input.memberId,
      fromPlaceId: from.id,
      toPlaceId: to.id,
      amount: input.amount,
      date: input.date,
      note: input.note,
    },
  });
  await ensureHouseholdCashLedger(input.householdId);
  revalidateMoves();
  return { ok: true };
}
